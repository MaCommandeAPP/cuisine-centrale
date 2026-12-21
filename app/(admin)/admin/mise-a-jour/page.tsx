import { redirect } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import { multiSocietes } from "@/lib/hote";
import { demanderMiseAJour } from "@/lib/actions-mise-a-jour";
import { versionActuelle, nouveautes, lireEtatMaj, lireJournal, superviseur } from "@/lib/mise-a-jour";
import SuiviMiseAJour from "@/components/SuiviMiseAJour";
import BoutonEnvoi from "@/components/BoutonEnvoi";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ lancee?: string; deja?: string; fin?: string; verifier?: string }> }) {
  await exigerRole("ADMIN");
  // Plusieurs sociétés : l'éditeur met à jour l'application pour toutes les sociétés depuis son espace
  if (multiSocietes()) redirect("/admin");
  const sp = await searchParams;
  const [version, etat, journal] = await Promise.all([versionActuelle(), lireEtatMaj(), lireJournal()]);
  const enCours = etat?.etat === "en_cours" || (etat?.etat !== undefined && etat.redemarrage === "en_cours");
  const dispo = enCours ? null : await nouveautes();
  const supervise = superviseur();
  const date = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "long", timeStyle: "short" });

  return (
    <>
      <h2>Mise à jour de l'application</h2>
      <p className="sous">Installe la dernière version publiée sur GitHub (nouveautés et corrections), met la base de données à jour et redémarre l'application, sans passer par le Terminal. Vos données et votre fichier .env ne sont pas touchés.</p>

      {enCours && <SuiviMiseAJour initial={etat} />}
      {!enCours && etat?.etat === "ok" && sp.fin && (
        etat.redemarrage === "manuel"
          ? <div className="alerte"><div><strong>Mise à jour installée.</strong> Il reste à redémarrer l'application une fois : dans le Terminal, Ctrl + C puis <code>npm run demarrer</code>. Avec <code>npm run demarrer</code>, les prochaines mises à jour redémarreront toutes seules.</div></div>
          : <div className="ok">Mise à jour terminée : l'application a redémarré avec la nouvelle version. Si une page semble ancienne, rechargez-la avec Cmd + Maj + R.</div>
      )}
      {!enCours && etat?.etat === "erreur" && <div className="erreur">La dernière mise à jour a échoué : {etat.erreur}. Le détail est plus bas.</div>}
      {sp.deja && <div className="alerte">Une mise à jour est déjà en cours.</div>}

      <div className="carte">
        <p><strong>Version installée : </strong>{version ? <>{version.hash} du {date(version.date)} <span className="muted">« {version.titre} »</span></> : <span className="muted">inconnue (dossier non relié à GitHub)</span>}</p>
        {dispo && !dispo.ok && <p className="muted">Impossible de vérifier les nouveautés sur GitHub ({dispo.erreur}). Le bouton reste utilisable.</p>}
        {dispo?.ok && (dispo.liste.length === 0
          ? <p><span className="badge vert">À jour</span> Aucune nouveauté sur GitHub pour l'instant.</p>
          : <>
              <p><span className="badge orange">{dispo.liste.length} nouveauté{dispo.liste.length > 1 ? "s" : ""} disponible{dispo.liste.length > 1 ? "s" : ""}</span></p>
              <ul className="liste-maj">{dispo.liste.map((c) => <li key={c.hash}><strong>{c.titre}</strong> <span className="muted">({date(c.date)})</span></li>)}</ul>
            </>)}
        {!enCours && (
          <form action={demanderMiseAJour} className="ligne">
            <BoutonEnvoi attente="Lancement de la mise à jour…">⟳ Mettre à jour maintenant</BoutonEnvoi>
          </form>
        )}
        {!supervise && (
          <p className="muted petit-texte">L'application a été lancée avec <code>npm run dev</code> : la mise à jour s'installera, puis il faudra la relancer une fois à la main. Lancez-la plutôt avec <code>npm run demarrer</code> : le redémarrage sera alors automatique.</p>
        )}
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
