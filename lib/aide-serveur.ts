// Tchat d'aide, côté serveur : à qui l'on parle et quelles pages lui sont ouvertes.
import { createHash } from "node:crypto";
import { pagesAide, type PageAide } from "./aide";
import type { PublicAide } from "./aide-fiches";
import { trouverPage, type AppModule } from "./apps";
import { utilisateurConnecte } from "./auth";
import { gestionActive } from "./contexte";
import { editeurConnecte } from "./editeur";
import { espaceAdministration, espaceCourant, espaceEquipe, espaceGestion } from "./espaces";
import { etatAdresse } from "./societes";

export type InterlocuteurAide = {
  public: PublicAide;
  /** Change avec la personne : le navigateur efface alors la conversation précédente (poste partagé) */
  profil: string;
  apps: () => Promise<AppModule[]>;
};

const espaceSimple = (...pages: [string, string][]) => async (): Promise<AppModule[]> => [{ cle: "", titre: "", icone: "", detail: "", pages: pages.map(([href, titre]) => ({ href, titre, icone: "" })) }];

/** La personne qui écrit, d'après l'adresse ouverte et sa session. Null : pas de tchat à cet endroit. */
export async function interlocuteur(): Promise<InterlocuteurAide | null> {
  const etat = await etatAdresse();
  if (etat.type === "inconnue" || etat.type === "suspendue") return null;
  if (etat.type === "racine") return { public: "visiteur", profil: "visiteur", apps: async () => [] };
  if (etat.type === "editeur") {
    if (!(await editeurConnecte())) return null;
    return { public: "editeur", profil: "editeur", apps: espaceSimple(["/editeur", "Sociétés"], ["/editeur/nouvelle", "Nouvelle société"], ["/editeur/mise-a-jour", "Mise à jour"], ["/editeur/securite", "Sécurité"]) };
  }
  const u = await utilisateurConnecte();
  if (!u) return { public: "connexion", profil: "connexion", apps: async () => [] };
  const profil = createHash("sha256").update(`${etat.type === "societe" ? etat.societe.id : ""}/${u.id}`).digest("hex").slice(0, 16);
  if (u.role === "ETABLISSEMENT") return { profil, public: "client", apps: espaceSimple(["/client", "Vos commandes"]) };
  if (u.role === "CHAUFFEUR") return { profil, public: "chauffeur", apps: espaceSimple(["/chauffeur", "Mes tournées"]) };
  return {
    profil, public: "equipe",
    apps: async () => {
      if (u.role !== "ADMIN") return (await espaceCourant(u)).apps;
      const site = await gestionActive(u);
      const espaces = await Promise.all([espaceAdministration(u), site ? espaceGestion(u, site) : espaceEquipe(u)]);
      return espaces.flatMap((e) => e.apps);
    },
  };
}

/** Pages ouvertes à la personne, et celle qu'elle regarde. */
export async function pagesOuvertes(i: InterlocuteurAide, chemin: string): Promise<{ pages: PageAide[]; ici: PageAide | null }> {
  const apps = await i.apps(), pages = pagesAide(apps), href = trouverPage(apps, chemin)?.page.href;
  return { pages, ici: pages.find((p) => p.href === href) ?? null };
}
