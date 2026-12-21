import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "./globals.css";
import Ergonomie from "@/components/Ergonomie";
import PageSociete from "@/components/PageSociete";
import { etatAdresse } from "@/lib/societes";

export const metadata = { title: "Restauration collective" };
export const viewport = { width: "device-width", initialScale: 1 };

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Plusieurs sociétés : l'adresse doit mener à une société active (ou à l'espace éditeur)
  const etat = await etatAdresse();
  const bloque = etat.type === "racine" || etat.type === "inconnue" || etat.type === "suspendue";
  return (
    <html lang="fr">
      <body>{bloque ? <PageSociete etat={etat} /> : children}<Ergonomie /></body>
    </html>
  );
}
