"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { modifierDroit } from "./auth";
import { COMPOSANTES } from "./constantes";
import { REGLES_DEFAUT } from "./conditionnement-calcul";
import { initialiserConditionnement } from "./conditionnement";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const entier = (v: string) => { const n = Math.round(Number(v.replace(",", ".").replace(/\s/g, ""))); return v !== "" && Number.isFinite(n) && n >= 0 && n <= 1_000_000 ? n : null; };
const err = (chemin: string, m: string): never => redirect(`${chemin}?erreur=${encodeURIComponent(m)}`);

/** « formatId|profondeur », ou vide pour un conditionnement individuel (hors GN). */
function lireGn(v: string) {
  if (!v) return { formatId: null, profondeur: null };
  const [a, b] = v.split("|").map(Number);
  return { formatId: Number.isInteger(a) && a > 0 ? a : null, profondeur: Number.isInteger(b) && b > 0 ? b : null };
}

function lireRegle(f: FormData, s: string, retour: string) {
  const comp = txt(f, `composante${s}`);
  const min = entier(txt(f, `min${s}`)), maxTxt = txt(f, `max${s}`), max = maxTxt === "" ? null : entier(maxTxt);
  if (min === null) err(retour, "Indiquez un poids minimum (en grammes) pour chaque tranche.");
  if (maxTxt !== "" && max === null) err(retour, `Poids maximum incorrect : « ${maxTxt} ».`);
  if (max !== null && max <= min!) err(retour, `La tranche ${min} → ${max} g est vide : le maximum doit être supérieur au minimum.`);
  const ppbTxt = txt(f, `ppb${s}`), ppb = ppbTxt === "" ? null : entier(ppbTxt);
  if (ppbTxt !== "" && (ppb === null || ppb < 1)) err(retour, `Portions par bac incorrectes : « ${ppbTxt} ».`);
  return { composante: COMPOSANTES.includes(comp) ? comp : null, min: min!, max, portionsParBac: ppb, ...lireGn(txt(f, `gn${s}`)), commentaire: txt(f, `commentaire${s}`) || null };
}

export async function enregistrerRegles(f: FormData) {
  const retour = "/conditionnement/regles";
  await modifierDroit("production");
  const ids = f.getAll("id").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const maj: { id: number; data: ReturnType<typeof lireRegle> }[] = [];
  const suppr: number[] = [];
  for (const id of ids) {
    if (f.get(`suppr_${id}`) === "on") { suppr.push(id); continue; }
    maj.push({ id, data: lireRegle(f, `_${id}`, retour) });
  }
  const nouvelle = txt(f, "min_n") !== "" ? lireRegle(f, "_n", retour) : null;
  await db.$transaction([
    db.gnRegle.deleteMany({ where: { id: { in: suppr } } }),
    ...maj.map((m) => db.gnRegle.update({ where: { id: m.id }, data: m.data })),
    ...(nouvelle ? [db.gnRegle.create({ data: nouvelle })] : []),
  ]);
  revalidatePath("/conditionnement", "layout");
  redirect(`${retour}?ok=1`);
}

export async function reinitialiserRegles() {
  await modifierDroit("production");
  await initialiserConditionnement();
  const formats = await db.gnFormat.findMany();
  await db.$transaction([
    db.gnRegle.deleteMany({}),
    ...REGLES_DEFAUT.map((r) => db.gnRegle.create({ data: { composante: r.composante, min: r.min, max: r.max, profondeur: r.profondeur, portionsParBac: r.portionsParBac, formatId: formats.find((x) => x.code === r.format)?.id ?? null } })),
  ]);
  revalidatePath("/conditionnement", "layout");
  redirect("/conditionnement/regles?ok=defaut");
}

export async function enregistrerFormats(f: FormData) {
  const retour = "/conditionnement/formats";
  await modifierDroit("production");
  const formats = await db.gnFormat.findMany();
  const ops = [];
  for (const g of formats) {
    const profondeurs = f.getAll(`p_${g.id}`).map(Number).filter((n) => Number.isInteger(n) && n > 0);
    const autre = entier(txt(f, `autre_${g.id}`));
    if (autre !== null && autre >= 10 && autre <= 300 && !profondeurs.includes(autre)) profondeurs.push(autre);
    const actif = f.get(`actif_${g.id}`) === "on";
    if (actif && !profondeurs.length) err(retour, `Cochez au moins une profondeur pour le GN ${g.code}.`);
    ops.push(db.gnFormat.update({ where: { id: g.id }, data: { actif, profondeurs: profondeurs.sort((a, b) => a - b) } }));
  }
  await db.$transaction(ops);
  revalidatePath("/conditionnement", "layout");
  redirect(`${retour}?ok=1`);
}
