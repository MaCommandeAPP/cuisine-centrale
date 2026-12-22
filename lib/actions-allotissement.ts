"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { modifierDroit, exigerRole, peutModifier } from "./auth";
import { idsClientsVisibles } from "./contexte";
import { versDate, aujourdhuiISO } from "./dates";
import { OUVERTURES, type Ouverture, type Place } from "./allotissement-calcul";
import { lireLocal, cuisineAllot, cuisinesAllot, propositionPour, enregistrerPlaces, recalculerImplantation, recalculerRepartition, TYPES_NC } from "./allotissement";
import { avisIAPlacement } from "./ia-allotissement";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string, min: number, max: number, def: number) => { const n = Number(txt(f, k).replace(",", ".")); return Number.isFinite(n) && n >= min && n <= max ? n : def; };
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);
const heure = (v: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : null);

function rafraichir() {
  revalidatePath("/allotissement", "layout");
  revalidatePath("/chauffeur", "layout");
}

/** Local, étagères et recalculs : propres à chaque cuisine centrale, comme les tournées et les véhicules. */
async function exigerGlobal() {
  const u = await modifierDroit("allotissement");
  return { u, cuisine: await cuisineAllot(u) };
}

/** Choix de la cuisine centrale dont on gère l'allotissement (quand on en voit plusieurs). */
export async function choisirCuisineAllot(f: FormData) {
  const u = await modifierDroit("allotissement");
  const id = Number(txt(f, "cuisineId"));
  const { liste } = await cuisinesAllot(u);
  if (liste.some((c) => c.id === id)) (await cookies()).set("allotCuisine", String(id), { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 30 });
  const retour = txt(f, "retour");
  redirect(retour.startsWith("/allotissement") ? retour : "/allotissement");
}

export async function enregistrerLocal(f: FormData) {
  const retour = "/allotissement/local";
  const { cuisine } = await exigerGlobal();
  const ouvertures: Ouverture[] = [];
  for (let i = 0; i < 10; i++) {
    const type = txt(f, `o_type_${i}`), mur = txt(f, `o_mur_${i}`);
    if (!type || !(type in OUVERTURES) || !["N", "S", "E", "O"].includes(mur)) continue;
    ouvertures.push({ type: type as Ouverture["type"], mur: mur as Ouverture["mur"], position: num(f, `o_pos_${i}`, 0, 200, 0), largeur: num(f, `o_larg_${i}`, 0.5, 20, 1) });
  }
  const data = {
    mode: txt(f, "mode") === "NORMAL" ? "NORMAL" : "NUMERO",
    longueur: num(f, "longueur", 2, 200, 12), largeur: num(f, "largeur", 2, 200, 8), hauteur: num(f, "hauteur", 2, 15, 3),
    etagereLongueur: num(f, "etagereLongueur", 0.5, 6, 1.8), etagereProfondeur: num(f, "etagereProfondeur", 0.3, 2, 0.6),
    etagereNiveaux: Math.round(num(f, "etagereNiveaux", 1, 12, 5)), etagereHauteur: num(f, "etagereHauteur", 0.5, 6, 2),
    largeurAllee: num(f, "largeurAllee", 0.8, 5, 1.2), caisseLongueur: num(f, "caisseLongueur", 0.2, 2, 0.6),
    couvertsParCaisse: Math.round(num(f, "couvertsParCaisse", 1, 500, 20)),
    controleClients: f.get("controleClients") === "on", parTournee: f.get("parTournee") === "on",
    seuilNc: Math.round(num(f, "seuilNc", 1, 20, 3)),
    ouvertures,
  };
  for (const o of ouvertures) {
    const mur = o.mur === "N" || o.mur === "S" ? data.longueur : data.largeur;
    if (o.position + o.largeur > mur + 0.01) err(retour, `L'ouverture « ${OUVERTURES[o.type].libelle} » dépasse du mur (${mur} m).`);
  }
  const avant = await lireLocal(cuisine);
  await db.allotLocal.update({ where: { id: avant.id }, data });
  const geometrie = ["longueur", "largeur", "etagereLongueur", "etagereProfondeur", "etagereNiveaux", "largeurAllee", "caisseLongueur"] as const;
  const change = geometrie.some((k) => avant[k] !== data[k]) || JSON.stringify(avant.ouvertures) !== JSON.stringify(ouvertures) || !(await db.allotEtagere.count({ where: { cuisineId: cuisine } }));
  if (change) await recalculerImplantation(cuisine);
  else if (avant.parTournee !== data.parTournee || avant.couvertsParCaisse !== data.couvertsParCaisse) await recalculerRepartition(cuisine);
  rafraichir();
  redirect(change ? "/allotissement?ok=implantation" : `${retour}?ok=1`);
}

export async function recalculerTout(f: FormData) {
  const { cuisine } = await exigerGlobal();
  if (txt(f, "etageres") === "1") await recalculerImplantation(cuisine); else await recalculerRepartition(cuisine);
  rafraichir();
  redirect("/allotissement?ok=repartition");
}

/** Agrément (berceaux / couverts) et option « à recontrôler » de chaque client visible. */
export async function enregistrerClientsAllot(f: FormData) {
  const u = await modifierDroit("allotissement");
  const visibles = await idsClientsVisibles(u);
  const ids = f.getAll("id").map(Number).filter((id) => id && (!visibles || visibles.has(id)));
  await db.$transaction(ids.map((id) => {
    const b = txt(f, `berceaux_${id}`);
    const n = parseInt(b, 10);
    return db.etablissement.update({ where: { id }, data: { berceaux: b && Number.isFinite(n) && n >= 0 ? n : null, allotRecontrole: f.get(`recontrole_${id}`) === "on" } });
  }));
  rafraichir();
  redirect("/allotissement/clients?ok=1");
}

