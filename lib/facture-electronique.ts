// Facture électronique : lecture des trois formats français, sans IA ni service extérieur.
// Factur-X (PDF qui contient un fichier XML), CII et UBL (fichiers XML seuls). Norme EN 16931.
import { inflateSync } from "node:zlib";
import { SaxesParser } from "saxes";

export type LigneDetail = { designation: string; quantite: number | null; heures: boolean; montantHT: number | null };
export type FactureLue = {
  avoir: boolean;
  fournisseur: string;
  numero: string;
  date: string; // AAAA-MM-JJ, vide si inconnue
  echeance: string;
  periode: { debut: string; fin: string } | null;
  devise: string;
  totalHT: number | null;
  totalTTC: number | null;
  tva: { taux: number; ht: number }[];
  lignes: LigneDetail[];
};

type Noeud = { nom: string; attributs: Record<string, string>; enfants: Noeud[]; texte: string };

const XML_MAX = 10 * 1024 * 1024;
const arrondi = (n: number) => Math.round(n * 100) / 100;

function lireXml(texte: string): Noeud | null {
  const racine: Noeud = { nom: "", attributs: {}, enfants: [], texte: "" }, pile = [racine];
  const p = new SaxesParser({ xmlns: true });
  p.on("error", (e) => { throw e; });
  p.on("opentag", (t) => {
    const n: Noeud = { nom: t.local, attributs: Object.fromEntries(Object.values(t.attributes).map((a) => [a.local, a.value])), enfants: [], texte: "" };
    pile[pile.length - 1].enfants.push(n);
    pile.push(n);
  });
  p.on("text", (t) => { pile[pile.length - 1].texte += t; });
  p.on("cdata", (t) => { pile[pile.length - 1].texte += t; });
  p.on("closetag", () => { pile.pop(); });
  try { p.write(texte).close(); } catch { return null; }
  return racine.enfants[0] ?? null;
}

/** Tous les nœuds au bout du chemin « A/B/C ». */
const tous = (n: Noeud | undefined, chemin: string): Noeud[] => chemin.split("/").reduce<Noeud[]>((l, nom) => l.flatMap((x) => x.enfants.filter((e) => e.nom === nom)), n ? [n] : []);
const un = (n: Noeud | undefined, chemin: string) => tous(n, chemin)[0] as Noeud | undefined;
/** Premier texte non vide parmi plusieurs chemins. */
const texte = (n: Noeud | undefined, ...chemins: string[]) => { for (const c of chemins) for (const x of tous(n, c)) { const t = x.texte.replace(/\s+/g, " ").trim(); if (t) return t; } return ""; };
const nombre = (n: Noeud | undefined, chemin: string) => { const t = texte(n, chemin); return t && Number.isFinite(Number(t)) ? Number(t) : null; };
/** « 20261205 » (CII) ou « 2026-12-05 » (UBL), avec ou sans heure -> AAAA-MM-JJ */
const date = (t: string) => { const m = t.match(/^(\d{4})-?(\d{2})-?(\d{2})/); const d = m ? `${m[1]}-${m[2]}-${m[3]}` : ""; return d && !Number.isNaN(Date.parse(d)) ? d : ""; };
const periode = (debut: string, fin: string) => (debut && fin && debut <= fin ? { debut, fin } : null);

const AVOIRS = ["261", "262", "296", "308", "381", "396", "420", "458", "502", "503", "532"];
const HEURE = "HUR"; // code normalisé de l'heure (UN/ECE rec. 20)

function lireCii(r: Noeud): FactureLue {
  const doc = un(r, "ExchangedDocument"), t = un(r, "SupplyChainTradeTransaction");
  const vendeur = un(t, "ApplicableHeaderTradeAgreement/SellerTradeParty"), reglement = un(t, "ApplicableHeaderTradeSettlement");
  const totaux = un(reglement, "SpecifiedTradeSettlementHeaderMonetarySummation"), per = un(reglement, "BillingSpecifiedPeriod");
  return {
    avoir: AVOIRS.includes(texte(doc, "TypeCode")),
    fournisseur: texte(vendeur, "SpecifiedLegalOrganization/TradingBusinessName", "Name"),
    numero: texte(doc, "ID"),
    date: date(texte(doc, "IssueDateTime/DateTimeString")),
    echeance: date(texte(reglement, "SpecifiedTradePaymentTerms/DueDateDateTime/DateTimeString")),
    periode: periode(date(texte(per, "StartDateTime/DateTimeString")), date(texte(per, "EndDateTime/DateTimeString"))),
    devise: texte(reglement, "InvoiceCurrencyCode") || "EUR",
    totalHT: nombre(totaux, "TaxBasisTotalAmount"),
    totalTTC: nombre(totaux, "GrandTotalAmount"),
    tva: tous(reglement, "ApplicableTradeTax").map((x) => ({ taux: nombre(x, "RateApplicablePercent") ?? 0, ht: nombre(x, "BasisAmount") ?? NaN })),
    lignes: tous(t, "IncludedSupplyChainTradeLineItem").map((l) => {
      const q = un(l, "SpecifiedLineTradeDelivery/BilledQuantity");
      return { designation: [texte(l, "SpecifiedTradeProduct/Name"), texte(l, "SpecifiedTradeProduct/Description")].filter(Boolean).join(" · "), quantite: nombre(l, "SpecifiedLineTradeDelivery/BilledQuantity"), heures: q?.attributs.unitCode === HEURE, montantHT: nombre(l, "SpecifiedLineTradeSettlement/SpecifiedTradeSettlementLineMonetarySummation/LineTotalAmount") };
    }),
  };
}

