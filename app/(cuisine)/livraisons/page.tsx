import Link from "next/link";
import { exigerRole } from "@/lib/auth";
import { verrouillerCommandesEchues } from "@/lib/production";
import { planLivraisons, dureeLisible } from "@/lib/livraisons";
import { aujourdhuiISO, versDate, versISO, ajouterJours, formatDate, dateDansPhrase, FUSEAU } from "@/lib/dates";
import PlanLivraison, { type ColonneTournee, type CarteArret } from "@/components/PlanLivraison";
import Actualisation from "@/components/Actualisation";
import CarteRoutiere from "@/components/CarteRoutiere";
import AlertesIncidents from "@/components/AlertesIncidents";
import { db } from "@/lib/db";
import { solutionsTournees } from "@/lib/solutions-tournees";
import { appliquerSolution } from "@/lib/actions-livraisons";
import { lireParametres } from "@/lib/parametres";
import { fenetreLisible } from "@/lib/assistant-tournees";

export const dynamic = "force-dynamic";

const hm = (d: Date | null) => (d ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d) : null);

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; optimise?: string; solution?: string; erreur?: string }> }) {
  const u = await exigerRole("ADMIN", "CUISINE");
  await verrouillerCommandesEchues();
  const { date: q, optimise, solution, erreur } = await searchParams;
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(q ?? "") ? q! : aujourdhuiISO();
  const date = versDate(dateISO);
  const [plan, prm] = await Promise.all([planLivraisons(date), lireParametres()]);
  const cuisine = prm.latitude !== null && prm.longitude !== null ? { lat: prm.latitude, lon: prm.longitude } : null;
  const surCarte = plan.tournees.filter((t) => t.arrets.length).map((t) => ({
    nom: t.tournee.nom, couleur: t.tournee.couleur, sansPeage: t.tournee.sansPeage, energie: t.vehicule?.energie ?? null,
    etapes: t.arrets.filter((a) => a.etablissement.latitude !== null && a.etablissement.longitude !== null)
      .map((a) => ({ lat: a.etablissement.latitude!, lon: a.etablissement.longitude!, nom: a.etablissement.nom, livre: !!a.livreLe, info: `Prévu vers ${a.heurePrevue} · ${a.portions.total} portions${a.livreLe ? " · livré" : ""}` })),
  })).filter((t) => t.etapes.length);
  // Solutions : calculées dès qu'une tournée est signalée ; une erreur de calcul ne doit pas masquer le bloc
  const enDifficulte = plan.tournees.some((t) => t.arrets.length && (t.depasse || t.arrets.some((a) => a.enRetard) || (t.capacitePortions !== null && t.portions > t.capacitePortions)));
  let conseils: Awaited<ReturnType<typeof solutionsTournees>> | null = null;
  if (enDifficulte) {
    try { conseils = await solutionsTournees(date, plan); }
    catch (e) { console.error("Solutions de tournées :", e); conseils = { problemes: [], solutions: [], sansGps: false, bloquees: ["Le calcul automatique des solutions a échoué : utilisez l'assistant de tournées."] }; }
    if (!conseils.problemes.length && !conseils.bloquees.length) conseils.bloquees.push("Aucune solution automatique trouvée pour ces tournées : utilisez l'assistant de tournées ou déplacez des arrêts à la main.");
  }
  const avecIncident = new Set((await db.incidentTournee.findMany({ where: { resoluLe: null, tourneeJour: { date } }, select: { tourneeJourId: true } })).map((i) => i.tourneeJourId));
  const camions = plan.tournees.filter((t) => t.statut === "EN_COURS" && t.positionLat !== null && t.positionLon !== null && t.positionLe)
    .map((t) => ({ nom: t.tournee.nom, couleur: t.tournee.couleur, lat: t.positionLat!, lon: t.positionLon!, depuis: hm(t.positionLe)!, alerte: avecIncident.has(t.id) }));

  const colonnes: ColonneTournee[] = plan.tournees.map((t) => ({
    id: t.id, nom: t.tournee.nom, couleur: t.tournee.couleur, statut: t.statut, heureDepart: t.heureDepart, retourPrevu: t.retourPrevu, duree: dureeLisible(t.dureePrevue), chargement: t.capacitePortions ? Math.round((t.portions / t.capacitePortions) * 100) : null, depasse: t.depasse, km: t.kmPrevus !== null ? Math.round(t.kmPrevus) : null,
    chauffeurId: t.chauffeurId, vehiculeId: t.vehiculeId, livres: t.livres, portions: t.portions,
    arrets: t.arrets.map((a) => ({
      etablissementId: a.etablissementId, nom: a.etablissement.nom, type: a.etablissement.type, adresse: a.etablissement.adresse,
      heurePrevue: a.heurePrevue, ...a.portions, fenetre: fenetreLisible(a.etablissement), attente: a.attente, enRetard: a.enRetard, livreA: hm(a.livreLe), arriveA: hm(a.arriveeLe), temperature: a.temperature, alerte: a.alerteTemperature, reserves: a.reserves,
    })),
  }));
  const libres: CarteArret[] = plan.aAffecter.map((x) => ({ etablissementId: x.etablissement.id, nom: x.etablissement.nom, type: x.etablissement.type, adresse: x.etablissement.adresse, ...x.portions, fenetre: fenetreLisible(x.etablissement) }));
  const nbArrets = colonnes.reduce((s, c) => s + c.arrets.length, 0);
  const nbLivres = colonnes.reduce((s, c) => s + c.livres, 0);
  const reserves = plan.tournees.reduce((s, t) => s + t.reserves, 0);
  const enRoute = colonnes.filter((c) => c.statut === "EN_COURS").length;

  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Plan de livraison</h2>
          <p className="sous">Livraison la veille de la consommation{plan.consommation.length ? ` : ce plan apporte les repas du ${plan.consommation.map((d) => dateDansPhrase(d)).join(", du ")}` : " : pas de livraison ce jour-là"}. Glissez les établissements d'une tournée à l'autre ou changez l'ordre de passage : les horaires se recalculent seuls.</p>
        </div>
        <Actualisation secondes={20} />
      </div>
      <div className="ligne">
        <Link className="bouton second" href={`/livraisons?date=${versISO(ajouterJours(date, -1))}`}>←</Link>
        <form className="ligne" style={{ margin: 0 }}><input type="date" name="date" defaultValue={dateISO} /><button className="second">Afficher</button></form>
        <Link className="bouton second" href={`/livraisons?date=${versISO(ajouterJours(date, 1))}`}>→</Link>
        <strong>{formatDate(date)}</strong>
        <span style={{ flex: 1 }} />
        {nbArrets > 0 && <Link className="bouton" href={`/livraisons/imprimer?date=${dateISO}`} target="_blank">Imprimer toutes les feuilles de route</Link>}
        <Link className="bouton" href={`/livraisons/assistant?date=${dateISO}`}>Assistant de tournées</Link>
        {u.role === "ADMIN" && <Link className="bouton second" href="/admin/tournees">Tournées types</Link>}
      </div>
      <div className="kpis">
        <div><strong>{nbArrets}</strong><span>arrêts prévus</span></div>
        <div><strong>{enRoute}</strong><span>tournée(s) en route</span></div>
        <div><strong>{nbLivres} / {nbArrets}</strong><span>établissements livrés</span></div>
        <div className={reserves ? "kpi-alerte" : ""}><strong>{reserves}</strong><span>réserve(s) ou alerte(s) température</span></div>
        <div className={libres.length ? "kpi-alerte" : ""}><strong>{libres.length}</strong><span>à affecter</span></div>
      </div>
      <AlertesIncidents date={date} retour={`/livraisons?date=${dateISO}`} />
      {optimise && <div className="ok">Tournées optimisées appliquées. Vous pouvez encore déplacer les arrêts à la main.</div>}
      {erreur && <div className="erreur">{erreur}</div>}
      {solution && <div className="ok">Solution appliquée : les horaires sont recalculés. Vous pouvez encore tout ajuster à la main.</div>}
      {plan.conflits.length > 0 && nbArrets > 0 && <div className="alerte"><strong>À vérifier :</strong>{conseils && (conseils.problemes.length > 0 || conseils.bloquees.length > 0) && <> <a href="#solutions" className="lien-solutions">Voir les solutions proposées ↓</a></>}<ul>{plan.conflits.map((c) => <li key={c}>{c}</li>)}</ul></div>}
      {conseils && (conseils.problemes.length > 0 || conseils.bloquees.length > 0) && (
        <section className="carte solutions" id="solutions">
          <h3>Comment rentrer dans les temps</h3>
          <p className="muted">L&apos;assistant a testé les réorganisations possibles (ordre de passage, déplacement d&apos;arrêts vers une autre tournée, heure de départ) en respectant la durée maximale, les horaires de réception et la capacité des camions. Les solutions qui règlent tout sont en premier.</p>
          {conseils.bloquees.length > 0 && <ul className="texte-alerte">{conseils.bloquees.map((b) => <li key={b}>{b}</li>)}</ul>}
          {conseils.problemes.length === 0 ? null : conseils.solutions.length ? (
            <ol>
              {conseils.solutions.map((s, i) => (
                <li key={s.titre} className={s.resout ? "" : "partielle"}>
                  <div>
                    <strong>{s.titre}</strong>
                    {s.resout ? <span className="badge vert">règle le problème</span> : <span className="badge orange">amélioration partielle</span>}
                    <div className="muted">{s.detail}</div>
                  </div>
                  <form action={appliquerSolution}>
                    <input type="hidden" name="date" value={dateISO} /><input type="hidden" name="index" value={i} /><input type="hidden" name="titre" value={s.titre} />
                    <button className={i === 0 ? "" : "second"}>Appliquer</button>
                  </form>
                </li>
              ))}
            </ol>
          ) : <p>Aucun déplacement d&apos;arrêt ne suffit avec les tournées actuelles.</p>}
          {conseils.problemes.length > 0 && !conseils.solutions.some((s) => s.resout) && <p><strong>Il faut une tournée de plus :</strong> lancez l&apos;<Link href={`/livraisons/assistant?date=${dateISO}`}>assistant de tournées</Link> sur toutes les tournées, il créera la tournée manquante (prévoyez un véhicule et un chauffeur).</p>}
          {conseils.problemes.length > 0 && <p className="muted">Vous pouvez aussi laisser l&apos;<Link href={`/livraisons/assistant?date=${dateISO}`}>assistant de tournées</Link> réorganiser toutes les tournées d&apos;un coup.</p>}
        </section>
      )}
      {cuisine && surCarte.length > 0 && (
        <details className="carte bloc-carte" open>
          <summary><strong>Carte des tournées</strong> <span className="muted">· itinéraires, stations-service et bornes de recharge</span></summary>
          <CarteRoutiere cuisine={cuisine} tournees={surCarte} camions={camions} hauteur={420} stationsParDefaut bornesParDefaut={surCarte.some((t) => t.energie === "ELECTRIQUE")} />
        </details>
      )}
      {!colonnes.length ? (
        <div className="carte">Aucune tournée type n'est créée. {u.role === "ADMIN" ? <Link href="/admin/tournees">Créer les tournées</Link> : "Demandez à l'administrateur de les créer."}</div>
      ) : (
        <PlanLivraison dateISO={dateISO} tournees={colonnes} aAffecter={libres}
          chauffeurs={plan.chauffeurs.map((c) => ({ id: c.id, nom: c.nom }))} vehicules={plan.vehicules.map((v) => ({ id: v.id, nom: v.nom, immatriculation: v.immatriculation }))} />
      )}
    </>
  );
}
