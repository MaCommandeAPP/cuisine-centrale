"use server";
import { opStock, espaceCuisine } from "./stock";
import { cuisineCourante } from "./contexte";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { exigerDroit, siteCommandes } from "./auth";
import { aujourdhuiISO, versDate, formatDate } from "./dates";
import { envoyerEmail, smtpConfigure, urlBase } from "./acces";
import { baseDe } from "./previsionnel-calcul";
import { nouveauNumero, premiereLivraison, propositionsCommande, totalLignes, euros, contexteCommandes } from "./commandes-fournisseurs";
import { ouvrirNonConformite } from "./haccp";

const B = "/commandes-fournisseurs";
const txt = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const opt = (f: FormData, k: string) => txt(f, k) || null;
const nb = (f: FormData, k: string) => { const v = Number(txt(f, k).replace(",", ".")); return Number.isFinite(v) ? v : 0; };
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const err = (chemin: string, m: string): never => redirect(`${chemin}${chemin.includes("?") ? "&" : "?"}erreur=${encodeURIComponent(m)}`);

// Contexte : qui commande (cuisine centrale ou site du code de gestion) et au nom de qui
async function contexte() {
  const u = await exigerDroit("fournisseurs");
  const siteId = await siteCommandes(u);
  const site = siteId ? await db.siteGestion.findUnique({ where: { id: siteId } }) : null;
  // Bons de la cuisine centrale : rattachés à la cuisine de travail (son code de gestion)
  const cuisineId = siteId === null ? await cuisineCourante(u) : null;
  return { u, siteId, cuisineId, site, auteur: u.role === "GESTION" ? site?.responsable ?? site?.nom ?? u.nom : u.nom };
}

/** Bon de commande accessible dans le contexte (un site ne voit que les siens ; l'administration voit tout). */
async function commandeDuContexte(id: number) {
  const ctx = await contexte();
  const c = await db.commandeFournisseur.findUnique({ where: { id }, include: { fournisseur: true, lignes: { include: { produit: true } }, site: true } });
  if (!c || (ctx.u.role !== "ADMIN" && c.siteId !== ctx.siteId)) redirect(B);
  // Bon d'une autre cuisine centrale
  if (!c!.siteId && ctx.cuisineId && c!.cuisineId !== ctx.cuisineId) redirect(B);
  return { ...ctx, c: c! };
}

export async function creerCommande(f: FormData) {
  const { siteId, cuisineId, auteur } = await contexte();
  const fournisseur = await db.fournisseur.findUnique({ where: { id: Number(txt(f, "fournisseurId")) || 0 } });
  if (!fournisseur) err(`${B}/commandes`, "Choisissez un fournisseur.");
  const c = await db.commandeFournisseur.create({
    data: { numero: await nouveauNumero(), fournisseurId: fournisseur!.id, siteId, cuisineId, dateLivraison: premiereLivraison(fournisseur!), modeEnvoi: fournisseur!.modeEnvoi, fraisPort: 0, creePar: auteur },
  });
  redirect(`${B}/commandes/${c.id}`);
}

// Transforme les propositions (plan de production + stock minimum) en bons de commande brouillons, un par fournisseur
export async function creerDepuisPropositions(f: FormData) {
  const { u, auteur, cuisineId } = await contexte();
  if (await siteCommandes(u)) err(B, "Les propositions sont calculées pour la cuisine centrale.");
  const debut = txt(f, "debut") || aujourdhuiISO();
  const jours = Math.min(14, Math.max(1, Number(txt(f, "jours")) || 7));
  const base = baseDe(txt(f, "base"));
  const choisis = f.getAll("fournisseurs").map(Number);
  const props = await propositionsCommande(debut, jours, cuisineId, base);
  let n = 0;
  for (const p of props) {
    if (!p.fournisseur || !choisis.includes(p.fournisseur.id) || !p.livraison) continue;
    await db.commandeFournisseur.create({
      data: {
        numero: await nouveauNumero(), fournisseurId: p.fournisseur.id, siteId: null, cuisineId, origine: "BESOINS", dateLivraison: p.livraison,
        modeEnvoi: p.fournisseur.modeEnvoi, fraisPort: p.total < p.fournisseur.franco ? p.fournisseur.fraisPort : 0, creePar: auteur,
        note: `Besoins du ${formatDate(versDate(debut)).toLowerCase()} sur ${jours} jour(s)${base === "previ" ? ", d'après le prévisionnel" : ""}`,
        lignes: { create: p.lignes.map((l) => ({ produitId: l.produit.id, quantite: l.nbCond, prixCond: l.produit.prixCond, besoin: l.aCommander })) },
      },
    });
    n++;
  }
  revalidatePath(B);
  redirect(`${B}/commandes?crees=${n}`);
}