function lireUbl(r: Noeud): FactureLue {
  const avoir = r.nom === "CreditNote", vendeur = un(r, "AccountingSupplierParty/Party"), totaux = un(r, "LegalMonetaryTotal"), per = un(r, "InvoicePeriod");
  return {
    avoir: avoir || AVOIRS.includes(texte(r, "InvoiceTypeCode")),
    fournisseur: texte(vendeur, "PartyName/Name", "PartyLegalEntity/RegistrationName"),
    numero: texte(r, "ID"),
    date: date(texte(r, "IssueDate")),
    echeance: date(texte(r, "DueDate", "PaymentMeans/PaymentDueDate")),
    periode: periode(date(texte(per, "StartDate")), date(texte(per, "EndDate"))),
    devise: texte(r, "DocumentCurrencyCode") || "EUR",
    totalHT: nombre(totaux, "TaxExclusiveAmount"),
    totalTTC: nombre(totaux, "TaxInclusiveAmount"),
    tva: tous(r, "TaxTotal/TaxSubtotal").map((x) => ({ taux: nombre(x, "TaxCategory/Percent") ?? 0, ht: nombre(x, "TaxableAmount") ?? NaN })),
    lignes: tous(r, avoir ? "CreditNoteLine" : "InvoiceLine").map((l) => {
      const chemin = avoir ? "CreditedQuantity" : "InvoicedQuantity";
      return { designation: [texte(l, "Item/Name"), texte(l, "Item/Description")].filter(Boolean).join(" · "), quantite: nombre(l, chemin), heures: un(l, chemin)?.attributs.unitCode === HEURE, montantHT: nombre(l, "LineExtensionAmount") };
    }),
  };
}

/** Montants cohérents : un avoir est négatif, une base par taux de TVA, à défaut le total HT. */
function mettreAuPropre(f: FactureLue): FactureLue {
  const parTaux = new Map<number, number>();
  for (const t of f.tva) if (Number.isFinite(t.ht)) parTaux.set(t.taux, (parTaux.get(t.taux) ?? 0) + t.ht);
  let tva = [...parTaux].map(([taux, ht]) => ({ taux, ht: arrondi(ht) })).filter((t) => t.ht !== 0);
  // Profil Factur-X « Minimum » : seulement les totaux
  if (!tva.length && f.totalHT) tva = [{ taux: f.totalTTC === null ? 0 : Math.round(((f.totalTTC - f.totalHT) / f.totalHT) * 1000) / 10, ht: f.totalHT }];
  const totalHT = f.totalHT ?? arrondi(tva.reduce((s, t) => s + t.ht, 0));
  const signe = f.avoir && totalHT > 0 ? -1 : 1;
  return { ...f, totalHT: signe * totalHT, totalTTC: f.totalTTC === null ? null : signe * f.totalTTC, tva: tva.map((t) => ({ ...t, ht: signe * t.ht })), lignes: f.lignes.map((l) => ({ ...l, montantHT: l.montantHT === null ? null : signe * l.montantHT })) };
}

/** Lit un fichier XML de facture (UBL ou CII) ; null si ce n'en est pas un. */
export function lireFactureXml(contenu: Uint8Array): FactureLue | null {
  if (contenu.length > XML_MAX) return null;
  const debut = new TextDecoder("latin1").decode(contenu.subarray(0, 200));
  if (!/^(\xef\xbb\xbf)?\s*</.test(debut)) return null;
  const codage = debut.match(/encoding=["']([\w-]+)["']/)?.[1] ?? "utf-8";
  let t: string;
  try { t = new TextDecoder(codage).decode(contenu); } catch { return null; }
  const r = lireXml(t.trimStart());
  const f = r?.nom === "CrossIndustryInvoice" ? lireCii(r) : r && ["Invoice", "CreditNote"].includes(r.nom) ? lireUbl(r) : null;
  return f && (f.numero || f.totalHT !== null) ? mettreAuPropre(f) : null;
}

/** Cherche la facture XML jointe à un PDF Factur-X ; null si le PDF n'en contient pas. */
export function lireFacturX(pdf: Uint8Array): FactureLue | null {
  const b = Buffer.from(pdf.buffer, pdf.byteOffset, pdf.byteLength);
  for (let i = b.indexOf("stream"); i !== -1; i = b.indexOf("stream", i + 6)) {
    if (b.toString("latin1", i - 3, i) === "end") continue;
    const entete = b.toString("latin1", Math.max(0, i - 1000), i), dico = entete.slice(entete.lastIndexOf(" obj") + 1);
    if (/\/(Image|FontFile\d?|XObject|ObjStm|XRef)\b/.test(dico)) continue;
    let debut = i + 6;
    if (b[debut] === 13) debut++;
    if (b[debut] === 10) debut++;
    const fin = b.indexOf("endstream", debut);
    if (fin === -1) return null;
    let contenu: Uint8Array = b.subarray(debut, fin);
    if (/\/FlateDecode\b/.test(dico)) { try { contenu = inflateSync(contenu, { maxOutputLength: XML_MAX }); } catch { continue; } }
    const f = lireFactureXml(contenu);
    if (f) return f;
    i = fin + 3; // « endstream » : la recherche reprend juste après
  }
  return null;
}

/** Facture électronique contenue dans le fichier, quel que soit son format. */
export const lireFactureElectronique = (contenu: Uint8Array) => (contenu[0] === 0x25 ? lireFacturX(contenu) : lireFactureXml(contenu));
