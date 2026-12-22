import type { MetadataRoute } from "next";
import { NOM_LOGICIEL } from "@/lib/logiciel";

// Application installable sur le téléphone du chauffeur (écran d'accueil)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `Livraisons · ${NOM_LOGICIEL}`,
    short_name: "Livraisons",
    description: "Tournées de livraison du chauffeur",
    start_url: "/chauffeur",
    scope: "/",
    display: "standalone",
    background_color: "#f6f7f9",
    theme_color: "#1e2228",
    icons: [
      { src: "/icon", sizes: "192x192", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
