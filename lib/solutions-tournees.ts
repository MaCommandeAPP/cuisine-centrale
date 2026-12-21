// Solutions proposées quand une tournée du plan ne tient pas : durée maximale dépassée, heure limite
// d'un client dépassée ou camion trop chargé. On essaie, dans l'ordre :
//   1. revoir l'ordre de passage de la tournée ;
//   2. déplacer un arrêt vers une autre tournée (meilleure position, ordre revu des deux côtés) ;
//   3. déplacer plusieurs arrêts (jusqu'à 3, un par un, le meilleur à chaque fois) ;
//   4. avancer l'heure de départ (heures limites) ;
//   5. à défaut, créer une tournée supplémentaire avec l'assistant.
// Le calcul est déterministe : la solution n° k recalculée au moment d'appliquer est la même que celle affichée.
import { db } from "./db";
import { matriceTrajets, type Matrice, type Point } from "./geo";
import { evaluer, optimiserOrdre, type ClientTournee, type Evaluation } from "./optimisation";
import { planLivraisons, heureAjoutee, dureeLisible, depotCuisine, type FiltreCuisine } from "./livraisons";

type Plan = Awaited<ReturnType<typeof planLivraisons>>;
export type Solution = {
  titre: string;
  detail: string;
  resout: boolean;
  surcout: number; // minutes de route en plus au total (négatif = gain)
  ordres: { tourneeJourId: number; etablissementIds: number[] }[];
  departs: { tourneeJourId: number; heure: string }[];
  vehicules?: { tourneeJourId: number; vehiculeId: number }[];
  tourneeJourIds?: number[]; // tournées concernées
};

const minutesDe = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

