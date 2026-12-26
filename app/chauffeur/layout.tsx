import { exigerModuleVendu } from "@/lib/modules-vendus";
import LogoSociete from "@/components/LogoSociete";
import { redirect } from "next/navigation";
import Link from "next/link";
import { exigerRole, peut } from "@/lib/auth";
import { deconnexion } from "@/lib/actions-auth";
import { lireParametres } from "@/lib/parametres";
import { ESPACES_INSTALLABLES, metadataInstallation } from "@/lib/installation";

export const dynamic = "force-dynamic";
export const metadata = { title: "Livraisons", ...metadataInstallation("chauffeur") };
export const viewport = { width: "device-width", initialScale: 1, themeColor: ESPACES_INSTALLABLES.chauffeur.couleur };

// Espace chauffeur : pensé pour le téléphone
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  await exigerModuleVendu("cuisine");
  if (u.role !== "CHAUFFEUR" && !peut(u, "livraisons")) redirect("/");
  const prm = await lireParametres();
  return (
    <div className="ch">
      <header className="ch-entete">
        <Link href="/chauffeur" className="ch-marque"><LogoSociete repli="logiciel" /><span><strong>{prm.nomCuisine}</strong><small>Livraisons</small></span></Link>
        <div className="ch-droite">
          {u.role !== "CHAUFFEUR" && <Link href="/livraisons">Plan</Link>}
          <form action={deconnexion}><button className="lien-bouton">Quitter</button></form>
        </div>
      </header>
      <main className="ch-contenu">{children}</main>
    </div>
  );
}
