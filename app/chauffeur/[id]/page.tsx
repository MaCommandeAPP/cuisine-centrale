import { perimetreLivraisons } from "@/lib/contexte";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole, peut } from "@/lib/auth";
import { db } from "@/lib/db";
import { horairesTournee, lignesBonLivraison, TEMPERATURE_MAX, dureeLisible, depotCuisine } from "@/lib/livraisons";
import { lienNavigation, lienWaze, lienItineraire } from "@/lib/geo";
import { demarrerTournee, signalerArrivee, validerLivraison, terminerTournee, signalerIncident, resoudreIncident } from "@/lib/actions-livraisons";
import { TYPES_INCIDENT, libelleIncident } from "@/lib/incidents";
import CarteRoutiere from "@/components/CarteRoutiere";
import FormIncident from "@/components/FormIncident";
import { fenetreLisible } from "@/lib/assistant-tournees";
import { formatDate, dateDansPhrase, FUSEAU } from "@/lib/dates";
import { signalerNcChargement } from "@/lib/actions-allotissement";
import { TYPES_NC } from "@/lib/allotissement";

export const dynamic = "force-dynamic";

const hm = (d: Date | null) => (d ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d) : "");

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ arret?: string; erreur?: string; livre?: string; terminee?: string; incident?: string; nc?: string }> }) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  if (u.role !== "CHAUFFEUR" && !peut(u, "livraisons")) redirect("/");
  const { id } = await params;
  const sp = await searchParams;
  const tj = await db.tourneeJour.findUnique({
    where: { id: Number(id) || 0 },
    include: { tournee: true, vehicule: true, chauffeur: true, arrets: { include: { etablissement: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] } },
  });
  if (!tj || (u.role === "CHAUFFEUR" && tj.chauffeur?.utilisateurId !== u.id)) redirect("/chauffeur");
  if (u.role !== "CHAUFFEUR") { const f = (await perimetreLivraisons(u)).filtre; if ("cuisineId" in f && tj.tournee.cuisineId !== f.cuisineId) redirect("/chauffeur"); }

  const enCours = tj.arrets.find((a) => !a.livreLe);
  const ouvert = sp.arret ? Number(sp.arret) : enCours?.id;
  const livres = tj.arrets.filter((a) => a.livreLe).length;
  const contenus = new Map<number, Awaited<ReturnType<typeof lignesBonLivraison>>>();
  for (const a of tj.arrets) if (a.id === ouvert) contenus.set(a.id, await lignesBonLivraison(tj.date, a.etablissementId));
  // Départ et retour : la cuisine centrale de la tournée (sa propre position, sinon celle des réglages communs)
  const [h, { point: cuisine }] = await Promise.all([horairesTournee(tj.heureDepart, tj.arrets.map((a) => a.etablissement), tj.tournee), depotCuisine(tj.tournee.cuisineId)]);
  const pos = (e: { latitude: number | null; longitude: number | null }) => (e.latitude !== null && e.longitude !== null ? { lat: e.latitude, lon: e.longitude } : null);
  const restants = tj.arrets.filter((a) => !a.livreLe).map((a) => pos(a.etablissement)).filter((p): p is { lat: number; lon: number } => !!p);
  const parcours = lienItineraire(cuisine, restants);
  // Lien avec l'allotissement : place de chaque client et non-conformités constatées au chargement
  const [placesAllot, ncTournee] = await Promise.all([
    db.allotEmplacement.findMany({ where: { etablissementId: { in: tj.arrets.map((a) => a.etablissementId) } }, include: { etagere: true } }),
    db.allotNonConformite.findMany({ where: { tourneeJourId: tj.id }, include: { etablissement: true }, orderBy: { creeLe: "desc" } }),
  ]);
  const placeAllot = new Map(placesAllot.map((p) => [p.etablissementId, p]));
  const incident = await db.incidentTournee.findFirst({ where: { tourneeJourId: tj.id, resoluLe: null }, orderBy: { creeLe: "desc" } });
  const etapesCarte = tj.arrets.filter((a) => pos(a.etablissement)).map((a) => ({ ...pos(a.etablissement)!, nom: a.etablissement.nom, livre: !!a.livreLe, info: a.livreLe ? `Livré à ${hm(a.livreLe)}` : `Prévu vers ${h.heures[tj.arrets.indexOf(a)]}` }));

  return (
    <>
      <Link href={`/chauffeur?date=${tj.date.toISOString().slice(0, 10)}`} className="ch-retour">← Mes tournées</Link>
      <div className="ch-tete-tournee" style={{ "--couleur": tj.tournee.couleur } as React.CSSProperties}>
        <h1 className="ch-titre">{tj.tournee.nom}</h1>
        <div className="ch-muted">{formatDate(tj.date)} · départ {tj.heureDepart} · {tj.vehicule ? `${tj.vehicule.nom} (${tj.vehicule.immatriculation})` : "véhicule non affecté"}</div>
        <div className="ch-barre"><span style={{ width: `${tj.arrets.length ? (livres / tj.arrets.length) * 100 : 0}%` }} /></div>
        <div className="ch-muted">{livres} / {tj.arrets.length} livré(s){tj.tempDepart !== null && ` · caisson au départ ${tj.tempDepart.toLocaleString("fr-FR")} °C`}</div>
        <div className="ch-muted">Retour prévu vers {h.retour} · {dureeLisible(h.duree)}{h.km !== null && ` · ${Math.round(h.km)} km`}</div>
        {parcours && tj.statut !== "TERMINEE" && <a className="ch-bouton second" href={parcours} target="_blank" rel="noopener noreferrer">Itinéraire complet dans Google Maps{restants.length > 9 ? " (9 premiers arrêts)" : ""}</a>}
        {tj.tournee.sansPeage && tj.statut !== "TERMINEE" && <p className="ch-consignes"><strong>Itinéraire sans péage :</strong> dans Google Maps ou Waze, activez « Éviter les péages » (Options d&apos;itinéraire).</p>}
      </div>

      {sp.erreur && <div className="ch-message erreur">{sp.erreur}</div>}
      {sp.livre && <div className="ch-message ok">Livraison enregistrée.</div>}
      {sp.terminee && <div className="ch-message ok">Tournée terminée. Merci !</div>}
      {sp.incident && <div className="ch-message ok">La cuisine est prévenue.</div>}
      {sp.nc && <div className={`ch-message ${sp.nc === "rouge" ? "erreur" : "ok"}`}>{sp.nc === "rouge" ? "Non-conformité enregistrée. Ce client passe en rouge : il sera contrôlé en fin d'allotissement." : "Non-conformité enregistrée, l'allotissement est prévenu."}</div>}

      {incident && (
        <div className="ch-carte ch-incident-en-cours">
          <h2>⚠ {libelleIncident(incident.type)}</h2>
          <p>Retard estimé : <strong>{incident.retardEstime} min</strong>. Arrivée à {incident.prochainNom} vers <strong>{incident.heureEstimee}</strong> (prévu {incident.heurePrevue}).</p>
          {incident.clientsEnRetard.length > 0 && <p className="ch-muted">Risque de retard : {incident.clientsEnRetard.join(" ; ")}. La cuisine prévient les clients.</p>}
          {TYPES_INCIDENT[incident.type]?.conseil && <p className="ch-consignes">{TYPES_INCIDENT[incident.type].conseil}</p>}
          <form action={resoudreIncident}><input type="hidden" name="incidentId" value={incident.id} /><input type="hidden" name="retour" value={`/chauffeur/${tj.id}`} /><button className="ch-bouton second">Problème réglé, je reprends la route</button></form>
        </div>
      )}

      {cuisine && etapesCarte.length > 0 && tj.statut !== "TERMINEE" && (
        <details className="ch-carte ch-bloc-carte" open={tj.statut === "EN_COURS"}>
          <summary><strong>Carte de ma tournée</strong> <span className="ch-muted">· ma position, stations, bornes</span></summary>
          <CarteRoutiere cuisine={cuisine} hauteur={340} suivi={tj.statut === "EN_COURS" ? tj.id : null} bornesParDefaut={tj.vehicule?.energie === "ELECTRIQUE"}
            tournees={[{ nom: tj.tournee.nom, couleur: tj.tournee.couleur, sansPeage: tj.tournee.sansPeage, energie: tj.vehicule?.energie, etapes: etapesCarte }]} />
        </details>
      )}

      {tj.statut === "EN_COURS" && (
        <details className="ch-carte ch-signaler">
          <summary>⚠ Signaler un problème sur la route</summary>
          <FormIncident tourneeJourId={tj.id} action={signalerIncident} types={Object.entries(TYPES_INCIDENT).map(([v, t]) => ({ v, libelle: t.libelle }))} />
        </details>
      )}

      {tj.statut !== "TERMINEE" && (
        <details className="ch-carte ch-signaler" id="chargement" open={!!sp.nc}>
          <summary>Contrôle au chargement : signaler une non-conformité</summary>
          <form action={signalerNcChargement} className="ch-livraison">
            <input type="hidden" name="tourneeJourId" value={tj.id} />
            <label>Client<select name="etablissementId" required defaultValue="">
              <option value="" disabled>Choisir…</option>
              {tj.arrets.map((a) => { const p = placeAllot.get(a.etablissementId); return <option key={a.id} value={a.etablissementId}>{p ? `n° ${p.numero} · ` : ""}{a.etablissement.nom}</option>; })}
            </select></label>
            <label>Problème<select name="type" required defaultValue="MANQUANT">{Object.entries(TYPES_NC).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Précision (facultatif)<input name="commentaire" placeholder="ex. 2 caisses au lieu de 3" autoComplete="off" /></label>
            <button className="ch-bouton second">Signaler</button>
          </form>
          {ncTournee.length > 0 && <ul className="ch-muted">{ncTournee.map((n) => <li key={n.id}>{n.etablissement.nom} : {TYPES_NC[n.type] ?? n.type}{n.commentaire ? ` (${n.commentaire})` : ""}{n.soldeeLe ? " · soldée" : ""}</li>)}</ul>}
        </details>
      )}

      {tj.statut === "PREVUE" && (
        <form action={demarrerTournee} className="ch-carte ch-action">
          <input type="hidden" name="id" value={tj.id} />
          <h2>Démarrer la tournée</h2>
          <label>Température du caisson au départ (°C)<input name="tempDepart" inputMode="decimal" required placeholder="ex. 2,5" /></label>
          <button className="ch-bouton">Je pars</button>
        </form>
      )}

      <ol className="ch-arrets">
        {tj.arrets.map((a, i) => {
          const livre = !!a.livreLe;
          const alerte = a.temperature !== null && a.temperature > TEMPERATURE_MAX;
          const estOuvert = a.id === ouvert && tj.statut !== "PREVUE";
          return (
            <li key={a.id} id={`arret-${a.id}`} className={`ch-carte ch-arret${livre ? " livre" : ""}${estOuvert ? " ouvert" : ""}`}>
              <div className="ch-ligne">
                <span className="ch-rang">{livre ? "✓" : i + 1}</span>
                <div className="ch-arret-nom"><strong>{a.etablissement.nom}</strong>{placeAllot.get(a.etablissementId) && <span className="ch-muted">Allot n° {placeAllot.get(a.etablissementId)!.numero} · étagère E{placeAllot.get(a.etablissementId)!.etagere.numero}, niveau {placeAllot.get(a.etablissementId)!.niveau}</span>}<span className="ch-muted">{livre ? `Livré à ${hm(a.livreLe)}` : `Prévu vers ${h.heures[i]}${fenetreLisible(a.etablissement) ? ` · réception ${fenetreLisible(a.etablissement)}` : ""}`}</span></div>
                {!estOuvert && tj.statut !== "PREVUE" && <Link href={`?arret=${a.id}#arret-${a.id}`} className="ch-lien">{livre ? "Corriger" : "Ouvrir"}</Link>}
              </div>
              {livre && !estOuvert && <div className={`ch-releve${alerte ? " alerte" : ""}`}>{a.temperature?.toLocaleString("fr-FR")} °C · reçu par {a.receptionnaire}{a.reserves && <> · réserve : {a.reserves}</>}</div>}
              {(estOuvert || tj.statut === "PREVUE") && (
                <div className="ch-details">
                  {(a.etablissement.adresse || pos(a.etablissement)) && (
                    <div className="ch-navigation">
                      <a className="ch-bouton second" href={lienNavigation(pos(a.etablissement), a.etablissement.adresse)} target="_blank" rel="noopener noreferrer">Google Maps</a>
                      <a className="ch-bouton second" href={lienWaze(pos(a.etablissement), a.etablissement.adresse)} target="_blank" rel="noopener noreferrer">Waze</a>
                    </div>
                  )}
                  {a.etablissement.adresse && <p className="ch-muted">{a.etablissement.adresse}</p>}
                  {a.etablissement.consignesLivraison && <p className="ch-consignes"><strong>Consignes :</strong> {a.etablissement.consignesLivraison}</p>}
                  {a.etablissement.contact && <p className="ch-muted">Contact : {a.etablissement.contact}</p>}
                </div>
              )}
              {estOuvert && (
                <>
                  <details className="ch-contenu-bon">
                    <summary>Contenu à livrer</summary>
                    {(contenus.get(a.id) ?? []).map((c) => (
                      <div key={`${c.date.toISOString()}-${c.repas}`}><strong>{c.repas === "MIDI" ? "Déjeuner" : "Dîner"} du {dateDansPhrase(c.date)}</strong>
                        <ul>{c.lignes.map((l, k) => <li key={k}>{l.quantite} × {l.plat} <span className="ch-muted">({l.convive}{l.texture !== "Normale" ? `, ${l.texture}` : ""})</span></li>)}</ul>
                      </div>
                    ))}
                  </details>
                  {!a.arriveeLe && !livre && (
                    <form action={signalerArrivee}><input type="hidden" name="arretId" value={a.id} /><button className="ch-bouton second">Je suis arrivé</button></form>
                  )}
                  <form action={validerLivraison} className="ch-livraison">
                    <input type="hidden" name="arretId" value={a.id} />
                    <label>Température des produits (°C, max {TEMPERATURE_MAX} °C)<input name="temperature" inputMode="decimal" required defaultValue={a.temperature?.toString().replace(".", ",") ?? ""} placeholder="ex. 2,8" /></label>
                    <label>Réceptionné par<input name="receptionnaire" required defaultValue={a.receptionnaire ?? ""} placeholder="Nom de la personne" autoComplete="off" /></label>
                    <label>Réserves (facultatif)<textarea name="reserves" rows={2} defaultValue={a.reserves ?? ""} placeholder="Manquant, casse, température…" /></label>
                    <button className="ch-bouton">{livre ? "Enregistrer la correction" : "Valider la livraison"}</button>
                  </form>
                </>
              )}
            </li>
          );
        })}
      </ol>

      {tj.statut === "EN_COURS" && !enCours && (
        <form action={terminerTournee} className="ch-carte ch-action">
          <input type="hidden" name="id" value={tj.id} />
          <h2>Tous les établissements sont livrés</h2>
          <button className="ch-bouton">Terminer la tournée</button>
        </form>
      )}
      {tj.statut === "TERMINEE" && <div className="ch-carte ch-vide">Tournée terminée à {hm(tj.retourLe)}.</div>}
    </>
  );
}
