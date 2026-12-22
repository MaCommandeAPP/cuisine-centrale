// Sécurité de l'espace éditeur : code à 6 chiffres sur téléphone, en plus du mot de passe.
import QRCode from "qrcode";
import { compteEditeur, exigerEditeur } from "@/lib/editeur";
import { changerCodeTelephone, preparerCodeTelephone } from "@/lib/actions-editeur";
import { adresseCode } from "@/lib/totp";
import { NOM_LOGICIEL } from "@/lib/logiciel";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  await exigerEditeur();
  const { erreur } = await searchParams;
  const c = (await compteEditeur())!;
  const attente = !c.secretCode && c.secretEnAttente;
  const qr = attente ? await QRCode.toString(adresseCode(attente, c.email, `${NOM_LOGICIEL} éditeur`), { type: "svg", margin: 1, width: 220 }) : "";
  const saisie = <label className="champ">Code à 6 chiffres<input name="code" required inputMode="numeric" autoComplete="one-time-code" maxLength={7} /></label>;
  return (
    <>
      <h1>Sécurité</h1>
      <div className="carte" style={{ maxWidth: 520 }}>
        <h2>Code sur votre téléphone</h2>
        {erreur && <div className="erreur">{erreur}</div>}
        {c.secretCode ? (
          <>
            <p><strong>Activé.</strong> La connexion demande votre mot de passe puis le code affiché sur votre téléphone.</p>
            <p className="sous">Téléphone perdu ? Sur le serveur, lancez <code>npm run editeur -- acces</code> : votre accès est recréé sans code.</p>
            <form action={changerCodeTelephone} style={{ display: "grid", gap: 12, justifyItems: "start" }}>{saisie}<input type="hidden" name="retirer" value="1" /><button>Désactiver</button></form>
          </>
        ) : attente ? (
          <>
            <p>1. Installez Google Authenticator ou Microsoft Authenticator sur votre téléphone.<br />2. Dans cette application, scannez ce dessin.<br />3. Tapez ci-dessous le code qu&apos;elle affiche.</p>
            <div dangerouslySetInnerHTML={{ __html: qr }} />
            <p className="sous">Sans appareil photo, saisissez cette clé : <code>{attente.match(/.{1,4}/g)!.join(" ")}</code></p>
            <form action={changerCodeTelephone} style={{ display: "grid", gap: 12, justifyItems: "start" }}>{saisie}<button>Activer</button></form>
          </>
        ) : (
          <>
            <p><strong>Pas encore activé.</strong> Avec ce code, un mot de passe volé ne suffit plus pour entrer dans votre espace.</p>
            <form action={preparerCodeTelephone}><button>Activer le code</button></form>
          </>
        )}
      </div>
    </>
  );
}