export async function enregistrerHeuresChargement(f: FormData) {
  const { cuisine } = await exigerGlobal();
  const ts = await db.tournee.findMany({ where: { actif: true, cuisineId: cuisine }, select: { id: true } });
  await db.$transaction(ts.map((t) => db.tournee.update({ where: { id: t.id }, data: { heureChargement: heure(txt(f, `heure_${t.id}`)) } })));
  if (f.get("recalculer") === "on") await recalculerRepartition(cuisine);
  rafraichir();
  redirect("/allotissement/tournees?ok=1");
}

export async function appliquerPlacement(f: FormData) {
  const retour = "/allotissement/ouverture";
  const u = await modifierDroit("allotissement");
  const id = Number(txt(f, "clientId"));
  const visibles = await idsClientsVisibles(u);
  if (visibles && !visibles.has(id)) err(retour, "Client introuvable.");
  const r = await propositionPour(await cuisineAllot(u), id);
  if (!r) err(retour, "Client introuvable.");
  const { proposition: p, clients, etat } = r!;
  if (p.type === "IMPOSSIBLE" || !p.place) err(`${retour}?client=${id}`, "Pas de place disponible : ajoutez des étagères.");
  const places = new Map<number, Place>(etat.places);
  places.delete(id);
  for (const d of p.deplacements) places.set(d.clientId, d.vers);
  places.set(id, p.place!);
  await enregistrerPlaces(r!.local.cuisineId, places, new Map(clients.map((c) => [c.allot.id, c.allot.caisses])));
  rafraichir();
  redirect(`/allotissement?ok=place&client=${id}`);
}

export async function demanderAvisIA(f: FormData) {
  const id = Number(txt(f, "clientId"));
  const retour = `/allotissement/ouverture?client=${id}`;
  const u = await modifierDroit("allotissement");
  const visibles = await idsClientsVisibles(u);
  if (visibles && !visibles.has(id)) err("/allotissement/ouverture", "Client introuvable.");
  const r = await propositionPour(await cuisineAllot(u), id);
  if (!r) err("/allotissement/ouverture", "Client introuvable.");
  let avis: string;
  try {
    avis = await avisIAPlacement(r!);
  } catch (e) {
    err(retour, e instanceof Error ? e.message : "L'IA n'a pas répondu.");
    return;
  }
  redirect(`${retour}&avis=${encodeURIComponent(avis.slice(0, 1500))}`);
}

// ---------- Lien chauffeurs / allotissement ----------
export async function signalerNcChargement(f: FormData) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  const tjId = Number(txt(f, "tourneeJourId"));
  const etablissementId = Number(txt(f, "etablissementId"));
  const retour = `/chauffeur/${tjId}`;
  const tj = await db.tourneeJour.findUnique({ where: { id: tjId }, include: { chauffeur: true, arrets: { select: { etablissementId: true } } } });
  if (!tj || (u.role === "CHAUFFEUR" && tj.chauffeur?.utilisateurId !== u.id)) redirect("/chauffeur");
  if (u.role !== "CHAUFFEUR" && !peutModifier(u, "livraisons") && !peutModifier(u, "allotissement")) redirect("/");
  if (!tj.arrets.some((a) => a.etablissementId === etablissementId)) err(retour, "Ce client n'est pas sur la tournée.");
  const type = txt(f, "type") in TYPES_NC ? txt(f, "type") : "AUTRE";
  await db.allotNonConformite.create({
    data: { etablissementId, date: tj.date, tourneeJourId: tj.id, chauffeurId: tj.chauffeurId, type, commentaire: txt(f, "commentaire") || null, declarePar: u.nom },
  });
  const etab = await db.etablissement.findUnique({ where: { id: etablissementId }, select: { cuisineId: true } });
  const l = await lireLocal(etab?.cuisineId ?? null);
  const n = await db.allotNonConformite.count({ where: { etablissementId, soldeeLe: null } });
  rafraichir();
  redirect(`${retour}?nc=${n >= l.seuilNc ? "rouge" : "1"}#chargement`);
}

export async function validerControle(f: FormData) {
  const u = await modifierDroit("allotissement");
  const id = Number(txt(f, "etablissementId"));
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(txt(f, "date")) ? txt(f, "date") : aujourdhuiISO();
  const retour = `/allotissement/controle?date=${dateISO}`;
  const visibles = await idsClientsVisibles(u);
  if (visibles && !visibles.has(id)) err(retour, "Client introuvable.");
  const conforme = txt(f, "resultat") === "conforme";
  const commentaire = txt(f, "commentaire") || null;
  if (!conforme && !commentaire) err(retour, "Indiquez ce qui n'est pas conforme.");
  await db.$transaction([
    db.allotControle.create({ data: { etablissementId: id, date: versDate(dateISO), conforme, commentaire, controlePar: txt(f, "controlePar") || u.nom } }),
    // Un contrôle conforme solde les NC au chargement : le client repasse au vert
    ...(conforme ? [db.allotNonConformite.updateMany({ where: { etablissementId: id, soldeeLe: null }, data: { soldeeLe: new Date() } })] : []),
  ]);
  rafraichir();
  redirect(`${retour}&ok=1#client-${id}`);
}