export async function solutionsTournees(date: Date, plan?: Plan, filtre: FiltreCuisine = {}) {
  plan ??= await planLivraisons(date, null, filtre);
  // Départ des tournées : la cuisine centrale du périmètre (sans cuisine précisée : celle des tournées du plan)
  const { prm } = await depotCuisine("cuisineId" in filtre ? filtre.cuisineId : plan.tournees[0]?.tournee.cuisineId);
  // Tournées en difficulté que l'assistant ne peut pas réorganiser, avec la raison
  const bloquees: string[] = [];
  for (const t of plan.tournees) {
    const enDiff = t.depasse || t.arrets.some((a) => a.enRetard) || (t.capacitePortions !== null && t.portions > t.capacitePortions);
    if (!enDiff) continue;
    if (t.statut !== "PREVUE") bloquees.push(`« ${t.tournee.nom} » est déjà partie : seuls les arrêts restants peuvent être déplacés à la main.`);
    else if (t.arrets.some((a) => a.etablissement.latitude === null || a.etablissement.longitude === null))
      bloquees.push(`« ${t.tournee.nom} » a des établissements sans position GPS (${t.arrets.filter((a) => a.etablissement.latitude === null || a.etablissement.longitude === null).map((a) => a.etablissement.nom).join(", ")}) : lancez « Géolocaliser les adresses » dans l'assistant de tournées ou saisissez la position sur la fiche.`);
  }
  if (prm?.latitude == null || prm?.longitude == null) return { problemes: [] as string[], solutions: [] as Solution[], sansGps: true, libres: [] as string[], bloquees: [...bloquees, "La position de la cuisine est inconnue : renseignez son adresse dans Paramètres."] };
  const cuisine: Point = { lat: prm.latitude, lon: prm.longitude };
  const dureeMax = plan.dureeMax;
  // Tournées modifiables : pas encore parties, avec des arrêts tous géolocalisés
  const modifiables = plan.tournees.filter((t) => t.statut === "PREVUE" && t.arrets.every((a) => a.etablissement.latitude !== null && a.etablissement.longitude !== null && !a.livreLe));
  const arrets = modifiables.flatMap((t) => t.arrets);
  if (!arrets.length) return { problemes: [] as string[], solutions: [] as Solution[], sansGps: false, bloquees, libres: [] as string[] };
  const points = [cuisine, ...arrets.map((a) => ({ lat: a.etablissement.latitude!, lon: a.etablissement.longitude! }))];
  const matrices = new Map<boolean, Matrice>();
  const matrice = async (sansPeage: boolean) => {
    if (!matrices.has(sansPeage)) matrices.set(sansPeage, await matriceTrajets(points, prm.routage, prm.vitesseMoyenne, sansPeage));
    return matrices.get(sansPeage)!;
  };
  const indexEtab = new Map(arrets.map((a, i) => [a.etablissementId, i + 1]));
  const nomEtab = new Map(arrets.map((a) => [a.etablissementId, a.etablissement.nom]));

  type T = (typeof modifiables)[number];
  // Évaluateur d'une tournée (ses horaires dépendent de son heure de départ, sa capacité de son véhicule)
  const evaluateur = async (t: T, depart = t.heureDepart) => {
    const m = await matrice(t.tournee.sansPeage);
    const d0 = minutesDe(depart);
    const rel = (h: string | null) => (h ? minutesDe(h) - d0 : null);
    const clients: ClientTournee[] = arrets.map((a) => {
      const e = a.etablissement;
      return { id: e.id, arret: e.dureeArret, limite: rel(e.livrerAvant), ouverture: rel(e.livrerApres), demande: a.portions.total, pause: e.fermeDebut && e.fermeFin ? [rel(e.fermeDebut)!, rel(e.fermeFin)!] : null };
    });
    const ev = (seq: number[]) => evaluer(seq, clients, m.minutes, m.km, dureeMax, t.capacitePortions);
    const opt = (seq: number[]) => (seq.length ? optimiserOrdre(seq, clients, m.minutes, m.km, dureeMax, t.capacitePortions) : { clients: [], eval: ev([]) });
    return { ev, opt };
  };
  const seqDe = (t: T) => t.arrets.map((a) => indexEtab.get(a.etablissementId)!);
  const idsDe = (seq: number[]) => seq.map((i) => arrets[i - 1].etablissementId);
  const ok = (e: Evaluation) => e.faisable;
  const depassement = (e: Evaluation, t: T) => Math.max(0, e.duree - dureeMax) + e.retard * 2 + (t.capacitePortions ? Math.max(0, e.charge - t.capacitePortions) / 20 : 0);
  const raisons = (e: Evaluation, t: T) => [
    e.duree > dureeMax && `${dureeLisible(e.duree)} pour ${dureeLisible(dureeMax)} maximum`,
    e.retard > 0 && "heure limite d'un client dépassée",
    t.capacitePortions && e.charge > t.capacitePortions && `${e.charge} portions pour ${t.capacitePortions} de capacité`,
  ].filter(Boolean).join(", ");

  const evals = new Map<number, Awaited<ReturnType<typeof evaluateur>>>();
  for (const t of modifiables) evals.set(t.id, await evaluateur(t));
  // Le plan fait foi pour repérer les tournées en difficulté (mêmes signaux que « À vérifier »)
  const signalee = (t: T) => t.depasse || t.arrets.some((a) => a.enRetard) || (t.capacitePortions !== null && t.portions > t.capacitePortions);
  const enDifficulte = modifiables.filter((t) => t.arrets.length && (signalee(t) || !ok(evals.get(t.id)!.ev(seqDe(t)))));
  const problemes = enDifficulte.map((t) => `« ${t.tournee.nom} » : ${raisons(evals.get(t.id)!.ev(seqDe(t)), t) || "à vérifier"}`);
  const solutions: Solution[] = [];

  for (const t of enDifficulte) {
    const E = evals.get(t.id)!;
    const seq = seqDe(t);
    const avant = E.ev(seq);
    // 1. Ordre de passage
    const r = E.opt(seq);
    if (ok(r.eval) && r.clients.join() !== seq.join())
      solutions.push({ titre: `Revoir l'ordre de passage de « ${t.tournee.nom} »`, detail: `${dureeLisible(avant.duree)} → ${dureeLisible(r.eval.duree)}, retour vers ${heureAjoutee(t.heureDepart, r.eval.duree)}. Aucun arrêt ne change de tournée.`, resout: true, surcout: r.eval.duree - avant.duree, ordres: [{ tourneeJourId: t.id, etablissementIds: idsDe(r.clients) }], departs: [] });

    // 2. Déplacer un arrêt vers une autre tournée
    type Coup = { c: number; vers: T; seqT: number[]; seqU: number[]; eT: Evaluation; eU: Evaluation; surcout: number; resout: boolean; reste: number };
    const coups = async (seqT0: number[], autres: Map<number, number[]>) => {
      const res: Coup[] = [];
      const base = E.ev(seqT0);
      for (const c of seqT0) {
        const sT = E.opt(seqT0.filter((x) => x !== c));
        for (const u of modifiables) {
          if (u.id === t.id) continue;
          const U = evals.get(u.id)!;
          const seqU0 = autres.get(u.id)!;
          // meilleure position d'insertion, puis ordre revu
          let best: number[] | null = null, bestCout = Infinity;
          for (let p = 0; p <= seqU0.length; p++) { const s = seqU0.slice(); s.splice(p, 0, c); const e = U.ev(s); const k = e.duree + e.retard * 100; if (k < bestCout) { bestCout = k; best = s; } }
          const sU = U.opt(best!);
          if (!ok(sU.eval)) continue; // la tournée qui reçoit doit rester dans les clous
          const surcout = sT.eval.duree + sU.eval.duree - base.duree - U.ev(seqU0).duree;
          res.push({ c, vers: u, seqT: sT.clients, seqU: sU.clients, eT: sT.eval, eU: sU.eval, surcout, resout: ok(sT.eval), reste: depassement(sT.eval, t) });
        }
      }
      return res.sort((a, b) => Number(b.resout) - Number(a.resout) || (a.resout ? a.surcout - b.surcout : a.reste - b.reste || a.surcout - b.surcout));
    };
    const autres0 = new Map(modifiables.map((u) => [u.id, seqDe(u)]));
    const simples = await coups(seq, autres0);
    for (const k of simples.filter((x) => x.resout).slice(0, 3)) {
      solutions.push({
        titre: `Déplacer ${nomEtab.get(arrets[k.c - 1].etablissementId)} de « ${t.tournee.nom} » vers « ${k.vers.tournee.nom} »`,
        detail: `« ${t.tournee.nom} » : ${dureeLisible(avant.duree)} → ${dureeLisible(k.eT.duree)} ; « ${k.vers.tournee.nom} » : ${dureeLisible(evals.get(k.vers.id)!.ev(autres0.get(k.vers.id)!).duree)} → ${dureeLisible(k.eU.duree)}. ${k.surcout > 0 ? `${k.surcout} min de route en plus au total.` : k.surcout < 0 ? `${-k.surcout} min de route en moins au total.` : ""}`,
        resout: true, surcout: k.surcout,
        ordres: [{ tourneeJourId: t.id, etablissementIds: idsDe(k.seqT) }, { tourneeJourId: k.vers.id, etablissementIds: idsDe(k.seqU) }], departs: [],
      });
    }
    // 3. Plusieurs déplacements (si un seul ne suffit pas)
    if (!simples.some((x) => x.resout) && simples.length) {
      let seqT = seq; const autres = new Map(autres0); const faits: Coup[] = [];
      for (let n = 0; n < 3; n++) {
        const k = (await coups(seqT, autres))[0];
        if (!k || (faits.length && k.reste >= depassement(E.ev(seqT), t))) break;
        faits.push(k); seqT = k.seqT; autres.set(k.vers.id, k.seqU); autres.set(t.id, seqT);
        if (k.resout) break;
      }
      const fin = E.ev(seqT);
      if (faits.length) {
        const touchees = [...new Set(faits.map((f) => f.vers.id))];
        solutions.push({
          titre: `${ok(fin) ? "Déplacer" : "Amélioration partielle : déplacer"} ${faits.map((f) => `${nomEtab.get(arrets[f.c - 1].etablissementId)} vers « ${f.vers.tournee.nom} »`).join(", ")}`,
          detail: `« ${t.tournee.nom} » : ${dureeLisible(avant.duree)} → ${dureeLisible(fin.duree)}${ok(fin) ? "" : ` (encore : ${raisons(fin, t)})`}.`,
          resout: ok(fin), surcout: faits.reduce((s, f) => s + f.surcout, 0),
          ordres: [{ tourneeJourId: t.id, etablissementIds: idsDe(seqT) }, ...touchees.map((id) => ({ tourneeJourId: id, etablissementIds: idsDe(autres.get(id)!) }))], departs: [],
        });
      }
    }
    // 4. Avancer le départ (heures limites dépassées alors que la durée tient)
    if (avant.retard > 0 && avant.duree <= dureeMax && (!t.capacitePortions || avant.charge <= t.capacitePortions)) {
      for (let avance = 15; avance <= 180; avance += 15) {
        const dep = heureAjoutee(t.heureDepart, -avance);
        const E2 = await evaluateur(t, dep);
        const e = E2.opt(seq).eval;
        if (ok(e)) {
          solutions.push({ titre: `Avancer le départ de « ${t.tournee.nom} » à ${dep}`, detail: `Départ ${avance} min plus tôt : toutes les heures limites sont tenues, retour vers ${heureAjoutee(dep, e.duree)}.`, resout: true, surcout: 0, ordres: [{ tourneeJourId: t.id, etablissementIds: idsDe(E2.opt(seq).clients) }], departs: [{ tourneeJourId: t.id, heure: dep }] });
          break;
        }
      }
    }
  }
  // Camion trop petit : un véhicule libre ce jour-là et assez grand
  const ppc = prm.portionsParConteneur ?? 50;
  const occupes = new Set(plan.tournees.filter((x) => x.arrets.length && x.vehiculeId).map((x) => x.vehiculeId!));
  const flotte = await db.vehicule.findMany({ where: { actif: true, capacite: { not: null }, ...filtre }, orderBy: { capacite: "asc" } });
  for (const t of enDifficulte) {
    const e = evals.get(t.id)!.ev(seqDe(t));
    if (!t.capacitePortions || e.charge <= t.capacitePortions) continue;
    const v = flotte.find((x) => !occupes.has(x.id) && x.id !== t.vehiculeId && x.capacite! * ppc >= e.charge);
    if (v) solutions.push({
      titre: `Prendre le véhicule ${v.nom} (${v.immatriculation}) pour « ${t.tournee.nom} »`,
      detail: `Capacité d'environ ${(v.capacite! * ppc).toLocaleString("fr-FR")} portions pour ${e.charge.toLocaleString("fr-FR")} à transporter${e.duree > dureeMax || e.retard ? " (la durée reste à régler)" : ""}. Aucun arrêt ne change de tournée.`,
      resout: e.duree <= dureeMax && e.retard === 0, surcout: 0, ordres: [], departs: [], vehicules: [{ tourneeJourId: t.id, vehiculeId: v.id }], tourneeJourIds: [t.id],
    });
    else if (!solutions.some((x) => x.resout && x.ordres.some((o) => o.tourneeJourId === t.id)))
      solutions.push({ titre: `Aucun camion libre assez grand pour « ${t.tournee.nom} »`, detail: `${e.charge.toLocaleString("fr-FR")} portions pour ${t.capacitePortions.toLocaleString("fr-FR")} de capacité : déplacez des arrêts vers une autre tournée, ou ajoutez un camion dans Administration > Véhicules puis créez une tournée de plus avec l'assistant.`, resout: false, surcout: 0, ordres: [], departs: [], tourneeJourIds: [t.id] });
  }
  // Les solutions qui règlent le problème d'abord, puis celles qui coûtent le moins de route
  for (const x of solutions) if (!x.tourneeJourIds?.length) x.tourneeJourIds = [...new Set([...x.ordres.map((o) => o.tourneeJourId), ...x.departs.map((d) => d.tourneeJourId)])];
  solutions.sort((a, b) => Number(b.resout) - Number(a.resout) || a.surcout - b.surcout);
  const libres = flotte.filter((v) => !occupes.has(v.id)).map((v) => `${v.nom} (${(v.capacite! * ppc).toLocaleString("fr-FR")} portions)`);
  return { problemes, solutions: solutions.slice(0, 6), sansGps: false, bloquees, libres };
}

// Application d'une solution : nouvel ordre et nouvelle répartition des arrêts, heure de départ
export async function appliquerSolutionTournees(date: Date, s: Solution) {
  await db.$transaction(async (tx) => {
    for (const o of s.ordres) {
      const tj = await tx.tourneeJour.findUnique({ where: { id: o.tourneeJourId } });
      if (!tj || tj.statut !== "PREVUE" || tj.date.getTime() !== date.getTime()) throw new Error("Tournée déjà partie ou modifiée.");
      for (const [i, etablissementId] of o.etablissementIds.entries())
        await tx.arretLivraison.updateMany({ where: { etablissementId, livreLe: null, tourneeJour: { date, statut: "PREVUE" } }, data: { tourneeJourId: tj.id, ordre: (i + 1) * 10 } });
    }
    for (const d of s.departs) await tx.tourneeJour.update({ where: { id: d.tourneeJourId }, data: { heureDepart: d.heure } });
    for (const v of s.vehicules ?? []) await tx.tourneeJour.update({ where: { id: v.tourneeJourId }, data: { vehiculeId: v.vehiculeId } });
  });
}
