"use server";

// Compte du mois : factures hors denrées (pièce jointe, plusieurs rubriques), provisions et chiffres N-1.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "./db";
import { versDate } from "./dates";
import { envoiBloquant, modifierGestion, libelleMois, moisSuivant, moisValide, decadeDuJour } from "./gestion";
import { exigerCompte, exigerSaisie, moduleDuGroupe, pageDuGroupe, rubriquesFrais } from "./compte";
import { lireReference, provisionActive, provisionCouvre, POSTES_REFERENCE, RUBRIQUE_INTERIM, typePiece } from "./compte-calcul";
import { moisVerrouille } from "./cloture";
import { lireTableau } from "./import-mercuriale";
import { lireFactureElectronique, lireFactureXml } from "./facture-electronique";
import { lireAvecIA, preremplir } from "./lecture-facture";
import type { ResultatLecture } from "./lecture-calcul";
import { ErreurIA, iaConfiguree } from "./ia-recettes";

const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const ent = (f: FormData, k: string) => { const n = parseInt(txt(f, k), 10); return Number.isFinite(n) ? n : null; };
const nombre = (v: string) => { const s = v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", "."); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
const arrondi = (n: number) => Math.round(n * 100) / 100;
const dateOk = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const moisOk = (v: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);

const TAILLE_MAX = 4 * 1024 * 1024;

export type ResultatFacture = { erreur?: string };

async function lirePiece(f: FormData): Promise<{ piece: { nom: string; type: string; contenu: Uint8Array<ArrayBuffer> } | null; erreur?: string }> {
  const fichier = f.get("piece");
  if (!(fichier instanceof File) || !fichier.size) return { piece: null };
  if (fichier.size > TAILLE_MAX) return { piece: null, erreur: "Le fichier dépasse 4 Mo." };
  const contenu = new Uint8Array(await fichier.arrayBuffer());
  const type = typePiece(contenu) ?? (lireFactureXml(contenu) ? "application/xml" : null);
  if (!type) return { piece: null, erreur: "Le fichier doit être un PDF, une photo (JPEG, PNG) ou une facture électronique (XML)." };
  return { piece: { nom: fichier.name.slice(0, 200), type, contenu } };
}

/**
 * Lit la facture choisie pour préremplir le formulaire ; rien n'est enregistré.
 * Une facture électronique est lue sur place. L'IA n'est appelée que sur demande (« ia » = 1).
 */
export async function lireFacture(f: FormData): Promise<ResultatLecture> {
  const { site, ouvert } = await exigerSaisie(ent(f, "siteId") ?? 0);
  const { piece, erreur } = await lirePiece(f);
  if (!piece) return { erreur: erreur ?? "Choisissez une facture." };
  const rubriques = (await rubriquesFrais()).rubriques.filter((r) => ouvert(moduleDuGroupe(r.groupe))).map((r) => r.libelle);
  const electronique = lireFactureElectronique(piece.contenu);
  if (electronique) return { facture: await preremplir(site, electronique, "ELECTRONIQUE", rubriques, ouvert("personnel")) };
  if (txt(f, "ia") !== "1") return { iaPossible: (await iaConfiguree()) !== null };
  try {
    const { facture, repartition } = await lireAvecIA(piece, rubriques);
    return { facture: await preremplir(site, facture, "IA", rubriques, ouvert("personnel"), repartition) };
  } catch (e) {
    console.error("[IA factures]", e instanceof Error ? e.message : e);
    return { iaPossible: true, erreur: e instanceof ErreurIA ? e.message : "La lecture a échoué. Réessayez, ou remplissez les cases à la main." };
  }
}

/** Une facture : une dépense par rubrique, la même pièce jointe, et les provisions qu'elle remplace. */
export async function enregistrerFactureFrais(_: ResultatFacture, f: FormData): Promise<ResultatFacture> {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "frais", "personnel");
  const date = txt(f, "date"), echeance = txt(f, "echeance");
  if (!dateOk(date)) return { erreur: "Indiquez la date de la facture." };
  if (echeance && !dateOk(echeance)) return { erreur: "La date d'échéance n'est pas valable." };
  const mois = moisOk(txt(f, "mois")) ? txt(f, "mois") : date.slice(0, 7);
  if (await envoiBloquant(siteId, date)) {
    const d = decadeDuJour(Number(date.slice(8, 10)));
    return { erreur: `Les factures de la ${d}${d === 1 ? "re" : "e"} décade de ${libelleMois(date.slice(0, 7)).toLowerCase()} ont déjà été envoyées au siège : cette période est close.` };
  }

  const verrou = await moisVerrouille(siteId, mois);
  if (verrou) return { erreur: verrou };

  const { rubriques, groupeDe } = await rubriquesFrais();
  const [cats, hts, taux] = [f.getAll("categorie"), f.getAll("montantHT"), f.getAll("tauxTva")].map((l) => l.map((x) => String(x).trim()));
  const lignes = cats.map((categorie, i) => ({ categorie, montantHT: nombre(hts[i] ?? ""), tauxTva: nombre(taux[i] ?? "") ?? 0 })).filter((l) => l.montantHT !== 0 && (l.montantHT !== null || hts.length === 1));
  if (!lignes.length || lignes.some((l) => l.montantHT === null)) return { erreur: "Indiquez le montant HT de chaque rubrique." };
  if (lignes.some((l) => !rubriques.some((r) => r.libelle === l.categorie))) return { erreur: "Choisissez une rubrique pour chaque montant." };

  for (const g of new Set(lignes.map((l) => groupeDe(l.categorie)))) await modifierGestion(siteId, moduleDuGroupe(g));

  const { piece, erreur } = await lirePiece(f);
  if (erreur) return { erreur };

  const ids = f.getAll("provision").map(Number).filter(Number.isInteger);
  const provisions = await db.provision.findMany({ where: { id: { in: ids }, siteId }, include: { soldes: { select: { mois: true } } } });
  if (provisions.length !== new Set(ids).size || provisions.some((p) => !provisionActive(p, mois))) return { erreur: `Une provision choisie ne compte plus en ${libelleMois(mois).toLowerCase()}. Rechargez la page.` };

  // Missions d'intérim réglées par cette facture, avec les heures que l'agence a comptées
  const idsMissions = [...new Set(f.getAll("mission").map(Number))].filter(Number.isInteger);
  const missions = idsMissions.map((id) => ({ id, heures: nombre(txt(f, `heures_${id}`)) }));
  if (missions.length) {
    if (!lignes.some((l) => l.categorie === RUBRIQUE_INTERIM)) return { erreur: `Mettez un montant dans la rubrique « ${RUBRIQUE_INTERIM} » pour régler une mission.` };
    if (missions.some((m) => m.heures === null || m.heures <= 0)) return { erreur: "Indiquez les heures facturées de chaque mission cochée." };
    if (await db.missionInterim.count({ where: { id: { in: idsMissions }, siteId, mois, depenseId: null } }) !== idsMissions.length) return { erreur: "Une mission choisie a déjà sa facture ou n'est pas dans ce mois. Rechargez la page." };
  }

  await db.$transaction(async (tx) => {
    const pieceId = piece ? (await tx.pieceJointe.create({ data: { siteId, ...piece }, select: { id: true } })).id : null;
    const creees: { id: number; categorie: string }[] = [];
    for (const l of lignes) creees.push(await tx.depense.create({
      data: {
        siteId, nature: "FRAIS", date: versDate(date), fournisseur: opt(f, "fournisseur"), numeroFacture: opt(f, "numeroFacture"), libelle: opt(f, "libelle"),
        echeance: echeance ? versDate(echeance) : null, mois: mois === date.slice(0, 7) ? null : mois, pieceId,
        categorie: l.categorie, montantHT: arrondi(l.montantHT!), tauxTva: l.tauxTva,
      },
      select: { id: true, categorie: true },
    }));
    for (const p of provisions) await tx.soldeProvision.create({ data: { provisionId: p.id, mois, depenseId: (creees.find((d) => d.categorie === p.categorie) ?? creees[0]).id } });
    const interim = creees.find((d) => d.categorie === RUBRIQUE_INTERIM);
    for (const m of missions) await tx.missionInterim.update({ where: { id: m.id }, data: { depenseId: interim!.id, heuresFacturees: arrondi(m.heures!), ecartAccepte: false } });
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${pageDuGroupe(siteId, groupeDe(lignes[0].categorie), mois, missions.length ? "interim" : "factures")}&ok=facture`);
}

/** Création, ou modification à partir du mois affiché (les mois d'avant gardent leur montant). */
export async function enregistrerProvision(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "frais", "personnel");
  const mois = moisValide(txt(f, "mois")), id = ent(f, "id");
  const retour = `/gestion/${siteId}/compte/provision?mois=${mois}${id ? `&id=${id}` : ""}`;
  const { rubriques, groupeDe } = await rubriquesFrais();
  const montant = nombre(txt(f, "montantHT")), categorie = txt(f, "categorie");
  const ancienne = id ? await db.provision.findFirst({ where: { id, siteId } }) : null;
  for (const c of [categorie, ancienne?.categorie]) if (c) await modifierGestion(siteId, moduleDuGroupe(groupeDe(c)));
  if (id && (!ancienne || !provisionCouvre({ ...ancienne, soldes: [] }, mois))) err(`/gestion/${siteId}/compte?mois=${mois}`, "Provision introuvable pour ce mois.");
  if (!montant || montant < 0) err(retour, "Indiquez un montant HT supérieur à zéro.");
  if (!rubriques.some((r) => r.libelle === categorie) && categorie !== ancienne?.categorie) err(retour, "Choisissez une rubrique.");
  const repetee = txt(f, "repetition") === "MOIS", finSaisie = txt(f, "moisFin");
  if (repetee && finSaisie && (!moisOk(finSaisie) || finSaisie < mois)) err(retour, "Le dernier mois doit être égal ou postérieur au mois affiché.");
  const data = { categorie, fournisseur: opt(f, "fournisseur"), libelle: opt(f, "libelle"), montantHT: arrondi(montant!), moisFin: repetee ? finSaisie || null : mois };
  // Tous les mois touchés par l'ancienne ou la nouvelle durée doivent être ouverts
  const fins = [data.moisFin, ...(ancienne ? [ancienne.moisFin] : [])], verrou = await moisVerrouille(siteId, mois, fins.includes(null) ? null : (fins as string[]).sort().at(-1)!);
  if (verrou) err(retour, verrou);
  await db.$transaction(async (tx) => {
    if (!ancienne) await tx.provision.create({ data: { siteId, moisDebut: mois, ...data } });
    else if (ancienne.moisDebut === mois) await tx.provision.update({ where: { id: ancienne.id }, data });
    else {
      await tx.provision.update({ where: { id: ancienne.id }, data: { moisFin: moisSuivant(mois, -1) } });
      const suite = await tx.provision.create({ data: { siteId, moisDebut: mois, ...data } });
      await tx.soldeProvision.updateMany({ where: { provisionId: ancienne.id, mois: { gte: mois } }, data: { provisionId: suite.id } });
    }
  });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${pageDuGroupe(siteId, groupeDe(categorie), mois)}&ok=provision`);
}

async function provisionDuMois(f: FormData, suite = false) {
  const siteId = ent(f, "siteId") ?? 0;
  await modifierGestion(siteId, "frais", "personnel");
  const mois = moisValide(txt(f, "mois"));
  const p = await db.provision.findFirst({ where: { id: ent(f, "id") ?? 0, siteId }, include: { soldes: { select: { mois: true } } } });
  const page = `/gestion/${siteId}/compte?mois=${mois}`;
  if (!p || !provisionCouvre(p, mois)) err(page, "Provision introuvable pour ce mois.");
  const { groupeDe } = await rubriquesFrais();
  const groupe = groupeDe(p!.categorie);
  await modifierGestion(siteId, moduleDuGroupe(groupe));
  const retour = pageDuGroupe(siteId, groupe, mois), verrou = await moisVerrouille(siteId, mois, suite ? p!.moisFin : mois);
  if (verrou) err(retour, verrou);
  return { siteId, mois, p: p!, retour };
}

/** Solder sans facture : la charge n'aura pas lieu ce mois-ci. */
export async function solderProvision(f: FormData) {
  const { siteId, mois, p, retour } = await provisionDuMois(f);
  await db.soldeProvision.upsert({ where: { provisionId_mois: { provisionId: p.id, mois } }, update: {}, create: { provisionId: p.id, mois } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(retour);
}

export async function reprendreProvision(f: FormData) {
  const { siteId, mois, p, retour } = await provisionDuMois(f);
  await db.soldeProvision.deleteMany({ where: { provisionId: p.id, mois } });
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(retour);
}

/** Retire la provision à partir du mois affiché ; les mois d'avant ne changent pas. */
export async function arreterProvision(f: FormData) {
  const { siteId, mois, p, retour } = await provisionDuMois(f, true);
  if (p.moisDebut >= mois) await db.provision.delete({ where: { id: p.id } });
  else await db.$transaction([
    db.soldeProvision.deleteMany({ where: { provisionId: p.id, mois: { gte: mois } } }),
    db.provision.update({ where: { id: p.id }, data: { moisFin: moisSuivant(mois, -1) } }),
  ]);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(retour);
}

// ---------- Chiffres N-1 ----------
const anneeDe = (f: FormData) => { const a = ent(f, "annee"); return a && a >= 2000 && a <= 2100 ? a : null; };
const moisDe = (annee: number, m: number) => `${annee}-${String(m).padStart(2, "0")}`;
const ecrire = (siteId: number, mois: string, poste: string, montant: number) =>
  db.compteReference.upsert({ where: { siteId_mois_poste: { siteId, mois, poste } }, update: { montant }, create: { siteId, mois, poste, montant } });

export async function enregistrerReference(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0, annee = anneeDe(f);
  await exigerCompte(siteId, true);
  const page = `/gestion/${siteId}/compte/n-1`;
  if (!annee) err(page, "Année non valable.");
  const ops = [];
  for (const { code } of POSTES_REFERENCE) for (let m = 1; m <= 12; m++) {
    const v = txt(f, `${code}_${m}`), n = nombre(v), mois = moisDe(annee!, m);
    if (v && n === null) err(`${page}?annee=${annee}`, `« ${v} » n'est pas un nombre. Rien n'a été enregistré.`);
    ops.push(n === null ? db.compteReference.deleteMany({ where: { siteId, mois, poste: code } }) : ecrire(siteId, mois, code, arrondi(Math.abs(n))));
  }
  await db.$transaction(ops);
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${page}?annee=${annee}&ok=1`);
}

export async function importerReference(f: FormData) {
  const siteId = ent(f, "siteId") ?? 0, annee = anneeDe(f);
  await exigerCompte(siteId, true);
  const page = `/gestion/${siteId}/compte/n-1?annee=${annee ?? ""}`;
  const fichier = f.get("fichier");
  if (!annee || !(fichier instanceof File) || !fichier.size) err(page, "Choisissez un fichier Excel (.xlsx) ou CSV.");
  let tableau: string[][] = [];
  try { tableau = await lireTableau((fichier as File).name, await (fichier as File).arrayBuffer()); }
  catch { err(page, "Le fichier n'a pas pu être lu. Enregistrez-le au format .xlsx ou CSV."); }
  const { valeurs, erreurs } = lireReference(tableau);
  if (erreurs.length) err(page, `Rien n'a été importé. ${erreurs.slice(0, 3).join(" ")}`);
  if (!valeurs.length) err(page, "Aucun montant trouvé. Partez du modèle à télécharger.");
  await db.$transaction(valeurs.map((v) => ecrire(siteId, moisDe(annee!, v.mois), v.poste, arrondi(v.montant))));
  revalidatePath(`/gestion/${siteId}`, "layout");
  redirect(`${page}&ok=${valeurs.length}`);
}