export async function ajouterLigne(f: FormData) {
  const { c } = await commandeDuContexte(Number(txt(f, "commandeId")));
  const retour = `${B}/commandes/${c.id}`;
  if (c.statut !== "BROUILLON") err(retour, "Seul un brouillon peut être modifié.");
  const pr = await db.produit.findUnique({ where: { id: Number(txt(f, "produitId")) || 0 } });
  const q = nb(f, "quantite");
  if (!pr || q <= 0) err(retour, "Choisissez un produit et une quantité.");
  const existe = c.lignes.find((l) => l.produitId === pr!.id);
  if (existe) await db.ligneCommandeFournisseur.update({ where: { id: existe.id }, data: { quantite: existe.quantite + q } });
  else await db.ligneCommandeFournisseur.create({ data: { commandeId: c.id, produitId: pr!.id, quantite: q, prixCond: pr!.prixCond } });
  redirect(retour);
}

export async function enregistrerBrouillon(f: FormData) {
  const { c } = await commandeDuContexte(Number(txt(f, "id")));
  const retour = `${B}/commandes/${c.id}`;
  if (c.statut !== "BROUILLON") err(retour, "Seul un brouillon peut être modifié.");
  for (const l of c.lignes) {
    if (!f.has(`q_${l.id}`)) continue;
    const q = nb(f, `q_${l.id}`);
    if (q <= 0) await db.ligneCommandeFournisseur.delete({ where: { id: l.id } });
    else await db.ligneCommandeFournisseur.update({ where: { id: l.id }, data: { quantite: q } });
  }
  const date = txt(f, "dateLivraison");
  await db.commandeFournisseur.update({
    where: { id: c.id },
    data: { note: opt(f, "note"), modeEnvoi: txt(f, "modeEnvoi") || c.modeEnvoi, fraisPort: nb(f, "fraisPort"), ...(date ? { dateLivraison: versDate(date) } : {}) },
  });
  redirect(`${retour}?ok=1`);
}

// Envoi au fournisseur : e-mail avec le bon de commande, fichier EDI, ou envoi manuel (portail, téléphone)
export async function envoyerCommande(f: FormData) {
  const { c, auteur, site } = await commandeDuContexte(Number(txt(f, "id")));
  const retour = `${B}/commandes/${c.id}`;
  if (c.statut !== "BROUILLON") err(retour, "Ce bon de commande est déjà envoyé.");
  if (!c.lignes.length) err(retour, "Ajoutez au moins un produit.");
  const { prm } = await contexteCommandes();
  const acheteur = site?.nom ?? prm?.nomCuisine ?? "Cuisine centrale";
  let info = "";
  if (c.modeEnvoi === "EMAIL") {
    const a = c.fournisseur.emailCommande ?? c.fournisseur.email;
    if (!a) err(retour, "Ce fournisseur n'a pas d'adresse e-mail de commande (fiche fournisseur).");
    const total = totalLignes(c.lignes) + c.fraisPort;
    const lignesTxt = c.lignes.map((l) => `- ${l.quantite} × ${l.produit.conditionnement ?? l.produit.nom} · ${l.produit.nom}${l.produit.reference ? ` (réf. ${l.produit.reference})` : ""} · ${euros(l.prixCond)}`).join("\n");
    const lien = `${await urlBase()}${B}/commandes/${c.id}/imprimer`;
    await envoyerEmail(a!, `Bon de commande ${c.numero} · ${acheteur}`,
      `Bonjour,\n\nVeuillez trouver notre commande ${c.numero}${c.fournisseur.codeClient ? ` (client n° ${c.fournisseur.codeClient})` : ""}, livraison souhaitée le ${formatDate(c.dateLivraison).toLowerCase()}.\n\n${lignesTxt}\n\nTotal HT : ${euros(total)}${c.note ? `\n\nRemarque : ${c.note}` : ""}\n\nMerci de nous confirmer la commande.\n\n${acheteur}${prm?.adresse ? `\n${prm.adresse}` : ""}`,
      `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;padding:24px;color:#1c2430">
        <p style="font-size:13px;color:#24508f;font-weight:bold;text-transform:uppercase">${esc(acheteur)}</p>
        <h1 style="font-size:20px">Bon de commande ${esc(c.numero)}</h1>
        <p>Livraison souhaitée le <strong>${esc(formatDate(c.dateLivraison).toLowerCase())}</strong>${c.fournisseur.codeClient ? ` · client n° ${esc(c.fournisseur.codeClient)}` : ""}</p>
        <table style="border-collapse:collapse;width:100%;font-size:14px">${c.lignes.map((l) => `<tr><td style="border-bottom:1px solid #ddd;padding:6px">${esc(l.produit.nom)}${l.produit.reference ? ` <small>réf. ${esc(l.produit.reference)}</small>` : ""}</td><td style="border-bottom:1px solid #ddd;padding:6px">${l.quantite} × ${esc(l.produit.conditionnement ?? "")}</td><td style="border-bottom:1px solid #ddd;padding:6px;text-align:right">${euros(l.quantite * l.prixCond)}</td></tr>`).join("")}</table>
        <p style="text-align:right"><strong>Total HT : ${euros(total)}</strong></p>${c.note ? `<p>Remarque : ${esc(c.note)}</p>` : ""}
        <p>Merci de nous confirmer la commande. <a href="${lien}">Version imprimable</a></p></div>`);
    info = (await smtpConfigure()) ? `envoye=email` : `envoye=sans-smtp`;
  } else if (c.modeEnvoi === "EDI") {
    info = "envoye=edi";
  } else info = "envoye=manuel";
  await db.commandeFournisseur.update({ where: { id: c.id }, data: { statut: "ENVOYEE", envoyeLe: new Date(), envoyePar: auteur } });
  revalidatePath(B);
  redirect(`${retour}?${info}`);
}

