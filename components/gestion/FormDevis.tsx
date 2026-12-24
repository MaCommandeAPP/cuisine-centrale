"use client";

import { Fragment, startTransition, useActionState, useRef, useState } from "react";
import Link from "next/link";
import { enregistrerDevis } from "@/lib/actions-devis";
import { ligneRepas, lireNombre, totauxDevis, type LigneDevisSaisie } from "@/lib/devis";
import { menuVide, PRESTATIONS, type RubriqueMenu } from "@/lib/prestations";
import ComposeurMenu, { type FicheDevis } from "./ComposeurMenu";
import { lignesDuService, prixClient } from "@/lib/repas";

export type ClientDevis = {
  id: number; nom: string; type: string; mode: string;
  clientNom: string; clientContact: string; clientAdresse: string; clientSiret: string; clientTva: string;
  tarifs: { mode: string; element: string; convive: string; prixHT: number | null; tauxTva: number }[];
};
export type EnteteDevis = {
  etablissementId: string; clientNom: string; clientContact: string; clientAdresse: string; clientSiret: string; clientTva: string;
  objet: string; periode: string; date: string; validite: string; remise: string; acompte: string; conditions: string;
};
type Tarif = { service: string; convive: string; prixHT: number; tauxTva: number };
type Ligne = { cle: number; designation: string; quantite: string; unite: string; prixHT: string; tauxTva: string; prestation?: string; menu?: RubriqueMenu[] };

const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const saisie = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
const enSaisie = (l: LigneDevisSaisie, cle: number): Ligne => ({ cle, designation: l.designation, quantite: saisie(l.quantite), unite: l.unite, prixHT: saisie(l.prixHT), tauxTva: String(l.tauxTva), prestation: l.prestation, menu: l.menu });
const vide = (cle: number): Ligne => ({ cle, designation: "", quantite: "1", unite: "unité", prixHT: "", tauxTva: "10" });

const GROUPES = [...new Set(PRESTATIONS.map((p) => p.groupe))];

