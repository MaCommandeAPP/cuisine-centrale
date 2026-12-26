import { exigerRole } from "@/lib/auth";
import { ESPACES_INSTALLABLES, metadataInstallation } from "@/lib/installation";

export const dynamic = "force-dynamic";
export const metadata = metadataInstallation("client");
export const viewport = { width: "device-width", initialScale: 1, themeColor: ESPACES_INSTALLABLES.client.couleur };

// Site de commande des établissements (connexion obligatoire)
export default async function Layout({ children }: { children: React.ReactNode }) {
  await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  return <div className="ec">{children}</div>;
}