export async function confirmerCommande(f: FormData) {
  const { c } = await commandeDuContexte(Number(txt(f, "id")));
  if (c.statut !== "ENVOYEE") redirect(`${B}/commandes/${c.id}`);
  const date = txt(f, "dateLivraison");
  await db.commandeFournisseur.update({ where: { id: c.id }, data: { statut: "CONFIRMEE", confirmeLe: new Date(), referenceFournisseur: opt(f, "referenceFournisseur"), ...(date ? { dateLivraison: versDate(date) } : {}) } });
  redirect(`${B}/commandes/${c.id}`);
}

export async function annulerCommande(f: FormData) {
  const { c } = await commandeDuContexte(Number(txt(f, "id")));
  if (!["BROUILLON", "ENVOYEE", "CONFIRMEE"].includes(c.statut)) redirect(`${B}/commandes/${c.id}`);
  await db.commandeFournisseur.update({ where: { id: c.id }, data: { statut: "ANNULEE" } });
  redirect(`${B}/commandes/${c.id}`);
}

export async function dupliquerCommande(f: FormData) {
  const { c, auteur, siteId } = await commandeDuContexte(Number(txt(f, "id")));
  const n = await db.commandeFournisseur.create({
    data: {
      numero: await nouveauNumero(), fournisseurId: c.fournisseurId, siteId: c.siteId ?? siteId, cuisineId: c.cuisineId, dateLivraison: premiereLivraison(c.fournisseur), modeEnvoi: c.modeEnvoi, creePar: auteur,
      note: `Reprise de ${c.numero}`, lignes: { create: c.lignes.map((l) => ({ produitId: l.produitId, quantite: l.quantite, prixCond: l.produit.prixCond })) },
    },
  });
  redirect(`${B}/commandes/${n.id}`);
}

const EGALIM = (labels: string[]) => {
  const t = labels.join(" ").toLowerCase();
  return t.includes("bio") ? "BIO" : /label rouge|aop|igp|aoc|stg/.test(t) ? "SIQO" : /hve|msc|peche durable|pêche durable|commerce équitable/.test(t) ? "DURABLE" : "NON";
};

/**
 * Réception : quantités et prix reçus, lots, DLC et températures.
 * Met à jour le stock et les prix du catalogue (référentiels), crée la réception et les lots HACCP (traçabilité)
 * et, pour un code de gestion avec le module Achats, la facture d'achat de denrées.
 */
