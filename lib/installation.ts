// Installation sur l'écran d'accueil du téléphone ou de l'ordinateur, sans App Store ni Play Store.
// Chaque espace a son manifeste : l'icône posée depuis un espace rouvre cet espace, en plein écran.
import type { Metadata, MetadataRoute } from "next";
import { NOM_LOGICIEL } from "./logiciel";

/** ouverture : page affichée quand on touche l'icône. Sans session, elle renvoie elle-même vers la bonne connexion. */
export const ESPACES_INSTALLABLES = {
  equipe: { nom: NOM_LOGICIEL, description: "Cuisine, siège et direction", ouverture: "/connexion", couleur: "#f5f7f9" },
  client: { nom: "Commandes", description: "Commandes de repas des établissements", ouverture: "/client", couleur: "#ffffff" },
  chauffeur: { nom: "Livraisons", description: "Tournées de livraison du chauffeur", ouverture: "/chauffeur", couleur: "#1e2228" },
  gestion: { nom: "Gestion", description: "Gestion des sites", ouverture: "/gestion", couleur: "#f5f7f9" },
  editeur: { nom: "Éditeur", description: "Espace éditeur : sociétés clientes", ouverture: "/editeur", couleur: "#f5f7f9" },
} as const;
export type EspaceInstallable = keyof typeof ESPACES_INSTALLABLES;

export const estEspaceInstallable = (e: string): e is EspaceInstallable => Object.hasOwn(ESPACES_INSTALLABLES, e);

/** Icônes générées par app/installation/icone : la variante « masque » laisse Android découper la forme qu'il veut. */
export const ICONES_INSTALLATION = {
  "192": { taille: 192, masque: false },
  "512": { taille: 512, masque: false },
  "masque-512": { taille: 512, masque: true },
} as const;

export function manifeste(espace: EspaceInstallable): MetadataRoute.Manifest {
  const e = ESPACES_INSTALLABLES[espace];
  return {
    id: e.ouverture,
    name: e.nom === NOM_LOGICIEL ? NOM_LOGICIEL : `${e.nom} · ${NOM_LOGICIEL}`,
    short_name: e.nom,
    description: e.description,
    lang: "fr",
    start_url: e.ouverture,
    scope: "/", // les espaces renvoient les uns vers les autres (connexion, cuisine, pièces) : on reste en plein écran
    display: "standalone",
    background_color: "#f5f7f9",
    theme_color: e.couleur,
    icons: Object.entries(ICONES_INSTALLATION).map(([cle, i]) => ({
      src: `/installation/icone/${cle}`, sizes: `${i.taille}x${i.taille}`, type: "image/png", purpose: i.masque ? "maskable" : "any",
    })),
  };
}

/** À mettre dans les metadata du layout de l'espace. */
export function metadataInstallation(espace: EspaceInstallable): Metadata {
  return {
    manifest: `/installation/${espace}`,
    appleWebApp: { capable: true, title: ESPACES_INSTALLABLES[espace].nom, statusBarStyle: "default" },
  };
}
