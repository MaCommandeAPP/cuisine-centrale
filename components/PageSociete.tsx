import type { EtatAdresse } from "@/lib/societes";
import { domainePrincipal } from "@/lib/hote";

// Page affichée quand l'adresse ne mène pas à une société active (mode plusieurs sociétés)
export default function PageSociete({ etat }: { etat: Exclude<EtatAdresse, { type: "mono" | "editeur" | "societe" }> }) {
  const domaine = domainePrincipal();
  return (
    <div className="page-connexion">
      <div className="visuel">
        <div className="marque" style={{ padding: 0 }}><div className="logo" style={{ background: "rgba(255,255,255,.18)" }}>CC</div><strong style={{ color: "#fff" }}>Restauration collective</strong></div>
        <div>
          <h1>Commandes, production, livraisons et gestion de vos sites.</h1>
          <p>Chaque société dispose de son propre espace, à sa propre adresse.</p>
        </div>
        <span />
      </div>
      <div className="formulaire">
        {etat.type === "suspendue" ? (
          <div style={{ maxWidth: 420 }}>
            <h2>Accès suspendu</h2>
            <p className="sous">L&apos;accès de <strong>{etat.societe.nom}</strong> est momentanément suspendu. Vos données sont conservées. Contactez votre éditeur pour le rétablir.</p>
          </div>
        ) : (
          <div style={{ maxWidth: 420 }}>
            <div>
              <h2>{etat.type === "inconnue" ? "Adresse inconnue" : "Accéder à mon espace"}</h2>
              <p className="sous" style={{ margin: 0 }}>
                {etat.type === "inconnue" ? <>Aucune société n&apos;utilise l&apos;adresse <strong>{etat.hote}</strong>. </> : null}
                Votre espace s&apos;ouvre à l&apos;adresse <strong>votre-societe.{domaine}</strong>, indiquée dans le message d&apos;accueil reçu de votre éditeur.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