export async function receptionnerCommande(f: FormData) {
  const { c, auteur } = await commandeDuContexte(Number(txt(f, "id")));
  const retour = `${B}/commandes/${c.id}`;
  if (!["ENVOYEE", "CONFIRMEE", "PARTIELLE"].includes(c.statut)) err(retour, "Ce bon de commande ne peut pas être réceptionné.");
  const majPrix = f.get("majPrix") === "on";
  // Bon d'un site : ce site ; bon de la cuisine centrale : son code de gestion (achats, HACCP et stock de cette cuisine)
  const site = c.siteId ? await db.siteGestion.findUnique({ where: { id: c.siteId } }) : c.cuisineId ? await db.siteGestion.findUnique({ where: { id: c.cuisineId } }) : null;
  const espaceStock = c.siteId ? String(c.siteId) : espaceCuisine(c.cuisineId);
  const espace = !c.siteId ? espaceStock : site?.modules.includes("haccp") ? espaceStock : null;
  const lignes = c.lignes.map((l, i) => {
    const qte = Math.max(0, nb(f, `recu_${l.id}`));
    const t = txt(f, `t_${l.id}`);
    return {
      l, i, qte, prix: f.has(`prix_${l.id}`) ? nb(f, `prix_${l.id}`) : l.prixCond,
      lot: opt(f, `lot_${l.id}`), dlc: opt(f, `dlc_${l.id}`), temperature: t ? Number(t.replace(",", ".")) : null,
      conforme: f.get(`ko_${l.id}`) !== "on", motif: opt(f, `motif_${l.id}`),
    };
  });
  const dejaRecu = (l: (typeof c.lignes)[number]) => l.quantiteRecue ?? 0;
  if (!lignes.some((x) => x.qte > 0)) err(retour, "Indiquez au moins une quantité reçue.");

  // 1. Lignes de la commande et statut
  for (const x of lignes) {
    await db.ligneCommandeFournisseur.update({
      where: { id: x.l.id },
      data: { quantiteRecue: dejaRecu(x.l) + x.qte, prixRecu: x.prix, numeroLot: x.lot ?? x.l.numeroLot, dlc: x.dlc ? versDate(x.dlc) : x.l.dlc, temperature: x.temperature ?? x.l.temperature, conforme: x.conforme, motif: x.motif },
    });
  }
  const complet = lignes.every((x) => dejaRecu(x.l) + x.qte >= x.l.quantite);
  await db.commandeFournisseur.update({
    where: { id: c.id },
    data: { statut: complet ? "RECUE" : "PARTIELLE", recueLe: new Date(), bonLivraison: opt(f, "bonLivraison") ?? c.bonLivraison, numeroFacture: opt(f, "numeroFacture") ?? c.numeroFacture },
  });

  // 2. Référentiels : stock de la cuisine centrale et prix du catalogue (mercuriale)
  for (const x of lignes.filter((y) => y.qte > 0)) {
    // Stock de l'espace qui reçoit (cuisine centrale ou site) ; les refus n'entrent pas en stock
    if (x.conforme) await opStock(espaceStock, x.l.produitId, x.qte * x.l.produit.qteParCond);
    // Le prix du catalogue (et le coût des recettes) est celui de la cuisine centrale : la réception d'un site ne le modifie pas
    if (!c.siteId && majPrix && x.prix > 0 && Math.abs(x.prix - x.l.produit.prixCond) > 0.004) {
      await db.produit.update({ where: { id: x.l.produitId }, data: { prixCond: x.prix } });
      await db.prixProduit.create({ data: { produitId: x.l.produitId, prixCond: x.prix, source: "RECEPTION" } });
    }
  }

  // 3. HACCP : réception et lots (traçabilité des produits utilisés en production)
  if (espace) {
    const recus = lignes.filter((y) => y.qte > 0);
    const ko = recus.filter((y) => !y.conforme);
    const r = await db.haccpReception.create({
      data: {
        espace, fournisseurId: c.fournisseurId, fournisseur: c.fournisseur.nom, bonLivraison: opt(f, "bonLivraison") ?? c.numero,
        tCamion: f.get("tCamion") ? nb(f, "tCamion") : null, points: { [`Contrôle de la commande ${c.numero}`]: ko.length === 0 },
        conforme: ko.length === 0, commentaire: `Réception du bon de commande ${c.numero}`, auteur,
        lots: {
          create: recus.map((y) => ({
            espace, produitId: y.l.produitId, produitNom: y.l.produit.nom, numeroLot: y.lot ?? `${c.numero}-${y.i + 1}`,
            dlc: y.dlc ? versDate(y.dlc) : null, quantite: y.qte * y.l.produit.qteParCond, unite: y.l.produit.uniteBase,
            restant: y.conforme ? y.qte * y.l.produit.qteParCond : 0, temperature: y.temperature, conforme: y.conforme, motif: y.motif, origine: y.l.produit.origine,
          })),
        },
      },
    });
    for (const y of ko) await ouvrirNonConformite(espace, "RECEPTION", `${y.l.produit.nom} (${c.fournisseur.nom}, ${c.numero}) : ${y.motif ?? "non conforme à la réception"}`, null, auteur, `reception:${r.id}`);
  }

  // 4. Gestion du site : facture d'achat de denrées (module Achats), par famille de produits
  if (site?.modules.includes("achats")) {
    const categories = await db.categorieGestion.findMany({ where: { type: "DENREES", actif: true }, orderBy: { ordre: "asc" } });
    const groupes = new Map<string, { montant: number; tva: number; egalim: string }>();
    for (const y of lignes.filter((z) => z.qte > 0)) {
      const fam = y.l.produit.famille?.toLowerCase() ?? "";
      const cat = categories.find((k) => fam && (k.libelle.toLowerCase().includes(fam) || fam.includes(k.libelle.toLowerCase().split(" ")[0])))?.libelle ?? categories[0]?.libelle ?? "Denrées";
      const egalim = EGALIM(y.l.produit.labels);
      const cle = `${cat}|${y.l.produit.tauxTva}|${egalim}`;
      const g = groupes.get(cle) ?? { montant: 0, tva: y.l.produit.tauxTva, egalim };
      g.montant += y.qte * y.prix;
      groupes.set(cle, g);
    }
    for (const [cle, g] of groupes) {
      await db.depense.create({
        data: {
          siteId: site.id, nature: "DENREES", date: versDate(aujourdhuiISO()), fournisseur: c.fournisseur.nom, categorie: cle.split("|")[0],
          libelle: `Commande ${c.numero}`, montantHT: Math.round(g.montant * 100) / 100, tauxTva: g.tva, egalim: g.egalim, numeroFacture: opt(f, "numeroFacture") ?? c.numero,
        },
      });
    }
  }
  revalidatePath(B);
  redirect(`${retour}?recu=1`);
}


