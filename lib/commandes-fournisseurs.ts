import { stocksDe, espaceCuisine } from "./stock";
import { db } from "./db";
import { calculerProduction } from "./production";
import type { Base } from "./previsionnel-calcul";
import { ajouterJours, jourSemaine, versDate, versISO, aujourdhuiISO, heureLimiteCommande } from "./dates";
import type { Fournisseur, Produit } from "@prisma/client";

// Module « Commandes fournisseurs » : relié aux fiches et référentiels (catalogue produits, fournisseurs,
// fiches recettes via le plan de production), au HACCP (lots à la réception) et aux achats des codes de gestion.

export const STATUTS_CF: Record<string, { libelle: string; classe: string }> = {
  BROUILLON: { libelle: "Brouillon", classe: "gris" },
  ENVOYEE: { libelle: "Envoyée", classe: "bleu" },
  CONFIRMEE: { libelle: "Confirmée", classe: "violet" },
  PARTIELLE: { libelle: "Reçue en partie", classe: "orange" },
  RECUE: { libelle: "Reçue", classe: "vert" },
  ANNULEE: { libelle: "Annulée", classe: "rouge" },
};
export const MODES_ENVOI: Record<string, string> = { EMAIL: "E-mail (bon de commande)", EDI: "EDI (fichier EDIFACT ORDERS)", PORTAIL: "Portail du fournisseur", TELEPHONE: "Téléphone" };
export const JOURS = ["", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const EN_COURS = ["BROUILLON", "ENVOYEE", "CONFIRMEE", "PARTIELLE"];

export const totalLignes = (lignes: { quantite: number; prixCond: number }[]) => lignes.reduce((s, l) => s + l.quantite * l.prixCond, 0);
export const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** Prochain numéro de bon de commande : BC-AAAA-0001 */
export async function nouveauNumero(): Promise<string> {
  const annee = aujourdhuiISO().slice(0, 4);
  const dernier = await db.commandeFournisseur.findFirst({ where: { numero: { startsWith: `BC-${annee}-` } }, orderBy: { numero: "desc" } });
  const n = dernier ? Number(dernier.numero.split("-")[2]) + 1 : 1;
  return `BC-${annee}-${String(n).padStart(4, "0")}`;
}

/** Première date de livraison possible chez ce fournisseur (délai, jours de livraison, heure limite). */
export function premiereLivraison(f: Pick<Fournisseur, "delaiJours" | "joursLivraison" | "heureLimite">, maintenant = new Date()): Date {
  let d = ajouterJours(versDate(aujourdhuiISO()), Math.max(1, f.delaiJours));
  for (let i = 0; i < 21; i++, d = ajouterJours(d, 1)) {
    if (f.joursLivraison.length && !f.joursLivraison.includes(jourSemaine(d))) continue;
    if (heureLimiteCommande(d, Math.max(1, f.delaiJours), f.heureLimite) > maintenant) return d;
  }
  return d;
}

/** Dernier jour de livraison du fournisseur au plus tard à la date voulue (et pas avant la première possible). */
export function livraisonPour(f: Pick<Fournisseur, "delaiJours" | "joursLivraison" | "heureLimite">, auPlusTard: Date): { date: Date; tardive: boolean } {
  const min = premiereLivraison(f);
  let d = auPlusTard;
  for (let i = 0; i < 14 && d >= min; i++, d = ajouterJours(d, -1)) {
    if (!f.joursLivraison.length || f.joursLivraison.includes(jourSemaine(d))) return { date: d, tardive: false };
  }
  return { date: min, tardive: min > auPlusTard };
}

export type LigneProposee = { produit: Produit; besoin: number; stock: number; enCommande: number; aCommander: number; nbCond: number; motif: string; pourLe: Date | null };
export type Proposition = { fournisseur: Fournisseur | null; lignes: LigneProposee[]; total: number; livraison: Date | null; tardive: boolean };

/**
 * Propositions de commande : besoins du plan de production (fiches recettes × commandes clients × grammages)
 * sur la période, moins le stock et ce qui est déjà commandé, plus le réassort des produits sous leur stock minimum.
 * La cuisine produit la veille (J-1) : la marchandise doit arriver au plus tard la veille de la consommation.
 */
// cuisineId : cuisine centrale qui commande (ses clients, son stock, ses bons en cours) ; base : commandes réelles ou prévisionnel
export async function propositionsCommande(debutISO: string, jours: number, cuisineId: number | null = null, base: Base = "reel"): Promise<Proposition[]> {
  const besoins = new Map<number, { besoin: number; pourLe: Date }>();
  for (let i = 0; i < jours; i++) {
    const date = ajouterJours(versDate(debutISO), i);
    for (const repas of ["MIDI", "SOIR"] as const) {
      const p = await calculerProduction(date, repas, cuisineId ? { etablissement: { cuisineId } } : {}, cuisineId, base);
      for (const b of p.besoins) {
        const x = besoins.get(b.produitId) ?? { besoin: 0, pourLe: ajouterJours(date, -1) };
        x.besoin += b.besoin;
        besoins.set(b.produitId, x);
      }
    }
  }
  const [produits, ouvertes] = await Promise.all([
    db.produit.findMany({ where: { actif: true, OR: [{ id: { in: [...besoins.keys()] } }, { stockMini: { gt: 0 } }] }, include: { fournisseur: true } }),
    db.ligneCommandeFournisseur.findMany({ where: { commande: { siteId: null, ...(cuisineId ? { cuisineId } : {}), statut: { in: EN_COURS } } } }),
  ]);
  const stocks = await stocksDe(espaceCuisine(cuisineId));
  const enCommande = new Map<number, number>();
  for (const l of ouvertes) enCommande.set(l.produitId, (enCommande.get(l.produitId) ?? 0) + Math.max(0, l.quantite - (l.quantiteRecue ?? 0)));

  const parFournisseur = new Map<number, Proposition>();
  for (const pr of produits) {
    const b = besoins.get(pr.id);
    const cmd = (enCommande.get(pr.id) ?? 0) * pr.qteParCond;
    const besoin = Math.round(b?.besoin ?? 0);
    // Réassort : remonter au stock minimum après consommation des besoins
    const stock = stocks.get(pr.id) ?? 0;
    const manque = besoin + pr.stockMini - stock - cmd;
    if (manque <= 0) continue;
    const nbCond = pr.qteParCond > 0 ? Math.ceil(manque / pr.qteParCond) : 0;
    if (!nbCond) continue;
    const motif = b && besoin > stock + cmd ? (pr.stockMini > 0 ? "Plan de production + stock minimum" : "Plan de production") : "Stock minimum";
    const cle = pr.fournisseurId ?? 0;
    const prop = parFournisseur.get(cle) ?? { fournisseur: pr.fournisseur, lignes: [], total: 0, livraison: null, tardive: false };
    prop.lignes.push({ produit: pr, besoin, stock, enCommande: cmd, aCommander: manque, nbCond, motif, pourLe: b?.pourLe ?? null });
    prop.total += nbCond * pr.prixCond;
    parFournisseur.set(cle, prop);
  }
  for (const p of parFournisseur.values()) {
    p.lignes.sort((a, b) => a.produit.nom.localeCompare(b.produit.nom));
    if (!p.fournisseur) continue;
    const dates = p.lignes.map((l) => l.pourLe).filter((d): d is Date => Boolean(d));
    const auPlusTard = dates.length ? new Date(Math.min(...dates.map((d) => d.getTime()))) : ajouterJours(premiereLivraison(p.fournisseur), 0);
    const l = livraisonPour(p.fournisseur, auPlusTard);
    p.livraison = l.date; p.tardive = l.tardive;
  }
  return [...parFournisseur.values()].sort((a, b) => (a.fournisseur?.nom ?? "~").localeCompare(b.fournisseur?.nom ?? "~"));
}

// ---------- EDI : message EDIFACT ORDERS (D96A, profil EANCOM simplifié) ----------
const edi = (t: string | number | null | undefined) => String(t ?? "").replace(/([?'+:])/g, "?$1").replace(/[\r\n]+/g, " ");
const aaaammjj = (d: Date) => versISO(d).replace(/-/g, "");

export function messageEdifact(c: {
  numero: string; creeLe: Date; dateLivraison: Date; note: string | null;
  fournisseur: { nom: string; gln: string | null; codeClient: string | null };
  lignes: { quantite: number; prixCond: number; produit: { nom: string; ean: string | null; reference: string | null; conditionnement: string | null } }[];
}, emetteur: { nom: string; gln: string | null }): string {
  const ref = c.numero.replace(/\D/g, "").slice(-14) || "1";
  const maintenant = new Date();
  const heure = maintenant.toISOString().slice(11, 16).replace(":", "");
  const seg: string[] = [
    `UNH+${ref}+ORDERS:D:96A:UN:EAN008`,
    `BGM+220+${edi(c.numero)}+9`,
    `DTM+137:${aaaammjj(c.creeLe)}:102`,
    `DTM+2:${aaaammjj(c.dateLivraison)}:102`,
    ...(c.note ? [`FTX+AAI+++${edi(c.note).slice(0, 350)}`] : []),
    `NAD+BY+${edi(emetteur.gln ?? "")}::9++${edi(emetteur.nom)}`,
    `NAD+SU+${edi(c.fournisseur.gln ?? "")}::9++${edi(c.fournisseur.nom)}`,
    `NAD+DP+${edi(emetteur.gln ?? "")}::9++${edi(emetteur.nom)}`,
    ...(c.fournisseur.codeClient ? [`RFF+IT:${edi(c.fournisseur.codeClient)}`] : []),
    `CUX+2:EUR:9`,
  ];
  c.lignes.forEach((l, i) => {
    seg.push(`LIN+${i + 1}++${edi(l.produit.ean ?? "")}:SRV`);
    if (l.produit.reference) seg.push(`PIA+1+${edi(l.produit.reference)}:SA`);
    seg.push(`IMD+F++:::${edi(l.produit.nom).slice(0, 35)}`);
    seg.push(`QTY+21:${l.quantite}:PCE`);
    seg.push(`PRI+AAA:${l.prixCond.toFixed(2)}`);
  });
  seg.push("UNS+S", `CNT+2:${c.lignes.length}`);
  seg.push(`UNT+${seg.length + 1}+${ref}`);
  return [
    "UNA:+.? '",
    `UNB+UNOC:3+${edi(emetteur.gln ?? "CUISINE")}:14+${edi(c.fournisseur.gln ?? "FOURNISSEUR")}:14+${aaaammjj(maintenant).slice(2)}:${heure}+${ref}`,
    ...seg,
    `UNZ+1+${ref}`,
  ].join("'\n") + "'\n";
}

/** Contexte des pages : cuisine centrale ou site du code de gestion (l'administration voit tout). */
export async function contexteCommandes() {
  const { exigerDroit, siteCommandes } = await import("./auth");
  const u = await exigerDroit("fournisseurs");
  const siteId = await siteCommandes(u);
  const site = siteId ? await db.siteGestion.findUnique({ where: { id: siteId } }) : null;
  // Cuisine centrale de travail (bons de la cuisine) : son code de gestion
  const { cuisineCourante } = await import("./contexte");
  const cuisineId = siteId === null ? await cuisineCourante(u) : null;
  // Filtre des bons de commande visibles
  const where = siteId ? { siteId } : cuisineId ? { siteId: null, cuisineId } : u.role === "ADMIN" ? {} : { siteId: null };
  // Identité de l'acheteur pour la cuisine centrale : réglages du code « cuisine centrale » de travail
  const { parametresCuisine } = await import("./parametres");
  const prm = await parametresCuisine(cuisineId);
  const espace = siteId ? String(siteId) : espaceCuisine(cuisineId);
  return { u, siteId, site, where, cuisine: siteId === null, cuisineId, espace, prm };
}
