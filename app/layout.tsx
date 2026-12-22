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
import { NOM_LOGICIEL } from "@/lib/logiciel";
import { DESCRIPTION_SITE } from "@/lib/site-vitrine";
import { etatAdresse } from "@/lib/societes";

export async function generateMetadata(): Promise<Metadata> {
  if ((await etatAdresse()).type !== "racine") return { title: NOM_LOGICIEL };
  return { title: `${NOM_LOGICIEL} · Logiciel de restauration collective`, description: DESCRIPTION_SITE };
}
export const viewport = { width: "device-width", initialScale: 1 };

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
