"use server";

// Cessions entre sites, ou du siège vers des sites : proposées par l'un, acceptées ou refusées par l'autre.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigerSiege } from "./auth";
import { exigerCession, moduleCession, postesCession } from "./cessions";
import { moisVerrouille } from "./cloture";
import { db } from "./db";
import { libelleMois, moisValide } from "./gestion";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const nombre = (v: string) => { const s = v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", "."); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? Math.round(n * 100) / 100 : null; };
const rafraichir = () => { revalidatePath("/gestion", "layout"); revalidatePath("/admin/gestion/cessions"); };

/** Un site envoie une charge à un autre. */
export async function creerCession(f: FormData) {
  const { u, site, ouvert } = await exigerCession(Number(txt(f, "siteId")) || 0, true);
  const mois = moisValide(txt(f, "mois")), page = `/gestion/${site.id}/cessions?mois=${mois}`;
  const erreur = (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`);
  const poste = (await postesCession()).find((p) => p.valeur === txt(f, "poste")), montantHT = nombre(txt(f, "montantHT")), description = txt(f, "description");
  if (!poste || !ouvert(poste.module)) return erreur("Choisissez ce que vous envoyez.");
  if (!montantHT || montantHT < 0 || !description) return erreur("Indiquez une description et un montant HT supérieur à zéro.");
  const vers = await db.siteGestion.findFirst({ where: { id: Number(txt(f, "versSiteId")) || 0, actif: true } });
  if (!vers || vers.id === site.id) return erreur("Choisissez le site qui reçoit.");
  if (!vers.modules.includes(poste.module)) return erreur(`${vers.nom} n'a pas le module qui permet d'accepter cette cession.`);
  for (const s of [site, vers]) { const m = await moisVerrouille(s.id, mois); if (m) return erreur(`${s.nom} : ${m}`); }
  await db.cession.create({ data: { deSiteId: site.id, versSiteId: vers.id, mois, nature: poste.nature, categorie: poste.categorie, description, montantHT, creePar: u.nom } });
  rafraichir();
  redirect(`${page}&ok=envoyee`);
}

/** Le siège répartit une charge : un montant par site. */
export async function creerCessionsSiege(f: FormData) {
  const { u, sites: permis } = await exigerSiege("siege_cessions");
  const mois = moisValide(txt(f, "mois")), page = `/admin/gestion/cessions?mois=${mois}`;
  const erreur = (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`);
  const poste = (await postesCession()).find((p) => p.valeur === txt(f, "poste")), description = txt(f, "description");
  if (!poste || !description) return erreur("Choisissez une rubrique et indiquez une description.");
  const sites = await db.siteGestion.findMany({ where: { actif: true, ...(permis ? { id: { in: permis } } : {}) }, orderBy: { code: "asc" } });
  const lignes = [];
  for (const s of sites) {
    const v = txt(f, `montant_${s.id}`), montantHT = nombre(v);
    if (!v) continue;
    if (!montantHT || montantHT < 0) return erreur(`Montant non valable pour ${s.nom}. Rien n'a été envoyé.`);
    if (!s.modules.includes(poste.module)) return erreur(`${s.nom} n'a pas le module qui permet d'accepter cette cession. Rien n'a été envoyé.`);
    const m = await moisVerrouille(s.id, mois);
    if (m) return erreur(`${s.nom} : ${m} Rien n'a été envoyé.`);
    lignes.push({ versSiteId: s.id, mois, nature: poste.nature, categorie: poste.categorie, description, montantHT, creePar: u.nom });
  }
  if (!lignes.length) return erreur("Indiquez le montant d'au moins un site.");
  await db.cession.createMany({ data: lignes });
  rafraichir();
  redirect(`${page}&ok=${lignes.length}`);
}

/** Le site qui reçoit accepte ou refuse : une cession acceptée compte aussitôt chez les deux. */
export async function repondreCession(f: FormData) {
  const { site, ouvert } = await exigerCession(Number(txt(f, "siteId")) || 0, true);
  const c = await db.cession.findFirst({ where: { id: Number(txt(f, "cessionId")) || 0, versSiteId: site.id } });
  const page = `/gestion/${site.id}/cessions?mois=${c?.mois ?? ""}`;
  const erreur = (m: string): never => redirect(`${page}&erreur=${encodeURIComponent(m)}`);
  if (!c || !ouvert(await moduleCession(c))) redirect(page);
  const accepter = txt(f, "reponse") === "ACCEPTEE";
  for (const id of accepter ? [c.versSiteId, c.deSiteId] : []) { const m = id && (await moisVerrouille(id, c.mois)); if (m) erreur(m); }
  const { count } = await db.cession.updateMany({ where: { id: c.id, statut: "PROPOSEE" }, data: { statut: accepter ? "ACCEPTEE" : "REFUSEE", motif: accepter ? null : txt(f, "motif") || null, repondueLe: new Date() } });
  if (!count) erreur(`Cette cession de ${libelleMois(c.mois).toLowerCase()} a déjà eu sa réponse ou a été retirée.`);
  rafraichir();
  redirect(`${page}&ok=${accepter ? "acceptee" : "refusee"}`);
}

/** L'expéditeur retire une cession que l'autre n'a pas acceptée. */
export async function retirerCession(f: FormData) {
  const siteId = Number(txt(f, "siteId")) || null;
  const ouvert = siteId ? (await exigerCession(siteId, true)).ouvert : (await exigerSiege("siege_cessions"), () => true);
  const c = await db.cession.findFirst({ where: { id: Number(txt(f, "cessionId")) || 0, deSiteId: siteId } });
  if (c && ouvert(await moduleCession(c))) await db.cession.deleteMany({ where: { id: c.id, statut: { not: "ACCEPTEE" } } });
  rafraichir();
  redirect(`${siteId ? `/gestion/${siteId}/cessions` : "/admin/gestion/cessions"}?mois=${c?.mois ?? ""}`);
}
