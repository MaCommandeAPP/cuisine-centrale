import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { heurePrevue, lignesBonLivraison, TEMPERATURE_MAX } from "@/lib/livraisons";
import { demarrerTournee, signalerArrivee, validerLivraison, terminerTournee } from "@/lib/actions-livraisons";
import { formatDate, FUSEAU } from "@/lib/dates";

export const dynamic = "force-dynamic";

const hm = (d: Date | null) => (d ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d) : "");
const itineraire = (adresse: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresse)}`;

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ arret?: string; erreur?: string; livre?: string; terminee?: string }> }) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE");
  const { id } = await params;
  const sp = await searchParams;
  const tj = await db.tourneeJour.findUnique({
    where: { id: Number(id) || 0 },
    include: { tournee: true, vehicule: true, chauffeur: true, arrets: { include: { etablissement: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] } },
  });
  if (!tj || (u.role === "CHAUFFEUR" && tj.chauffeur?.utilisateurId !== u.id)) redirect("/chauffeur");

  const enCours = tj.arrets.find((a) => !a.livreLe);
  const ouvert = sp.arret ? Number(sp.arret) : enCours?.id;
  const livres = tj.arrets.filter((a) => a.livreLe).length;
  const contenus = new Map<number, Awaited<ReturnType<typeof lignesBonLivraison>>>();
  for (const a of tj.arrets) if (a.id === ouvert) contenus.set(a.id, await lignesBonLivraison(tj.date, a.etablissementId));

  return (
    <>
      <Link href={`/chauffeur?date=${tj.date.toISOString().slice(0, 10)}`} className="ch-retour">← Mes tournées</Link>
      <div className="ch-tete-tournee" style={{ "--couleur": tj.tournee.couleur } as React.CSSProperties}>
        <h1 className="ch-titre">{tj.tournee.nom}</h1>
        <div className="ch-muted">{formatDate(tj.date)} · départ {tj.heureDepart} · {tj.vehicule ? `${tj.vehicule.nom} (${tj.vehicule.immatriculation})` : "véhicule non affecté"}</div>
        <div className="ch-barre"><span style={{ width: `${tj.arrets.length ? (livres / tj.arrets.length) * 100 : 0}%` }} /></div>
        <div className="ch-muted">{livres} / {tj.arrets.length} livré(s){tj.tempDepart !== null && ` · caisson au départ ${tj.tempDepart.toLocaleString("fr-FR")} °C`}</div>
      </div>

      {sp.erreur && <div className="ch-message erreur">{sp.erreur}</div>}
      {sp.livre && <div className="ch-message ok">Livraison enregistrée.</div>}
      {sp.terminee && <div className="ch-message ok">Tournée terminée. Merci !</div>}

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
                <div className="ch-arret-nom"><strong>{a.etablissement.nom}</strong><span className="ch-muted">{livre ? `Livré à ${hm(a.livreLe)}` : `Prévu vers ${heurePrevue(tj.heureDepart, i, tj.tournee.dureeTrajet, tj.tournee.dureeArret)}`}</span></div>
                {!estOuvert && tj.statut !== "PREVUE" && <Link href={`?arret=${a.id}#arret-${a.id}`} className="ch-lien">{livre ? "Corriger" : "Ouvrir"}</Link>}
              </div>
              {livre && !estOuvert && <div className={`ch-releve${alerte ? " alerte" : ""}`}>{a.temperature?.toLocaleString("fr-FR")} °C · reçu par {a.receptionnaire}{a.reserves && <> · réserve : {a.reserves}</>}</div>}
              {(estOuvert || tj.statut === "PREVUE") && (
                <div className="ch-details">
                  {a.etablissement.adresse && <a className="ch-bouton second" href={itineraire(a.etablissement.adresse)} target="_blank" rel="noopener noreferrer">Itinéraire · {a.etablissement.adresse}</a>}
                  {a.etablissement.consignesLivraison && <p className="ch-consignes"><strong>Consignes :</strong> {a.etablissement.consignesLivraison}</p>}
                  {a.etablissement.contact && <p className="ch-muted">Contact : {a.etablissement.contact}</p>}
                </div>
              )}
              {estOuvert && (
                <>
                  <details className="ch-contenu-bon">
                    <summary>Contenu à livrer</summary>
                    {(contenus.get(a.id) ?? []).map((c) => (
                      <div key={c.repas}><strong>{c.repas === "MIDI" ? "Déjeuner" : "Dîner"}</strong>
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
