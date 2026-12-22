"use server";
// Mes conditionnements, Mes modèles et Attribution condi.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { modifierDroit } from "./auth";
import { COMPOSANTES } from "./constantes";
import { GROUPES_CONTENANT } from "./conditionnements";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const poids = (f: FormData, k: string) => { const v = txt(f, k).replace(",", ".").replace(/\s/g, ""); const n = Number(v); return v !== "" && Number.isFinite(n) && n >= 0 ? n : null; };
const coche = (f: FormData, k: string) => f.get(k) === "on";
const err = (chemin: string, m: string): never => redirect(`${chemin}?erreur=${encodeURIComponent(m)}`);

export async function enregistrerContenant(f: FormData) {
  await modifierDroit("production");
  const retour = "/conditionnement/contenants";
  const id = Number(txt(f, "id")) || 0;
  const libelle = txt(f, "libelle");
  if (!libelle) err(retour, "Indiquez le libellé du conditionnement.");
  const doublon = await db.contenant.findFirst({ where: { libelle: { equals: libelle, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (doublon) err(retour, `« ${libelle} » existe déjà. Pour une autre variante de remplissage, ajoutez un repère (ex. « ${libelle}. »).`);
  const [formatId, profondeur] = txt(f, "gn").split("|").map(Number);
  const data = {
    groupe: GROUPES_CONTENANT.includes(txt(f, "groupe")) ? txt(f, "groupe") : "GN",
    libelle, libelleSite: txt(f, "libelleSite") || null,
    formatId: formatId > 0 ? formatId : null, profondeur: profondeur > 0 ? profondeur : null,
    consigne: coche(f, "consigne"), recyclable: coche(f, "recyclable"), lavageClient: coche(f, "lavageClient"),
    collectif: txt(f, "type") !== "individuel",
    poidsVide: poids(f, "poidsVide"), poidsMin: poids(f, "poidsMin"), poidsMax: poids(f, "poidsMax"),
    actif: id ? coche(f, "actif") : true,
  };
  if (data.poidsMin !== null && data.poidsMax !== null && data.poidsMax < data.poidsMin) err(retour, `${libelle} : le poids maximum doit être supérieur au poids minimum.`);
  if (id) await db.contenant.update({ where: { id }, data });
  else await db.contenant.create({ data: { ...data, ordre: await db.contenant.count() } });
  revalidatePath(retour);
  redirect(`${retour}?ok=1`);
}

export async function supprimerContenant(f: FormData) {
  await modifierDroit("production");
  await db.contenant.delete({ where: { id: Number(txt(f, "id")) || 0 } }).catch(() => null);
  redirect("/conditionnement/contenants?ok=1");
}

export async function enregistrerModele(f: FormData) {
  await modifierDroit("production");
  const retour = "/conditionnement/modeles";
  const id = Number(txt(f, "id")) || 0;
  const nom = txt(f, "nom");
  if (!nom) err(retour, "Indiquez le nom du modèle.");
  const doublon = await db.modeleCondi.findFirst({ where: { nom: { equals: nom, mode: "insensitive" }, ...(id ? { id: { not: id } } : {}) } });
  if (doublon) err(retour, `Un modèle s'appelle déjà « ${nom} ».`);
  const contenants = f.getAll("contenants").map(Number).filter((n) => n > 0);
  if (!contenants.length) err(retour, `${nom} : cochez au moins un conditionnement.`);
  const data = {
    nom, dossier: COMPOSANTES.includes(txt(f, "dossier")) ? txt(f, "dossier") : "Plat",
    poidsMin: poids(f, "poidsMin"), poidsMax: poids(f, "poidsMax"), melange: coche(f, "melange"), actif: id ? coche(f, "actif") : true,
  };
  await db.$transaction(async (tx) => {
    const m = id ? await tx.modeleCondi.update({ where: { id }, data }) : await tx.modeleCondi.create({ data });
    await tx.modeleContenant.deleteMany({ where: { modeleId: m.id } });
    await tx.modeleContenant.createMany({ data: contenants.map((contenantId, ordre) => ({ modeleId: m.id, contenantId, ordre })) });
  });
  revalidatePath(retour);
  redirect(`${retour}?ok=1&dossier=${encodeURIComponent(data.dossier)}`);
}

export async function supprimerModele(f: FormData) {
  await modifierDroit("production");
  await db.modeleCondi.delete({ where: { id: Number(txt(f, "id")) || 0 } }).catch(() => null);
  redirect("/conditionnement/modeles?ok=1");
}

/** Attribution condi. : modèle et atelier de chaque fiche affichée (champs m_<id> et a_<id>). */
export async function enregistrerAttributions(f: FormData) {
  await modifierDroit("production");
  const ids = f.getAll("ids").map(Number).filter((n) => n > 0);
  const modeles = new Set((await db.modeleCondi.findMany({ select: { id: true } })).map((m) => m.id));
  for (const id of ids) {
    const m = Number(txt(f, `m_${id}`)) || null;
    const atelier = txt(f, `a_${id}`) || null;
    await db.recette.update({ where: { id }, data: { modeleCondiId: m && modeles.has(m) ? m : null, atelier } });
  }
  revalidatePath("/conditionnement/attribution");
  redirect(`/conditionnement/attribution?ok=${ids.length}${txt(f, "retour")}`);
}
