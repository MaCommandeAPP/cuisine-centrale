import { exigerRole } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
import { iaConfiguree } from "@/lib/ia-recettes";
import Link from "next/link";
import { enregistrerReglagesSociete, enregistrerEntreprise } from "@/lib/actions-societe";
import { reglagesEmail, masquer } from "@/lib/reglages-societe";
import { multiSocietes } from "@/lib/hote";
import { adresseLogo } from "@/lib/logo";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerRole("ADMIN");
  const { ok, erreur } = await searchParams;
  const p = await lireParametres();
  const [ia, email, logo] = await Promise.all([iaConfiguree(), reglagesEmail(), adresseLogo()]);
  const multi = multiSocietes();
  return (
    <>
      <h2>Paramètres</h2>
      {ok && <div className="ok">Paramètres enregistrés.</div>}
      {erreur && <div className="erreur">{erreur}</div>}
      <form action={enregistrerEntreprise} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <h3 style={{ margin: 0 }}>Votre entreprise</h3>
        <label className="champ plein">Raison sociale<input name="nomSociete" defaultValue={p.nomSociete ?? ""} placeholder="ex. Restauration Dupont SAS" /></label>
        <label className="champ plein">Adresse<input name="adresse" defaultValue={p.adresse ?? ""} /></label>
        <label className="champ plein">Téléphone<input name="telephone" defaultValue={p.telephone ?? ""} /></label>
        <label className="champ plein">Adresse de l&apos;application pour les téléphones<input name="adressePublique" defaultValue={p.adressePublique ?? ""} placeholder="ex. https://cuisine.mondomaine.fr (QR codes des chauffeurs)" /></label>
        <div className="formulaire-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo && <img src={logo} alt="Logo actuel" />}
          <label className="champ plein">{logo ? "Changer le logo" : "Logo"} (PNG, JPEG ou WebP, 1 Mo maximum)<input name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
        </div>
        {logo && <label className="coche"><input type="checkbox" name="retirerLogo" /> Retirer le logo</label>}
        <div><button>Enregistrer</button></div>
      </form>
      <p className="muted" style={{ maxWidth: 760 }}>Le nom, l&apos;agrément, les étiquettes et les livraisons de chaque cuisine centrale se règlent dans la gestion de cette cuisine (<Link href="/admin/gestion">Codes de gestion</Link> › Réglages du site).</p>

      <h3 id="emails">Envoi des e-mails et assistant IA</h3>
      <form action={enregistrerReglagesSociete} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <h4 style={{ margin: "6px 0 0" }}>Envoi des e-mails {email.smtpUrl ? <span className="badge vert">Serveur configuré</span> : <span className="badge orange">Aucun serveur : les e-mails ne partent pas</span>}</h4>
        <label className="champ plein">Expéditeur<input name="mailFrom" defaultValue={p.mailFrom ?? ""} placeholder="ex. Cuisine Dupont <commandes@dupont.fr>" /></label>
        <label className="champ plein">Serveur d&apos;envoi (SMTP){p.smtpUrl && <span className="muted"> · enregistré ({masquer(p.smtpUrl)}) : laissez vide pour le garder</span>}
          <input name="smtpUrl" type="password" autoComplete="off" placeholder="smtps://utilisateur:motdepasse@smtp.exemple.fr:465" />
        </label>
        {p.smtpUrl && <label className="coche"><input type="checkbox" name="smtpUrl_effacer" /> Supprimer le serveur enregistré</label>}

        <h4 id="ia" style={{ margin: "6px 0 0" }}>Assistant IA (fiches recettes, allotissement, factures, tchat d&apos;aide) {ia === "cle" ? <span className="badge vert">{p.cleIa ? "Clé de la société enregistrée" : "Clé API présente"}</span> : ia === "connexion" ? <span className="badge vert">Connecté avec ant auth login</span> : <span className="badge orange">IA pas encore branchée</span>}</h4>
        <label className="champ plein">Clé de l&apos;API Claude de la société{p.cleIa && <span className="muted"> · enregistrée ({masquer(p.cleIa)}) : laissez vide pour la garder</span>}
          <input name="cleIa" type="password" autoComplete="off" placeholder="sk-ant-…" />
        </label>
        {p.cleIa && <label className="coche"><input type="checkbox" name="cleIa_effacer" /> Supprimer la clé enregistrée</label>}
        <label className="coche"><input type="checkbox" name="aideIa" defaultChecked={p.aideIa} /> Répondre avec l&apos;IA dans le tchat d&apos;aide (la marmite en bas à droite)</label>
        <div><button>Enregistrer</button></div>
      </form>
      <div className="carte" style={{ maxWidth: 760 }}>
        <p><strong>Obtenir une clé de l&apos;API Claude</strong></p>
        <ol>
          <li>Créez un compte sur <a href="https://platform.claude.com" target="_blank" rel="noreferrer">platform.claude.com</a> (compte « Console », distinct d&apos;un abonnement Claude.ai) et ajoutez du crédit (paiement à l&apos;usage, 5 $ suffisent pour commencer).</li>
          <li>Dans <em>API keys</em>, créez une clé, copiez-la et collez-la ci-dessus.</li>
        </ol>
        {!multi && <p>Autres solutions sur ce Mac : la ligne <code>ANTHROPIC_API_KEY=&quot;sk-ant-…&quot;</code> dans le fichier <code>.env</code>, ou <code>ant auth login</code> dans le Terminal, puis redémarrer l&apos;application.</p>}
        <p className="muted petit-texte">Coût : environ 5 à 15 centimes par fiche rédigée (tarif du modèle : 4 $ par million de jetons lus, 20 $ par million de jetons écrits). Le coût réel de chaque rédaction est affiché sur la page de relecture. La lecture d&apos;une facture, au même tarif, n&apos;a lieu que si la personne du site la demande ; une facture électronique est lue sans IA. Le tchat d&apos;aide revient à environ 1 à 5 centimes par question ; la question, les derniers messages du tchat et les noms des pages ouvertes à la personne sont envoyés à Anthropic, jamais vos données enregistrées. Sans l&apos;IA, il répond avec les fiches d&apos;aide. La clé reste dans votre base et n&apos;est jamais réaffichée en entier.</p>
      </div>
    </>
  );
}
