import { ESPACES_INSTALLABLES, metadataInstallation } from "@/lib/installation";

export const dynamic = "force-dynamic";
export const metadata = metadataInstallation("gestion");
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: ESPACES_INSTALLABLES.gestion.couleur };

// Espace gestion des sites en autogestion
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="gs">{children}</div>;
}
