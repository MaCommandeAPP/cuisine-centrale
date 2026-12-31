// Apps de l'écran d'accueil : chaque module est une app, avec ses pages en onglets en haut de l'écran une fois ouverte.
// Fichier sans dépendance serveur : utilisé par les menus, la barre du haut et les onglets (composants client).

/** Une page d'une app. La première page de l'app est celle qui s'ouvre au clic sur sa tuile. */
export type PageApp = {
  href: string; titre: string; icone: string; nouvelOnglet?: boolean; chemins?: string[];
  /** Partie de l'app qui contient la page (ex. « Saisies » dans « Ma gestion ») */
  onglet?: string;
};

export type AppModule = {
  cle: string; titre: string; icone: string; detail: string; pages: PageApp[];
  /** Nom affiché dans la barre du bas sur téléphone, où la place manque */
  titreCourt?: string;
  /** Pastille sur la tuile (ex. « 2 NC ») */
  badge?: string;
  /** Proposée d'abord dans la barre du bas sur téléphone */
  principale?: boolean;
  /** Ouverte ailleurs que depuis l'accueil (ex. « Mon compte ») : pas de tuile */
  sansTuile?: boolean;
};

/** Un espace (administration, direction, équipe, code de gestion) : sa page d'accueil et ses apps. */
export type EspaceApps = {
  /** Repris dans le titre de l'onglet du navigateur ; les onglets de travail sont propres à chaque contexte */
  contexte: string;
  accueil: string;
  nom: string; sousTitre: string; sigle: string | null; logo: string | null;
  /** Espace d'une seule app, sans page d'accueil (éditeur) */
  sansAccueil?: boolean;
  /** Accueil du compte lui-même : « Mon profil » y ramènerait sur place */
  estProfil: boolean;
  compte?: string;
  /** Pages en consultation seule : débuts d'adresse, « * » pour un code de gestion */
  lecture?: string[];
  /** Pages hors des menus, trouvées par la recherche rapide (ouvrir un site, créer un compte…) */
  raccourcis?: { href: string; titre: string; groupe: string; icone: string }[];
  apps: AppModule[];
};

const contient = (base: string, chemin: string) => chemin === base || (base !== "/" && chemin.startsWith(`${base}/`));

/** Page du menu qui correspond à l'adresse affichée : la plus précise l'emporte (« Plans enregistrés » plutôt que « Plan de production »). */
export function trouverPage(apps: AppModule[], chemin: string): { app: AppModule; page: PageApp } | null {
  let trouve: { app: AppModule; page: PageApp } | null = null;
  let longueur = 0;
  for (const app of apps) for (const page of app.pages) {
    if (page.nouvelOnglet) continue;
    for (const base of [page.href, ...(page.chemins ?? [])]) {
      if (base.length > longueur && contient(base, chemin)) { trouve = { app, page }; longueur = base.length; }
    }
  }
  return trouve;
}

/** La page affichée est l'accueil de l'espace. */
export const estAccueil = (e: EspaceApps, chemin: string) => !e.sansAccueil && chemin === e.accueil;

/** La personne ne peut que consulter cette page. */
export const enLecture = (e: EspaceApps, chemin: string) => (e.lecture ?? []).some((base) => contient(base, chemin.replace(/^\/gestion\/\d+/, "/gestion/*")));

/** Parties d'une app, chacune avec sa première page ; vide si l'app n'en a pas au moins deux. */
export function sousOnglets(app: AppModule): { titre: string; href: string }[] {
  const premieres = new Map<string, string>();
  for (const p of app.pages) if (p.onglet && !premieres.has(p.onglet)) premieres.set(p.onglet, p.href);
  return premieres.size > 1 ? [...premieres].map(([titre, href]) => ({ titre, href })) : [];
}

/**
 * Onglets de pages qui tiennent dans la largeur ; les autres vont sous « Plus » (largeur `plus`).
 * L'onglet actif reste toujours affiché, à la place du dernier s'il le faut.
 */
export function ongletsVisibles(largeurs: number[], place: number, plus: number, actif: number): number[] {
  const tous = largeurs.map((_, i) => i), somme = (l: number[]) => l.reduce((t, i) => t + largeurs[i], 0);
  if (somme(tous) <= place) return tous;
  let n = 0;
  while (n < tous.length && somme(tous.slice(0, n + 1)) <= place - plus) n++;
  const gardes = tous.slice(0, n);
  if (actif < 0 || gardes.includes(actif)) return gardes;
  while (gardes.length && somme(gardes) + largeurs[actif] > place - plus) gardes.pop();
  return [...gardes, actif];
}

export const appsVisibles = (e: EspaceApps) => e.apps.filter((a) => !a.sansTuile && a.pages.length > 0);

/** Barre du bas sur téléphone : les apps principales d'abord, dans l'ordre de l'accueil. */
export function appsTelephone(e: EspaceApps, max = 3): AppModule[] {
  const v = appsVisibles(e);
  const choisies = new Set([...v.filter((a) => a.principale), ...v.filter((a) => !a.principale)].slice(0, max));
  return v.filter((a) => choisies.has(a));
}

const sansAccent = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** Recherche de l'accueil : les apps dont le nom, la description ou une page contient tous les mots ; d'abord celles dont le nom correspond. */
export function chercherApps(apps: AppModule[], q: string): AppModule[] {
  const mots = sansAccent(q).split(/\s+/).filter(Boolean);
  if (!mots.length) return apps;
  const contientTout = (t: string) => { const s = sansAccent(t); return mots.every((m) => s.includes(m)); };
  const parNom = apps.filter((a) => contientTout(a.titre));
  return [...parNom, ...apps.filter((a) => !parNom.includes(a) && contientTout([a.titre, a.detail, ...a.pages.map((p) => p.titre)].join(" ")))];
}
