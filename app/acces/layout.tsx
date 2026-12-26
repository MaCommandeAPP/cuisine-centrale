import { metadataInstallation } from "@/lib/installation";

// Pages d'accès des établissements : l'icône ajoutée d'ici ouvre l'espace de commande
export const metadata = metadataInstallation("client");

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
