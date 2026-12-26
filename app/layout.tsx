import "@fontsource/ibm-plex-sans/300.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import type { Metadata } from "next";
import "./globals.css";
import Aide from "@/components/Aide";
import Ergonomie from "@/components/Ergonomie";
import PageSociete from "@/components/PageSociete";
import SiteVitrine from "@/components/SiteVitrine";
import TableauxMobiles from "@/components/TableauxMobiles";
import { ESPACES_INSTALLABLES, metadataInstallation } from "@/lib/installation";
import { NOM_LOGICIEL } from "@/lib/logiciel";
import { DESCRIPTION_SITE } from "@/lib/site-vitrine";
import { etatAdresse } from "@/lib/societes";

export async function generateMetadata(): Promise<Metadata> {
  // Installable sur le téléphone, sauf le site du logiciel et les adresses sans société active
  const { type } = await etatAdresse();
  if (type === "inconnue" || type === "suspendue") return { title: NOM_LOGICIEL };
  if (type !== "racine") return { title: NOM_LOGICIEL, ...metadataInstallation(type === "editeur" ? "editeur" : "equipe") };
  return { title: `${NOM_LOGICIEL} · Logiciel de restauration collective`, description: DESCRIPTION_SITE };
}
export const viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" as const, themeColor: ESPACES_INSTALLABLES.equipe.couleur };

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Domaine principal : le site du logiciel. Plusieurs sociétés : l'adresse doit mener à une société active (ou à l'espace éditeur)
  const etat = await etatAdresse();
  const bloque = etat.type === "inconnue" || etat.type === "suspendue";
  return (
    <html lang="fr">
      <body>{etat.type === "racine" ? <SiteVitrine /> : bloque ? <PageSociete etat={etat} /> : children}<Ergonomie /><TableauxMobiles />{!bloque && <Aide />}</body>
    </html>
  );
}