// Catalogue de commande : les quantités saisies (en conditionnements) sont ajoutées aux brouillons, un par fournisseur
export async function commanderDepuisCatalogue(f: FormData) {
  const { siteId, cuisineId, auteur } = await contexte();
  const quantites = [...f.entries()].filter(([k]) => k.startsWith("q_")).map(([k, v]) => ({ id: Number(k.slice(2)), q: Number(String(v).replace(",", ".")) })).filter((x) => x.id && x.q > 0);
  if (!quantites.length) err(`${B}/catalogue`, "Saisissez au moins une quantité.");
  const produits = await db.produit.findMany({ where: { id: { in: quantites.map((x) => x.id) } }, include: { fournisseur: true } });
  const parFournisseur = new Map<number, { q: number; p: (typeof produits)[number] }[]>();
  for (const { id, q } of quantites) {
    const p = produits.find((x) => x.id === id);
    if (!p?.fournisseurId) continue;
    parFournisseur.set(p.fournisseurId, [...(parFournisseur.get(p.fournisseurId) ?? []), { q, p }]);
  }
  if (!parFournisseur.size) err(`${B}/catalogue`, "Ces produits n'ont pas de fournisseur (fiche produit).");
  const ids: number[] = [];
  for (const [fournisseurId, lignes] of parFournisseur) {
    const fournisseur = lignes[0].p.fournisseur!;
    // Un brouillon déjà ouvert chez ce fournisseur est complété plutôt que d'en créer un second
    let c = await db.commandeFournisseur.findFirst({ where: { fournisseurId, siteId, ...(siteId ? {} : { cuisineId }), statut: "BROUILLON" }, orderBy: { id: "desc" }, include: { lignes: true } });
    if (!c) c = await db.commandeFournisseur.create({
      data: { numero: await nouveauNumero(), fournisseurId, siteId, cuisineId, origine: "CATALOGUE", dateLivraison: premiereLivraison(fournisseur), modeEnvoi: fournisseur.modeEnvoi, fraisPort: 0, creePar: auteur },
      include: { lignes: true },
    });
    for (const { q, p } of lignes) {
      const existe = c.lignes.find((l) => l.produitId === p.id);
      if (existe) await db.ligneCommandeFournisseur.update({ where: { id: existe.id }, data: { quantite: existe.quantite + q } });
      else await db.ligneCommandeFournisseur.create({ data: { commandeId: c.id, produitId: p.id, quantite: q, prixCond: p.prixCond } });
    }
    // Frais de port si le franco n'est pas atteint
    const total = (await db.ligneCommandeFournisseur.findMany({ where: { commandeId: c.id } })).reduce((t, l) => t + l.quantite * l.prixCond, 0);
    await db.commandeFournisseur.update({ where: { id: c.id }, data: { fraisPort: fournisseur.franco && total < fournisseur.franco ? fournisseur.fraisPort : 0 } });
    ids.push(c.id);
  }
  revalidatePath(B);
  redirect(ids.length === 1 ? `${B}/commandes/${ids[0]}?ok=1` : `${B}/commandes?crees=${ids.length}`);
}
