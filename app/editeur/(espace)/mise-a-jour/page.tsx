import { lancerMiseAJourEditeur, migrerSocietes } from "@/lib/actions-editeur";
import { versionActuelle, nouveautes, lireEtatMaj, lireJournal, superviseur } from "@/lib/mise-a-jour";
import { listerSocietes } from "@/lib/societes";
import SuiviMiseAJour from "@/components/SuiviMiseAJour";
import BoutonEnvoi from "@/components/BoutonEnvoi";

export const dynamic = "force-dynamic";

// Mise à jour de l'application pour toutes les sociétés : un seul code, puis les tables de chaque base
export default async function Page({ searchParams }: { searchParams: Promise<{ lancee?: string; deja?: string; fin?: string; bases?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const [version, etat, journal, societes] = await Promise.all([versionActuelle(), lireEtatMaj(), lireJournal(), listerSocietes(true)]);
  const enCours = etat?.etat === "en_cours" || (etat?.etat !== undefined && etat.redemarrage === "en_cours");
  const dispo = enCours ? null : await nouveautes();
  const date = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });

  return (
    <>
      <h2>Mise à jour pour toutes les sociétés</h2>
      <p className="sous">Installe la dernière version publiée sur GitHub, met à jour la base de chacune des {societes.length} société{societes.length > 1 ? "s" : ""}, puis redémarre l&apos;application. Toutes vos sociétés passent à la nouvelle version en même temps ; leurs données ne sont pas touchées.</p>

      {enCours && <SuiviMiseAJour initial={etat} base="/editeur/mise-a-jour" />}
      {!enCours && etat?.etat === "ok" && sp.fin && (
        etat.redemarrage === "manuel"
          ? <div className="alerte"><div><strong>Mise à jour installée.</strong> Il reste à redémarrer l&apos;application une fois (Ctrl + C puis <code>npm run demarrer</code>).</div></div>
          : <div className="ok">Mise à jour terminée pour toutes les sociétés.</div>
      )}
      {!enCours && etat?.etat === "erreur" && <div className="erreur">La dernière mise à jour a échoué : {etat.erreur}. Le détail est plus bas.</div>}
      {sp.deja && <div className="alerte">Une mise à jour est déjà en cours.</div>}
      {sp.bases && !sp.erreur && <div className="ok">Les bases des {sp.bases} sociétés sont à jour.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <div className="carte">
        <p><strong>Version installée : </strong>{version ? <>{version.hash} du {date(version.date)} <span className="muted">« {version.titre} »</span></> : <span className="muted">inconnue</span>}</p>
        {dispo && !dispo.ok && <p className="muted">Impossible de vérifier les nouveautés sur GitHub ({dispo.erreur}).</p>}
        {dispo?.ok && (dispo.liste.length === 0
          ? <p><span className="badge vert">À jour</span> Aucune nouveauté sur GitHub pour l&apos;instant.</p>
          : <>
              <p><span className="badge orange">{dispo.liste.length} nouveauté{dispo.liste.length > 1 ? "s" : ""} disponible{dispo.liste.length > 1 ? "s" : ""}</span></p>
              <ul className="liste-maj">{dispo.liste.map((c) => <li key={c.hash}><strong>{c.titre}</strong> <span className="muted">({date(c.date)})</span></li>)}</ul>
            </>)}
        {!enCours && (
          <form action={lancerMiseAJourEditeur} className="ligne">
            <BoutonEnvoi attente="Lancement de la mise à jour…">⟳ Mettre à jour toutes les sociétés</BoutonEnvoi>
          </form>
        )}
        {!superviseur() && <p className="muted petit-texte">Lancez l&apos;application avec <code>npm run demarrer</code> pour que le redémarrage après la mise à jour soit automatique.</p>}
      </div>

      <div className="carte">
        <p>Si une mise à jour a été faite à la main dans le Terminal, ce bouton remet à niveau les tables de toutes les sociétés (sans toucher à leurs données).</p>
        <form action={migrerSocietes}><BoutonEnvoi className="second" attente="Mise à niveau des bases…">Mettre à niveau toutes les bases</BoutonEnvoi></form>
      </div>

      {journal && (
        <details className="carte" open={etat?.etat === "erreur"}>
          <summary>Détail de la dernière mise à jour</summary>
          <pre className="journal-maj">{journal}</pre>
        </details>
      )}
    </>
  );
}
