"use server";

// Personnel : missions d'intérim, heures réelles des salariés et total du journal de paie.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { versDate } from "./dates";
import { exigerSiteGestion, moisValide } from "./gestion";
import { decouperMission } from "./compte-calcul";
import { moisVerrouille } from "./cloture";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const ent = (f: FormData, k: string) => { const n = parseInt(txt(f, k), 10); return Number.isFinite(n) ? n : null; };
const nombre = (v: string) => { const s = v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", "."); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
const arrondi = (n: number) => Math.round(n * 100) / 100;
const dateOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

async function ouvrir(f: FormData, onglet: string) {
  const siteId = ent(f, "siteId") ?? 0;
  await exigerSiteGestion(siteId, "personnel");
  const mois = moisValide(txt(f, "mois"));
  const page = (m = mois) => `/gestion/${siteId}/personnel?mois=${m}&onglet=${onglet}`;
  const verrou = await moisVerrouille(siteId, mois);
  if (verrou) redirect(`${page()}&erreur=${encodeURIComponent(verrou)}`);
  return {
    siteId, mois, page,
    erreur: (m: string, suite = ""): never => redirect(`${page()}${suite}&erreur=${encodeURIComponent(m)}`),
    fin: (m = mois): never => { revalidatePath(`/gestion/${siteId}`, "layout"); redirect(`${page(m)}&ok=1`); },
  };
}

/** Création ou modification d'une mission. À cheval sur plusieurs mois, elle est découpée : une partie par mois. */
export async function enregistrerMission(f: FormData) {
  const { siteId, erreur, fin: terminer } = await ouvrir(f, "interim");
  const id = ent(f, "id"), suite = id ? `&mission=${id}` : "";
  const debut = txt(f, "debut"), fin = txt(f, "fin"), heures = nombre(txt(f, "heuresPrevues")), taux = nombre(txt(f, "tauxHT"));
  if (!txt(f, "nom") || !txt(f, "agence")) erreur("Indiquez l'intérimaire et l'agence.", suite);
  if (!dateOk(debut) || !dateOk(fin) || fin < debut) erreur("Vérifiez les dates : la fin doit suivre le début.", suite);
  if (Date.parse(fin) - Date.parse(debut) > 366 * 86400000) erreur("Une mission dure un an au plus.", suite);
  if (!heures || heures <= 0 || !taux || taux <= 0) erreur("Indiquez les heures prévues et le taux horaire HT de l'agence.", suite);
  const ancienne = id ? await db.missionInterim.findFirst({ where: { id, siteId, depenseId: null } }) : null;
  if (id && !ancienne) erreur("Cette mission a déjà sa facture : supprimez d'abord la facture pour la modifier.");
  for (const [de, a] of [[debut.slice(0, 7), fin.slice(0, 7)], ...(ancienne ? [[ancienne.mois, ancienne.mois]] : [])]) { const m = await moisVerrouille(siteId, de, a); if (m) erreur(m, suite); }
  const commun = { nom: txt(f, "nom"), poste: txt(f, "poste") || null, agence: txt(f, "agence"), motif: txt(f, "motif") || null, tauxHT: arrondi(taux!), heuresFacturees: null, ecartAccepte: false };
  const parts = decouperMission(versDate(debut), versDate(fin), heures!).map((p) => ({ ...commun, mois: p.mois, debut: p.debut, fin: p.fin, heuresPrevues: p.heures }));
  await db.$transaction(parts.map((data, i) => (id && i === 0 ? db.missionInterim.update({ where: { id }, data }) : db.missionInterim.create({ data: { siteId, ...data } }))));
  terminer(parts[0].mois);
}

export async function supprimerMission(f: FormData) {
  const { siteId, mois, erreur, fin } = await ouvrir(f, "interim");
  const { count } = await db.missionInterim.deleteMany({ where: { id: ent(f, "id") ?? 0, siteId, mois, depenseId: null } });
  if (!count) erreur("Cette mission a déjà sa facture : supprimez d'abord la facture.");
  fin();
}

/** Les heures facturées diffèrent du prévu et le site est d'accord. */
export async function accepterEcart(f: FormData) {
  const { siteId, mois, fin } = await ouvrir(f, "interim");
  await db.missionInterim.updateMany({ where: { id: ent(f, "id") ?? 0, siteId, mois, depenseId: { not: null } }, data: { ecartAccepte: true } });
  fin();
}

/** Heures réelles du mois, un champ « heures_<salarié> » par ligne ; une case vide efface la saisie. */
export async function enregistrerHeures(f: FormData) {
  const { siteId, mois, erreur, fin } = await ouvrir(f, "salaries");
  const salaries = await db.salarie.findMany({ where: { siteId }, select: { id: true, nom: true } });
  const ops = [];
  for (const s of salaries) {
    if (!f.has(`heures_${s.id}`)) continue;
    const v = txt(f, `heures_${s.id}`), heures = nombre(v), cle = { salarieId_mois: { salarieId: s.id, mois } };
    if (v && (heures === null || heures < 0 || heures > 744)) erreur(`Heures non valables pour ${s.nom}. Rien n'a été enregistré.`);
    ops.push(heures === null ? db.heuresSalarie.deleteMany({ where: { salarieId: s.id, mois } })
      : db.heuresSalarie.upsert({ where: cle, update: { heures: arrondi(heures) }, create: { siteId, salarieId: s.id, mois, heures: arrondi(heures) } }));
  }
  await db.$transaction(ops);
  fin();
}

/** Total du journal de paie ; vider le brut revient au calcul de l'application. */
export async function enregistrerPaieReelle(f: FormData) {
  const { siteId, mois, erreur, fin } = await ouvrir(f, "salaries");
  const brut = nombre(txt(f, "brut")), charges = nombre(txt(f, "charges"));
  if (brut === null && charges === null) await db.paieReelle.deleteMany({ where: { siteId, mois } });
  else {
    if (brut === null || charges === null || brut < 0) erreur("Indiquez le total brut et le total des charges patronales, ou videz les deux.");
    const data = { brut: arrondi(brut!), charges: arrondi(charges!) };
    await db.paieReelle.upsert({ where: { siteId_mois: { siteId, mois } }, update: data, create: { siteId, mois, ...data } });
  }
  fin();
}
