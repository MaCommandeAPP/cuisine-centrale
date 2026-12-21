import { creerSociete } from "@/lib/actions-editeur";
import { domainePrincipal } from "@/lib/hote";
import BoutonEnvoi from "@/components/BoutonEnvoi";
import ChoixModulesVendus from "@/components/ChoixModulesVendus";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { erreur } = await searchParams;
  const smtp = Boolean(process.env.SMTP_URL);
  return (
    <>
      <h2>Nouvelle société</h2>
      <p className="sous">L&apos;application crée une base de données vierge pour cette société (sans aucune donnée de démonstration), puis le compte de son administrateur. Vous obtenez le lien à lui transmettre : il choisit son mot de passe et un assistant le guide pour le premier paramétrage.</p>
      {erreur && <div className="erreur">{erreur}</div>}
      <form action={creerSociete} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <label className="champ plein">Nom de la société<input name="nom" required placeholder="ex. Restauration Dupont" /></label>
        <label className="champ plein">Identifiant (début de son adresse)<input name="identifiant" pattern="[a-z0-9][a-z0-9\-]{0,38}[a-z0-9]" placeholder="ex. dupont : laissé vide, il est tiré du nom" /></label>
        <span className="muted" style={{ marginTop: -8 }}>Son adresse sera <strong>identifiant.{domainePrincipal()}</strong>. Lettres minuscules, chiffres et tirets.</span>
        <label className="champ plein">Logo de la société (facultatif : PNG, JPEG ou WebP, 1 Mo maximum)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>

        <h3 style={{ marginBottom: 0 }}>Administrateur de la société</h3>
        <div className="ligne">
          <label className="champ">Nom<input name="adminNom" placeholder="ex. Marie Dupont" /></label>
          <label className="champ">Adresse e-mail<input name="adminEmail" type="email" placeholder="marie@dupont.fr" /></label>
          <label className="champ">Téléphone<input name="telephone" /></label>
        </div>
        {smtp
          ? <label className="coche"><input type="checkbox" name="envoyer" defaultChecked /> Lui envoyer le lien par e-mail (sinon, vous le copiez et l&apos;envoyez vous-même)</label>
          : <span className="muted">Le lien s&apos;affichera à l&apos;écran : copiez-le et envoyez-le-lui (aucun serveur d&apos;e-mails dans votre fichier .env).</span>}

        <h3 style={{ marginBottom: 0 }}>Abonnement</h3>
        <ChoixModulesVendus coches={null} />
        <div className="ligne">
          <label className="champ">Fin d&apos;abonnement (facultatif)<input name="finAbonnement" type="date" /></label>
        </div>
        <label className="coche"><input type="checkbox" name="reglagesEditeur" /> Peut utiliser mon serveur d&apos;e-mails et ma clé IA (fichier .env) tant qu&apos;elle n&apos;a pas les siens</label>
        <label className="champ plein">Notes<textarea name="notes" rows={2} placeholder="ex. tarif, nombre de sites prévus…" /></label>

        <details>
          <summary>Avancé : brancher une base qui existe déjà (par exemple votre propre installation)</summary>
          <label className="champ plein" style={{ marginTop: 10 }}>Adresse de la base existante<input name="urlExistante" placeholder="postgresql://utilisateur:motdepasse@localhost:5432/cuisine" /></label>
          <span className="muted">Ses données sont gardées telles quelles ; la base est seulement mise à jour. L&apos;administrateur est facultatif.</span>
        </details>
        <div><BoutonEnvoi attente="Création de la base (quelques secondes)…">Créer la société</BoutonEnvoi></div>
      </form>
    </>
  );
}
