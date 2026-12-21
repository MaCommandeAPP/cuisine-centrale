import { filtreCuisine } from "@/lib/contexte";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { lireParametres } from "@/lib/parametres";
import { adresseApplication } from "@/lib/adresse-app";
import { genererQrChauffeur, supprimerQrChauffeur } from "@/lib/actions-livraisons";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string }> }) {
  const u = await exigerDroit("livraisons");
  const { id } = await params;
  const c = await db.chauffeur.findFirst({ where: { id: Number(id) || 0, ...(await filtreCuisine(u)) }, include: { vehicule: true } });
  if (!c) notFound();
  const [prm, app] = await Promise.all([lireParametres(), adresseApplication()]);
  const lien = c.jetonAcces ? `${app.url}/chauffeur/acces/${c.jetonAcces}` : null;
  const svg = lien ? await QRCode.toString(lien, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#111827", light: "#ffffff" } }) : null;
  const ids = <input type="hidden" name="id" value={c.id} />;
  return (
    <>
      <div className="no-print">
        <Link href="/admin/chauffeurs">← Chauffeurs</Link>
        <h2>QR code de {c.nom}</h2>
        {(await searchParams).cree && <div className="ok">Chauffeur créé avec son QR code : imprimez-le ou montrez-le-lui pour qu&apos;il le scanne.</div>}
        <p className="sous">Le chauffeur scanne ce QR code avec l&apos;appareil photo de son téléphone : il arrive directement sur ses tournées du jour, sans mot de passe. Ajoutez ensuite la page à l&apos;écran d&apos;accueil pour l&apos;ouvrir comme une application.</p>
        {app.locale && <div className="alerte">Le téléphone doit être connecté au même Wi-Fi que cet ordinateur. Adresse utilisée : <strong>{app.url}</strong>. Pour une adresse fixe ou un accès depuis l&apos;extérieur, renseignez « Adresse de l&apos;application pour les téléphones » dans <Link href="/admin/parametres">Paramètres</Link>.</div>}
      </div>
      {svg && lien ? (
        <>
          <div className="carte-qr">
            <div className="carte-qr-tete"><strong>{prm.nomCuisine}</strong><span>Application chauffeur</span></div>
            <div className="carte-qr-code" dangerouslySetInnerHTML={{ __html: svg }} />
            <div className="carte-qr-nom">{c.nom}</div>
            {c.vehicule && <div className="muted">{c.vehicule.nom} · {c.vehicule.immatriculation}</div>}
            <ol className="carte-qr-etapes"><li>Ouvrez l&apos;appareil photo du téléphone</li><li>Visez le QR code et touchez le lien</li><li>Partager → « Sur l&apos;écran d&apos;accueil »</li></ol>
            <div className="muted petit-texte">Personnel : ne le partagez pas. En cas de perte, la cuisine en génère un nouveau.</div>
          </div>
          <div className="ligne no-print" style={{ justifyContent: "center", marginTop: 16 }}>
            <BoutonImprimer />
            <form action={genererQrChauffeur}>{ids}<button className="second">Générer un nouveau QR code</button></form>
            <form action={supprimerQrChauffeur}>{ids}<button className="lien-bouton danger">Désactiver le QR code</button></form>
          </div>
          <p className="muted no-print" style={{ textAlign: "center" }}>Un nouveau QR code remplace l&apos;ancien et déconnecte le téléphone qui l&apos;utilisait.</p>
        </>
      ) : (
        <form action={genererQrChauffeur} className="carte">{ids}<p>Aucun QR code pour ce chauffeur.</p><button>Créer son QR code</button></form>
      )}
    </>
  );
}