/** Devis : client (existant ou prospect), repas au tarif du client, lignes libres, remise, acompte, totaux en direct. */
export default function FormDevis({ siteId, devisId, entete, lignes: initiales, clients, services, convives, tarifs, tva, dejaChiffres, fiches, retour }: {
  siteId: number; devisId?: number; entete: EnteteDevis; lignes: LigneDevisSaisie[]; clients: ClientDevis[]; services: string[]; convives: string[];
  tarifs: Tarif[]; tva: number[]; dejaChiffres: LigneDevisSaisie[]; fiches: FicheDevis[]; retour: string;
}) {
  const [etat, envoyer, enCours] = useActionState(enregistrerDevis, {});
  const [e, setE] = useState(entete);
  const [lignes, setLignes] = useState<Ligne[]>(() => initiales.map(enSaisie));
  const suivante = useRef(initiales.length);
  const client = clients.find((c) => String(c.id) === e.etablissementId), mode = client?.mode ?? "REPAS";

  // « liste » : client enregistré ; « autre » : nom saisi librement
  const [origine, setOrigine] = useState<"liste" | "autre">(entete.etablissementId || (!devisId && clients.length) ? "liste" : "autre");
  const changerOrigine = (o: "liste" | "autre") => {
    if (o === origine) return;
    setOrigine(o);
    setE((x) => ({ ...x, etablissementId: "", clientNom: "", clientContact: "", clientAdresse: "", clientSiret: "", clientTva: "" }));
    setRepas((x) => ({ ...depart("REPAS"), parJour: x.parJour, jours: x.jours }));
  };

  /* Ajout d'une prestation : dernier prix pratiqué pour la même, et menu à composer */
  const dernierPrix = (cle: string) => dejaChiffres.find((x) => x.prestation === cle);
  const departPrestation = (cle: string) => { const p = PRESTATIONS.find((x) => x.cle === cle)!, d = dernierPrix(cle); return { cle, prix: saisie(d?.prixHT ?? null), tva: String(d?.tauxTva ?? p.tauxTva) }; };
  const [prestation, setPrestation] = useState(() => ({ ...departPrestation("buffet_froid"), quantite: "" }));
  const [manquePrestation, setManquePrestation] = useState("");
  const [ouverts, setOuverts] = useState<number[]>([]);
  const choisie = PRESTATIONS.find((x) => x.cle === prestation.cle)!;
  const ajouterPrestation = () => {
    const quantite = lireNombre(prestation.quantite);
    if (!quantite || quantite < 0) return setManquePrestation(`Indiquez la quantité (${choisie.unite}).`);
    setManquePrestation("");
    const cle = suivante.current++, menu = menuVide(choisie);
    setLignes((x) => [...x.filter((y) => y.designation || y.prixHT), { cle, designation: choisie.nom, quantite: saisie(quantite), unite: choisie.unite, prixHT: prestation.prix, tauxTva: prestation.tva, prestation: choisie.cle, menu: menu.length ? menu : undefined }]);
    if (menu.length) setOuverts((x) => [...x, cle]);
  };
  const basculerMenu = (l: Ligne) => {
    if (!ouverts.includes(l.cle) && !l.menu?.length) changer(l.cle, { menu: menuVide(PRESTATIONS.find((x) => x.cle === (l.prestation ?? "repas_servi"))) });
    setOuverts((x) => (x.includes(l.cle) ? x.filter((y) => y !== l.cle) : [...x, l.cle]));
  };

  /* Ajout de repas : prix du client, sinon tarif général de la cuisine */
  const elements = services.flatMap((s) => lignesDuService(mode, s));
  const tarifDe = (element: string, convive: string, m = mode, c = client) => {
    const t = prixClient(m, element, convive, c?.tarifs ?? [], tarifs);
    // Sans prix enregistré, même taux proposé que dans « Clients et prix de vente » : 5,5 % pour une école
    return t.prixHT === null && c && /école|scolaire/i.test(c.type) ? { ...t, tauxTva: 5.5 } : t;
  };
  const depart = (m: string, c?: ClientDevis) => {
    const el = services.flatMap((s) => lignesDuService(m, s)), element = el.includes("Déjeuner") ? "Déjeuner" : el[0] ?? "", convive = convives[0] ?? "", t = tarifDe(element, convive, m, c);
    return { element, convive, parJour: "", jours: "1", prix: saisie(t.prixHT), tva: String(t.tauxTva) };
  };
  const [repas, setRepas] = useState(() => depart(mode, client));
  const [manque, setManque] = useState("");
  const choisirRepas = (x: { element?: string; convive?: string }) => setRepas((r) => {
    const n = { ...r, ...x }, t = tarifDe(n.element, n.convive);
    return { ...n, prix: saisie(t.prixHT), tva: String(t.tauxTva) };
  });
  const ajouterRepas = () => {
    const parJour = lireNombre(repas.parJour), jours = lireNombre(repas.jours), prix = lireNombre(repas.prix);
    if (!parJour || parJour < 0 || !jours || jours < 0 || prix === null) return setManque("Indiquez le nombre de repas par jour, le nombre de jours et le prix HT.");
    setManque("");
    const l = enSaisie(ligneRepas(`${repas.element} · ${repas.convive}`, parJour, jours, prix, Number(repas.tva)), suivante.current++);
    // La première ligne, encore vide, laisse sa place
    setLignes((x) => [...x.filter((y) => y.designation || y.prixHT), l]);
    setRepas((r) => ({ ...r, parJour: "" }));
  };

  const choisirClient = (id: string) => {
    const c = clients.find((x) => String(x.id) === id);
    setE((x) => (c ? { ...x, etablissementId: id, clientNom: c.clientNom, clientContact: c.clientContact, clientAdresse: c.clientAdresse, clientSiret: c.clientSiret, clientTva: c.clientTva } : { ...x, etablissementId: "" }));
    setRepas((r) => ({ ...depart(c?.mode ?? "REPAS", c), parJour: r.parJour, jours: r.jours }));
  };
  const champ = (nom: keyof EnteteDevis) => ({ name: nom, value: e[nom], onChange: (x: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const v = x.target.value; setE((y) => ({ ...y, [nom]: v })); } });

  const changer = (cle: number, x: Partial<Ligne>) => setLignes((l) => l.map((y) => (y.cle === cle ? { ...y, ...x } : y)));
  /** Désignation déjà chiffrée dans un devis précédent : son prix, son unité et sa TVA reviennent, si le prix est encore vide. */
  const nommer = (l: Ligne, designation: string) => {
    const connue = l.prixHT === "" ? dejaChiffres.find((x) => x.designation === designation) : undefined;
    changer(l.cle, connue ? { designation, unite: connue.unite, prixHT: saisie(connue.prixHT), tauxTva: String(connue.tauxTva) } : { designation });
  };
  const deplacer = (i: number, vers: number) => setLignes((l) => { const n = [...l]; const [x] = n.splice(i, 1); n.splice(vers, 0, x); return n; });

  const chiffrees = lignes.map((l) => ({ designation: l.designation, quantite: lireNombre(l.quantite) ?? 0, unite: l.unite, prixHT: lireNombre(l.prixHT) ?? 0, tauxTva: Number(l.tauxTva) }));
  const remise = lireNombre(e.remise) ?? 0, acompte = lireNombre(e.acompte) ?? 0;
  const t = totauxDevis(chiffrees, remise, acompte);
  const taux = [...new Set([...tva, ...lignes.map((l) => Number(l.tauxTva)), Number(repas.tva), Number(prestation.tva)])].sort((a, b) => a - b);
  const optionsTva = taux.map((x) => <option key={x} value={x}>{x.toLocaleString("fr-FR")} %</option>);

  return (
    // Envoi à la main : en cas d'erreur, la saisie reste en place
    <form className="form-devis" onSubmit={(x) => { x.preventDefault(); const f = new FormData(x.currentTarget); startTransition(() => envoyer(f)); }}>
      <input type="hidden" name="siteId" value={siteId} />
      {devisId && <input type="hidden" name="devisId" value={devisId} />}
      <input type="hidden" name="lignes" value={JSON.stringify(lignes.map(({ cle: _, ...l }) => l))} />
      <div className="deux-colonnes">
        <section className="carte formulaire">
          <h3 style={{ margin: 0 }}>Client</h3>
          <div className="ligne choix-client" role="radiogroup" aria-label="Client">
            <label className="coche"><input type="radio" checked={origine === "liste"} onChange={() => changerOrigine("liste")} /> Client de la liste</label>
            <label className="coche"><input type="radio" checked={origine === "autre"} onChange={() => changerOrigine("autre")} /> Autre client (saisie libre)</label>
          </div>
          {origine === "liste" && <label className="champ">Client
            <select name="etablissementId" value={e.etablissementId} onChange={(x) => choisirClient(x.target.value)} required>
              <option value="">Choisir un client</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.nom} · {c.type}</option>)}
            </select></label>}
          <label className="champ">{origine === "liste" ? "Nom sur le devis" : "Nom du client"}<input {...champ("clientNom")} required placeholder="Mairie de…, association, particulier…" /></label>
          <label className="champ">À l&apos;attention de<input {...champ("clientContact")} placeholder="facultatif" /></label>
          <label className="champ">Adresse<input {...champ("clientAdresse")} /></label>
          <div className="ligne"><label className="champ">SIRET<input {...champ("clientSiret")} /></label><label className="champ">TVA intracom.<input {...champ("clientTva")} /></label></div>
        </section>
        <section className="carte formulaire">
          <h3 style={{ margin: 0 }}>Prestation</h3>
          <label className="champ">Objet<input {...champ("objet")} placeholder="Livraison de repas en liaison froide, buffet…" /></label>
          <label className="champ">Date ou période de la prestation<input {...champ("periode")} placeholder="ex. du 4 janvier au 3 juillet, 140 jours" /></label>
          <div className="ligne"><label className="champ">Date du devis<input type="date" {...champ("date")} required /></label><label className="champ">Valable jusqu&apos;au<input type="date" {...champ("validite")} min={e.date} required /></label></div>
          <label className="champ">Conditions<textarea {...champ("conditions")} rows={4} /></label>
        </section>
      </div>

      <section className="carte">
        <h3 style={{ margin: "0 0 4px" }}>Ajouter une prestation</h3>
        <p className="muted" style={{ margin: "0 0 12px" }}>Buffet, cocktail, plateau… Vous composez ensuite son menu avec les fiches recettes. {dernierPrix(prestation.cle) ? "Le prix est celui de votre dernier devis." : ""}</p>
        <div className="ligne" style={{ margin: 0 }} onKeyDown={(x) => { if (x.key === "Enter" && (x.target as HTMLElement).tagName === "INPUT") { x.preventDefault(); ajouterPrestation(); } }}>
          <label className="champ">Prestation<select value={prestation.cle} onChange={(x) => setPrestation((y) => ({ ...departPrestation(x.target.value), quantite: y.quantite }))}>
            {GROUPES.map((g) => <optgroup key={g} label={g}>{PRESTATIONS.filter((p) => p.groupe === g).map((p) => <option key={p.cle} value={p.cle}>{p.nom}</option>)}</optgroup>)}</select></label>
          <label className="champ">{choisie.unite === "personne" ? "Personnes" : choisie.unite === "heure" ? "Heures" : "Quantité"}<input className="petit" inputMode="decimal" value={prestation.quantite} onChange={(x) => setPrestation({ ...prestation, quantite: x.target.value })} /></label>
          <label className="champ">Prix HT par {choisie.unite}<input className="petit" inputMode="decimal" value={prestation.prix} onChange={(x) => setPrestation({ ...prestation, prix: x.target.value })} /></label>
          <label className="champ">TVA<select value={prestation.tva} onChange={(x) => setPrestation({ ...prestation, tva: x.target.value })}>{optionsTva}</select></label>
          <button type="button" className="second" onClick={ajouterPrestation}>Ajouter la prestation</button>
        </div>
        {manquePrestation && <p className="erreur" style={{ margin: "12px 0 0" }} role="alert">{manquePrestation}</p>}
      </section>

      {elements.length > 0 && convives.length > 0 && (
        <section className="carte">
          <h3 style={{ margin: "0 0 4px" }}>Ajouter des repas livrés au quotidien</h3>
          <p className="muted" style={{ margin: "0 0 12px" }}>Le prix vient {client ? "des prix de ce client, sinon du tarif général" : "du tarif général"} ; vous pouvez le changer pour ce devis.</p>
          <div className="ligne" style={{ margin: 0 }} onKeyDown={(x) => { if (x.key === "Enter" && (x.target as HTMLElement).tagName === "INPUT") { x.preventDefault(); ajouterRepas(); } }}>
            <label className="champ">Repas<select value={repas.element} onChange={(x) => choisirRepas({ element: x.target.value })}>{elements.map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="champ">Convives<select value={repas.convive} onChange={(x) => choisirRepas({ convive: x.target.value })}>{convives.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="champ">Repas par jour<input className="petit" inputMode="decimal" value={repas.parJour} onChange={(x) => setRepas({ ...repas, parJour: x.target.value })} /></label>
            <label className="champ">Jours<input className="petit" inputMode="decimal" value={repas.jours} onChange={(x) => setRepas({ ...repas, jours: x.target.value })} /></label>
            <label className="champ">Prix HT<input className="petit" inputMode="decimal" value={repas.prix} onChange={(x) => setRepas({ ...repas, prix: x.target.value })} /></label>
            <label className="champ">TVA<select value={repas.tva} onChange={(x) => setRepas({ ...repas, tva: x.target.value })}>{optionsTva}</select></label>
            <button type="button" className="second" onClick={ajouterRepas}>Ajouter au devis</button>
          </div>
          {manque && <p className="erreur" style={{ margin: "12px 0 0" }} role="alert">{manque}</p>}
        </section>
      )}

      {!lignes.length ? <p className="carte muted">Aucune ligne pour l&apos;instant. Ajoutez une prestation ou des repas ci-dessus, ou une ligne libre.</p> : <div className="tableau"><table className="table-gestion table-devis">
        <thead><tr><th>Désignation</th><th className="n">Quantité</th><th>Unité</th><th className="n">Prix unitaire HT</th><th>TVA</th><th className="n">Total HT</th><th></th></tr></thead>
        <tbody>
          {lignes.map((l, i) => (
            <Fragment key={l.cle}><tr className={ouverts.includes(l.cle) ? "avec-menu" : undefined}>
              <td><input className="designation" list="deja-chiffres" value={l.designation} onChange={(x) => nommer(l, x.target.value)} aria-label={`Désignation, ligne ${i + 1}`} />
                <button type="button" className="lien-bouton lien-menu" aria-expanded={ouverts.includes(l.cle)} onClick={() => basculerMenu(l)}>{ouverts.includes(l.cle) ? "Replier le menu" : ((n) => (n ? `Modifier le menu (${n} plat${n > 1 ? "s" : ""})` : "Composer le menu"))((l.menu ?? []).reduce((n, x) => n + x.plats.length, 0))}</button></td>
              <td className="n"><input className="petit" inputMode="decimal" value={l.quantite} onChange={(x) => changer(l.cle, { quantite: x.target.value })} aria-label={`Quantité, ligne ${i + 1}`} /></td>
              <td><input className="unite" value={l.unite} onChange={(x) => changer(l.cle, { unite: x.target.value })} aria-label={`Unité, ligne ${i + 1}`} /></td>
              <td className="n"><input className="petit" inputMode="decimal" value={l.prixHT} onChange={(x) => changer(l.cle, { prixHT: x.target.value })} aria-label={`Prix unitaire HT, ligne ${i + 1}`} /></td>
              <td><select value={l.tauxTva} onChange={(x) => changer(l.cle, { tauxTva: x.target.value })} aria-label={`TVA, ligne ${i + 1}`}>{optionsTva}</select></td>
              <td className="n">{euros(Math.round(chiffrees[i].quantite * chiffrees[i].prixHT * 100) / 100)}</td>
              <td><div className="actions-ligne">
                <button type="button" className="lien-bouton" disabled={i === 0} onClick={() => deplacer(i, i - 1)} aria-label={`Monter la ligne ${i + 1}`}>↑</button>
                <button type="button" className="lien-bouton" disabled={i === lignes.length - 1} onClick={() => deplacer(i, i + 1)} aria-label={`Descendre la ligne ${i + 1}`}>↓</button>
                <button type="button" className="lien-bouton danger" onClick={() => setLignes((x) => x.filter((y) => y.cle !== l.cle))}>Retirer</button>
              </div></td>
            </tr>
            {ouverts.includes(l.cle) && <tr className="ligne-menu"><td colSpan={7}><ComposeurMenu siteId={siteId} fiches={fiches} menu={l.menu ?? []} changer={(menu) => changer(l.cle, { menu })} prixHT={lireNombre(l.prixHT)} quantite={lireNombre(l.quantite) ?? 0} /></td></tr>}
            </Fragment>
          ))}
        </tbody>
      </table></div>}
      <datalist id="deja-chiffres">{dejaChiffres.map((x) => <option key={x.designation} value={x.designation}>{euros(x.prixHT)}</option>)}</datalist>

      <div className="bas-devis">
        <div>
          <button type="button" className="second" onClick={() => setLignes((l) => [...l, vide(suivante.current++)])}>Ajouter une ligne libre</button>
          <div className="ligne" style={{ marginTop: 16 }}>
            <label className="champ">Remise (%)<input className="petit" inputMode="decimal" {...champ("remise")} /></label>
            <label className="champ">Acompte à la commande (%)<input className="petit" inputMode="decimal" {...champ("acompte")} /></label>
          </div>
        </div>
        <table className="totaux-devis"><tbody>
          {t.montantRemise > 0 && <><tr><td>Total avant remise</td><td className="n">{euros(t.brut)}</td></tr><tr><td>Remise</td><td className="n">- {euros(t.montantRemise)}</td></tr></>}
          <tr><td>Total HT</td><td className="n">{euros(t.ht)}</td></tr>
          {t.ventilation.map((v) => <tr key={v.taux}><td>TVA {v.taux.toLocaleString("fr-FR")} %</td><td className="n">{euros(v.tva)}</td></tr>)}
          <tr className="fort"><td>Total TTC</td><td className="n">{euros(t.ttc)}</td></tr>
          {t.montantAcompte > 0 && <tr><td>Acompte à la commande</td><td className="n">{euros(t.montantAcompte)}</td></tr>}
        </tbody></table>
      </div>
      {etat.erreur && <div className="erreur" role="alert">{etat.erreur}</div>}
      <div className="ligne"><button disabled={enCours}>{enCours ? "Enregistrement…" : "Enregistrer le devis"}</button><Link className="bouton second" href={retour}>Annuler</Link></div>
    </form>
  );
}
