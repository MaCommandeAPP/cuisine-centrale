// Plusieurs sociétés clientes : chaque société a son adresse (sous-domaine ou domaine à elle) et sa propre base.
// Ce fichier ne dépend ni de la base ni de Next : il sert aussi au middleware.

/** Mode « plusieurs sociétés » : activé dès que la base du registre de l'éditeur est renseignée dans .env. */
export const multiSocietes = () => Boolean(process.env.EDITEUR_DATABASE_URL);

/** Domaine sous lequel sont servies les sociétés (ex. macommande.fr → dupont.macommande.fr). Par défaut : localhost. */
export const domainePrincipal = () => (process.env.DOMAINE_PRINCIPAL || "localhost").toLowerCase().replace(/^\.+|\.+$/g, "");

/** Sous-domaine réservé à l'espace éditeur. */
export const SOUS_DOMAINE_EDITEUR = "editeur";

/** Identifiants interdits pour une société (réservés). */
export const IDENTIFIANTS_RESERVES = new Set([SOUS_DOMAINE_EDITEUR, "www", "admin", "api", "mail", "smtp", "app", "localhost"]);

export type Hote =
  | { type: "editeur" }
  | { type: "racine" }
  | { type: "sous-domaine"; identifiant: string }
  | { type: "domaine"; domaine: string };

/** Lit l'en-tête Host : editeur.<domaine>, <identifiant>.<domaine>, le domaine nu ou un domaine propre à une société. */
export function analyserHote(brut: string | null | undefined): Hote {
  const hote = String(brut ?? "").trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const d = domainePrincipal();
  if (!hote || hote === d || hote === `www.${d}`) return { type: "racine" };
  if (hote.endsWith(`.${d}`)) {
    const sous = hote.slice(0, -(d.length + 1));
    if (sous === SOUS_DOMAINE_EDITEUR) return { type: "editeur" };
    if (/^[a-z0-9-]+$/.test(sous)) return { type: "sous-domaine", identifiant: sous };
  }
  return { type: "domaine", domaine: hote };
}

/** Identifiant de société valide : lettres minuscules, chiffres et tirets (il devient le début de l'adresse). */
export function identifiantValide(id: string) {
  return /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(id) && !IDENTIFIANTS_RESERVES.has(id);
}

/** Propose un identifiant à partir du nom de la société (« Restauration Dupont & Fils » → restauration-dupont-fils). */
export function proposerIdentifiant(nom: string) {
  return nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
}

/** Société désignée par ce qu'un client tape sur le site : son identifiant, son nom ou son adresse complète. */
export function lireSaisieSociete(saisie: string): Hote | null {
  const t = saisie.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (t.includes(".") && !/\s/.test(t)) {
    const h = analyserHote(t);
    return h.type === "sous-domaine" || h.type === "domaine" ? h : null;
  }
  const identifiant = proposerIdentifiant(t);
  return identifiantValide(identifiant) ? { type: "sous-domaine", identifiant } : null;
}

/** Adresse absolue sur l'adresse ouverte par la personne (et non l'adresse interne du serveur) : pour les redirections. */
export function urlSurHote(req: Request, chemin: string) {
  const interne = new URL(req.url);
  const hote = (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))?.split(",")[0].trim();
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? interne.protocol.replace(":", "");
  return new URL(chemin, hote ? `${proto}://${hote}` : interne);
}
