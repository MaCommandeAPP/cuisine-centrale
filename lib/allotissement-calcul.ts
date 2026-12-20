// Allotissement : calculs purs (sans base de données), utilisables côté serveur et dans les tests.
// Repère du local : x le long de la longueur (mur Ouest x = 0, mur Est x = longueur),
// y le long de la largeur (mur Sud y = 0, mur Nord y = largeur). Les niveaux d'étagère comptent depuis le bas (1).

export type TypeOuverture = "PORTE_SECTIONNELLE" | "PRODUCTION" | "PLONGE" | "AUTRE";
export type Mur = "N" | "S" | "E" | "O";
export type Ouverture = { type: TypeOuverture; mur: Mur; position: number; largeur: number };

export const OUVERTURES: Record<TypeOuverture, { libelle: string; degagement: number; couleur: string; aide: string }> = {
  PORTE_SECTIONNELLE: { libelle: "Porte sectionnelle (quai de chargement)", degagement: 3, couleur: "#2563eb", aide: "Zone de chargement des camions : 3 m laissés libres devant la porte." },
  PRODUCTION: { libelle: "Accès à la production", degagement: 1.8, couleur: "#16a34a", aide: "Arrivée des chariots de la production : 1,80 m libre." },
  PLONGE: { libelle: "Accès à la plonge", degagement: 1.8, couleur: "#9333ea", aide: "Retour des caisses sales : 1,80 m libre, étagères proches utilisées en dernier." },
  AUTRE: { libelle: "Autre porte / issue de secours", degagement: 1.2, couleur: "#64748b", aide: "1,20 m libre devant la porte." },
};
export const MURS: Record<Mur, string> = { S: "Mur Sud (bas du plan)", N: "Mur Nord (haut du plan)", O: "Mur Ouest (gauche)", E: "Mur Est (droite)" };

export type ConfigLocal = {
  longueur: number; largeur: number; hauteur: number;
  ouvertures: Ouverture[];
  etagereLongueur: number; etagereProfondeur: number; etagereNiveaux: number; etagereHauteur: number;
  largeurAllee: number; caisseLongueur: number;
};

export type Rect = { x0: number; y0: number; x1: number; y1: number };
export type EtagerePlan = {
  numero: number; x: number; y: number; longueur: number; profondeur: number;
  orientation: "H" | "V"; // H : le long de x, V : le long de y
  face: Mur; // côté d'où l'on prend les caisses (vers l'allée)
  niveaux: number; capacite: number; // caisses par niveau
  rangee: number; // rangée (allée) dans le plan
  zone: string; dPorte: number; dProduction: number; dPlonge: number; reserve: boolean;
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const chevauche = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.y0 < b.y1 - 1e-6 && b.y0 < a.y1 - 1e-6;

/** Centre de l'ouverture (sur le mur) et point d'entrée dans le local. */
export function centreOuverture(o: Ouverture, c: Pick<ConfigLocal, "longueur" | "largeur">) {
  const m = o.position + o.largeur / 2;
  switch (o.mur) {
    case "S": return { x: m, y: 0 };
    case "N": return { x: m, y: c.largeur };
    case "O": return { x: 0, y: m };
    default: return { x: c.longueur, y: m };
  }
}

/** Zone laissée libre devant une ouverture. */
export function degagement(o: Ouverture, c: Pick<ConfigLocal, "longueur" | "largeur">): Rect {
  const p = OUVERTURES[o.type]?.degagement ?? 1.2, m = 0.3;
  const a = o.position - m, b = o.position + o.largeur + m;
  switch (o.mur) {
    case "S": return { x0: a, y0: 0, x1: b, y1: p };
    case "N": return { x0: a, y0: c.largeur - p, x1: b, y1: c.largeur };
    case "O": return { x0: 0, y0: a, x1: p, y1: b };
    default: return { x0: c.longueur - p, y0: a, x1: c.longueur, y1: b };
  }
}

/** Point d'entrée dans le local devant l'ouverture (au bout du dégagement). */
function entree(o: Ouverture, c: ConfigLocal) {
  const p = Math.min(OUVERTURES[o.type]?.degagement ?? 1.2, Math.min(c.longueur, c.largeur) / 2);
  const ce = centreOuverture(o, c);
  if (o.mur === "S") return { x: ce.x, y: p };
  if (o.mur === "N") return { x: ce.x, y: c.largeur - p };
  if (o.mur === "O") return { x: p, y: ce.y };
  return { x: c.longueur - p, y: ce.y };
}

/**
 * Allée principale entre la porte sectionnelle et l'accès production : chemin en Z qui emprunte une allée existante
 * (ou en L direct), choisi pour retirer le moins d'étagères possible.
 */
function alleesPrincipales(c: ConfigLocal, modules: Rect[], lignesH: number[], lignesV: number[]): Rect[] {
  const portes = c.ouvertures.filter((o) => o.type === "PORTE_SECTIONNELLE");
  const prods = c.ouvertures.filter((o) => o.type === "PRODUCTION");
  const h = c.largeurAllee / 2;
  const seg = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0: Math.min(x0, x1) - h, y0: Math.min(y0, y1) - h, x1: Math.max(x0, x1) + h, y1: Math.max(y0, y1) + h });
  const cout = (v: Rect[]) => modules.filter((m) => v.some((r) => chevauche(m, r))).length;
  const res: Rect[] = [];
  for (const po of portes) for (const pr of prods) {
    const a = entree(po, c), b = entree(pr, c);
    const chemins: Rect[][] = [
      [seg(a.x, a.y, b.x, a.y), seg(b.x, a.y, b.x, b.y)],
      [seg(a.x, a.y, a.x, b.y), seg(a.x, b.y, b.x, b.y)],
      ...[...lignesH, a.y, b.y].map((y) => [seg(a.x, a.y, a.x, y), seg(a.x, y, b.x, y), seg(b.x, y, b.x, b.y)]),
      ...[...lignesV, a.x, b.x].map((x) => [seg(a.x, a.y, x, a.y), seg(x, a.y, x, b.y), seg(x, b.y, b.x, b.y)]),
    ];
    res.push(...chemins.reduce((m, v) => (cout(v) < cout(m) ? v : m)));
  }
  return res;
}

/**
 * Implantation des étagères : rangées le long des grands murs (dos au mur), îlots dos à dos au centre,
 * allées d'au moins « largeurAllee », allées de bout d'îlot, dégagements devant les portes et allée principale
 * porte sectionnelle → production. Les étagères sont ensuite classées selon leur distance à la porte de chargement.
 */
export function implanterEtageres(c: ConfigLocal): { etageres: EtagerePlan[]; libres: Rect[]; alertes: string[] } {
  const alertes: string[] = [];
  const horizontal = c.longueur >= c.largeur; // rangées le long du plus grand côté
  const Lu = horizontal ? c.longueur : c.largeur, Wv = horizontal ? c.largeur : c.longueur;
  const p = c.etagereProfondeur, a = c.largeurAllee, el = c.etagereLongueur;
  const versMonde = (u0: number, v0: number, u1: number, v1: number): Rect => (horizontal ? { x0: u0, y0: v0, x1: u1, y1: v1 } : { x0: v0, y0: u0, x1: v1, y1: u1 });

  // Bandes (rangées) dans le sens de la largeur
  type Bande = { v0: number; versHaut: boolean; ilot: boolean };
  const bandes: Bande[] = [];
  const centresAllees: number[] = []; // milieu des allées, dans le sens de la largeur
  let k = Math.floor((Wv - 2 * p - a) / (2 * p + a));
  if (2 * p + a <= Wv) {
    k = Math.max(0, k);
    const utilise = 2 * p + k * 2 * p + (k + 1) * a;
    const allee = a + (Wv - utilise) / (k + 1);
    bandes.push({ v0: 0, versHaut: true, ilot: false });
    let v = p + allee;
    centresAllees.push(p + allee / 2);
    for (let i = 0; i < k; i++) { bandes.push({ v0: v, versHaut: false, ilot: true }, { v0: v + p, versHaut: true, ilot: true }); v += 2 * p + allee; centresAllees.push(v - allee / 2); }
    bandes.push({ v0: Wv - p, versHaut: false, ilot: false });
  } else if (p + a <= Wv) {
    bandes.push({ v0: 0, versHaut: true, ilot: false });
  } else alertes.push("Le local est trop étroit pour une rangée d'étagères et une allée.");

  const bruts: { r: Rect; face: Mur; rangee: number }[] = [];
  bandes.forEach((b, i) => {
    const u0 = b.ilot ? a : 0, u1 = b.ilot ? Lu - a : Lu;
    const n = Math.floor((u1 - u0 + 1e-6) / el);
    const debut = u0 + (u1 - u0 - n * el) / 2;
    const face: Mur = horizontal ? (b.versHaut ? "N" : "S") : (b.versHaut ? "E" : "O");
    for (let j = 0; j < n; j++) bruts.push({ r: versMonde(debut + j * el, b.v0, debut + (j + 1) * el, b.v0 + p), face, rangee: i + 1 });
  });

  const interdits = c.ouvertures.map((o) => degagement(o, c));
  const bouts = k > 0 ? [a / 2, Lu - a / 2] : []; // allées de bout d'îlot
  const allees = alleesPrincipales(c, bruts.map((b) => b.r), horizontal ? centresAllees : bouts, horizontal ? bouts : centresAllees);
  const gardes = bruts.filter((b) => !interdits.some((z) => chevauche(b.r, z)) && !allees.some((z) => chevauche(b.r, z)));
  const retirees = bruts.length - gardes.length;
  if (retirees) alertes.push(`${retirees} emplacement(s) d'étagère laissé(s) libre(s) pour les portes et l'allée principale.`);

  const centres = (t: TypeOuverture) => c.ouvertures.filter((o) => o.type === t).map((o) => centreOuverture(o, c));
  const dist = (pt: { x: number; y: number }, t: TypeOuverture) => { const cs = centres(t); return cs.length ? Math.min(...cs.map((q) => Math.abs(q.x - pt.x) + Math.abs(q.y - pt.y))) : Infinity; };
  const capacite = Math.max(1, Math.floor(el / c.caisseLongueur + 1e-6));
  if (!c.ouvertures.some((o) => o.type === "PORTE_SECTIONNELLE")) alertes.push("Aucune porte sectionnelle renseignée : les tournées ne peuvent pas être rapprochées du quai.");

  const etageres: EtagerePlan[] = gardes
    .sort((x, y) => x.rangee - y.rangee || x.r.x0 + x.r.y0 - (y.r.x0 + y.r.y0))
    .map((g, i) => {
      // Point d'accès : milieu de la face, un demi-mètre dans l'allée
      const cx = (g.r.x0 + g.r.x1) / 2, cy = (g.r.y0 + g.r.y1) / 2;
      const acces = { x: g.face === "E" ? g.r.x1 + 0.5 : g.face === "O" ? g.r.x0 - 0.5 : cx, y: g.face === "N" ? g.r.y1 + 0.5 : g.face === "S" ? g.r.y0 - 0.5 : cy };
      const dPorte = dist(acces, "PORTE_SECTIONNELLE"), dProduction = dist(acces, "PRODUCTION"), dPlonge = dist(acces, "PLONGE");
      const reserve = dPlonge < 3;
      const zone = reserve ? "Près de la plonge" : dPorte <= 6 ? "Près du quai" : dProduction <= 6 ? "Près de la production" : "Centre";
      return {
        numero: i + 1, x: r2(g.r.x0), y: r2(g.r.y0), longueur: el, profondeur: p, orientation: horizontal ? "H" : "V", face: g.face,
        niveaux: c.etagereNiveaux, capacite, rangee: g.rangee, zone,
        dPorte: Number.isFinite(dPorte) ? r2(dPorte) : 999, dProduction: Number.isFinite(dProduction) ? r2(dProduction) : 999, dPlonge: Number.isFinite(dPlonge) ? r2(dPlonge) : 999, reserve,
      } satisfies EtagerePlan;
    });
  return { etageres, libres: [...interdits, ...allees], alertes };
}

// ---------------------------------------------------------------------------
// Répartition des clients
// ---------------------------------------------------------------------------
export type Cellule = { niveau: number; debut: number; nb: number; etagere?: number }; // etagere : client sur plusieurs étagères voisines
export type ClientAllot = { id: number; nom: string; caisses: number; tourneeId: number | null; ordreTournee: number };
export type TourneeAllot = { id: number; nom: string; heureArrivee: string | null };
export type Place = { etagere: number; cellules: Cellule[] };

/** Nombre de caisses d'un client : agrément (berceaux) ou couverts / couverts par caisse. */
export const caissesPour = (convives: number, parCaisse: number) => Math.max(1, Math.ceil(Math.max(0, convives) / Math.max(1, parCaisse)));

/** Grille d'occupation : [étagère][niveau-1][position] = id client ou 0. */
export class Grille {
  occ = new Map<number, number[][]>();
  constructor(public etageres: EtagerePlan[]) {
    for (const e of etageres) this.occ.set(e.numero, Array.from({ length: e.niveaux }, () => Array(e.capacite).fill(0)));
  }
  poser(id: number, p: Place) { for (const c of p.cellules) { const g = this.occ.get(c.etagere ?? p.etagere)!; for (let i = 0; i < c.nb; i++) g[c.niveau - 1][c.debut + i] = id; } }
  vide(numero: number) { return this.occ.get(numero)!.every((n) => n.every((x) => !x)); }
  retirer(id: number) { for (const g of this.occ.values()) for (const n of g) for (let i = 0; i < n.length; i++) if (n[i] === id) n[i] = 0; }
  libres() { let s = 0; for (const g of this.occ.values()) for (const n of g) s += n.filter((x) => !x).length; return s; }
  /** Première place libre pour n caisses : niveau le plus bas d'abord, puis étagères dans l'ordre donné. */
  chercher(n: number, ordre: EtagerePlan[], niveauMin = 1): Place | null {
    if (ordre.length && n > Math.max(...ordre.map((e) => e.capacite * e.niveaux))) return this.chercherPlusieurs(n, ordre);
    const maxNiv = Math.max(0, ...ordre.map((e) => e.niveaux));
    for (let niv = niveauMin; niv <= maxNiv; niv++) {
      for (const e of ordre) {
        if (niv > e.niveaux) continue;
        const g = this.occ.get(e.numero)!;
        if (n <= e.capacite) {
          const lv = g[niv - 1];
          for (let d = 0; d + n <= e.capacite; d++) if (lv.slice(d, d + n).every((x) => !x)) return { etagere: e.numero, cellules: [{ niveau: niv, debut: d, nb: n }] };
        } else {
          // Gros client : plusieurs niveaux entiers superposés sur la même étagère
          const k = Math.ceil(n / e.capacite);
          if (niv + k - 1 > e.niveaux) continue;
          // Niveaux pleins superposés ; le dernier niveau n'a besoin que du reste (le bout libre sert à un petit client)
          const reste0 = n - (k - 1) * e.capacite;
          let ok = true;
          for (let j = 0; j < k && ok; j++) ok = (j < k - 1 ? g[niv - 1 + j] : g[niv - 1 + j].slice(0, reste0)).every((x) => !x);
          if (!ok) continue;
          const cellules: Cellule[] = [];
          let reste = n;
          for (let j = 0; j < k; j++) { const nb = Math.min(e.capacite, reste); cellules.push({ niveau: niv + j, debut: 0, nb }); reste -= nb; }
          return { etagere: e.numero, cellules };
        }
      }
    }
    return null;
  }
  /** Très gros client (plus d'une étagère) : étagères vides voisines de la même rangée, remplies niveau par niveau depuis le bas. */
  chercherPlusieurs(n: number, ordre: EtagerePlan[]): Place | null {
    const triees = [...ordre].sort((a, b) => a.numero - b.numero);
    const permis = new Set(ordre.map((e) => e.numero));
    for (const debut of ordre) {
      const groupe: EtagerePlan[] = [];
      let cap = 0;
      for (const e of triees.filter((x) => x.numero >= debut.numero)) {
        const prec = groupe[groupe.length - 1];
        if (!permis.has(e.numero) || !this.vide(e.numero) || (prec && (e.numero !== prec.numero + 1 || e.rangee !== prec.rangee))) break;
        groupe.push(e); cap += e.capacite * e.niveaux;
        if (cap >= n) break;
      }
      if (cap < n) continue;
      const cellules: Cellule[] = [];
      let reste = n;
      const maxNiv = Math.max(...groupe.map((e) => e.niveaux));
      for (let niv = 1; niv <= maxNiv && reste > 0; niv++) for (const e of groupe) {
        if (niv > e.niveaux || reste <= 0) continue;
        const nb = Math.min(e.capacite, reste);
        cellules.push({ niveau: niv, debut: 0, nb, etagere: e.numero }); reste -= nb;
      }
      return { etagere: groupe[0].numero, cellules };
    }
    return null;
  }
}

export const niveauBas = (p: Place) => Math.min(...p.cellules.map((c) => c.niveau));
const minutes = (h: string | null) => (h && /^\d{2}:\d{2}$/.test(h) ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3)) : 24 * 60);

/** Ordre de préférence des étagères : quai d'abord quand on organise par tournée, numéro sinon ; zone plonge en dernier. */
export function ordreEtageres(etageres: EtagerePlan[], parTournee: boolean) {
  return [...etageres].sort((a, b) => Number(a.reserve) - Number(b.reserve) || (parTournee ? a.dPorte - b.dPorte : 0) || a.numero - b.numero);
}

/**
 * Répartition complète. Les plus gros clients (en caisses) sont posés d'abord, au niveau le plus bas libre :
 * gros clients en bas, micro-crèches et petits clients en haut.
 * Option par tournée : chaque tournée reçoit un bloc d'étagères, les tournées dont le chauffeur arrive le plus tôt au plus près du quai.
 */
export function repartir(etageres: EtagerePlan[], clients: ClientAllot[], tournees: TourneeAllot[], parTournee: boolean) {
  const grille = new Grille(etageres);
  const places = new Map<number, Place>();
  const zones = new Map<number, number[]>(); // tournée → numéros d'étagères
  const nonPlaces: ClientAllot[] = [];
  const tri = (l: ClientAllot[]) => [...l].sort((a, b) => b.caisses - a.caisses || a.nom.localeCompare(b.nom));
  const poser = (cl: ClientAllot, ordre: EtagerePlan[]) => {
    const p = grille.chercher(cl.caisses, ordre);
    if (p) { grille.poser(cl.id, p); places.set(cl.id, p); return true; }
    return false;
  };

  if (!parTournee) {
    const ordre = ordreEtageres(etageres, false);
    for (const cl of tri(clients)) if (!poser(cl, ordre)) nonPlaces.push(cl);
    return { places, zones, nonPlaces, grille };
  }

  let dispo = ordreEtageres(etageres, true);
  const ordreT = [...tournees].sort((a, b) => minutes(a.heureArrivee) - minutes(b.heureArrivee) || a.nom.localeCompare(b.nom));
  const restants: ClientAllot[] = [];
  for (const t of ordreT) {
    const siens = tri(clients.filter((c) => c.tourneeId === t.id));
    if (!siens.length) continue;
    const besoin = siens.reduce((s, c) => s + c.caisses, 0) * 1.15;
    const bloc: EtagerePlan[] = [];
    let cap = 0;
    while (dispo.length && cap < besoin) { const e = dispo.shift()!; bloc.push(e); cap += e.capacite * e.niveaux; }
    // Un très gros client peut demander une étagère entière de plus
    for (const cl of siens) {
      // On n'agrandit le bloc que si le client peut tenir quelque part
      if (!grille.chercher(cl.caisses, [...bloc, ...dispo])) { restants.push(cl); continue; }
      while (!poser(cl, bloc) && dispo.length) bloc.push(dispo.shift()!);
      if (!places.has(cl.id)) restants.push(cl);
    }
    zones.set(t.id, bloc.map((e) => e.numero));
  }
  const sansTournee = clients.filter((c) => !c.tourneeId || !tournees.some((t) => t.id === c.tourneeId));
  for (const cl of tri([...sansTournee, ...restants])) if (!poser(cl, ordreEtageres(etageres, true))) nonPlaces.push(cl);
  return { places, zones, nonPlaces, grille };
}

// ---------------------------------------------------------------------------
// Nouvelle ouverture : où placer la crèche, faut-il déplacer un client plus petit ?
// ---------------------------------------------------------------------------
export type Deplacement = { clientId: number; nom: string; caisses: number; de: Place; vers: Place };
export type Proposition = {
  type: "DIRECT" | "DEPLACEMENT" | "REORGANISATION" | "IMPOSSIBLE";
  place: Place | null; deplacements: Deplacement[]; explications: string[]; manque: number;
};

export const libellePlace = (p: Place | null) => {
  if (!p) return "—";
  const niv = [...new Set(p.cellules.map((c) => c.niveau))].sort((a, b) => a - b);
  const ets = [...new Set(p.cellules.map((c) => c.etagere ?? p.etagere))];
  if (ets.length > 1) return `Étagères E${ets[0]} à E${ets[ets.length - 1]} · niveau ${niv[0]} à ${niv[niv.length - 1]}`;
  return `Étagère E${p.etagere} · niveau ${niv.length > 1 ? `${niv[0]} à ${niv[niv.length - 1]}` : niv[0]}`;
};

export function proposerPlacement(
  etageres: EtagerePlan[], placesActuelles: Map<number, Place>, clients: ClientAllot[], nouveau: ClientAllot,
  zones: Map<number, number[]>, tournees: TourneeAllot[], parTournee: boolean,
): Proposition {
  const parId = new Map(clients.map((c) => [c.id, c]));
  const grille = new Grille(etageres);
  for (const [id, p] of placesActuelles) if (id !== nouveau.id) grille.poser(id, p);
  const zone = parTournee && nouveau.tourneeId ? new Set(zones.get(nouveau.tourneeId) ?? []) : null;
  const tous = ordreEtageres(etageres, parTournee);
  const candidates = zone?.size ? [...tous.filter((e) => zone.has(e.numero)), ...tous.filter((e) => !zone.has(e.numero))] : tous;
  const explications: string[] = [];
  const nomZone = zone?.size ? ` (bloc de la tournée : ${[...zone].map((n) => `E${n}`).join(", ")})` : "";

  // Dans le bloc de la tournée d'abord (même plus haut), ailleurs seulement si le bloc est plein
  const direct = (zone?.size ? grille.chercher(nouveau.caisses, candidates.filter((e) => zone.has(e.numero))) : null) ?? grille.chercher(nouveau.caisses, candidates);
  const dansZone = (p: Place | null) => !zone?.size || (p && zone.has(p.etagere));
  // Clients plus petits placés plus bas que la place libre trouvée : la règle « gros en bas » serait cassée
  const plusPetitsPlusBas = [...placesActuelles.entries()]
    .filter(([id]) => id !== nouveau.id)
    .map(([id, p]) => ({ c: parId.get(id), p }))
    .filter((x): x is { c: ClientAllot; p: Place } => !!x.c && x.c.caisses < nouveau.caisses && (!zone?.size || zone.has(x.p.etagere)))
    .filter((x) => !direct || niveauBas(x.p) < niveauBas(direct))
    .sort((a, b) => niveauBas(a.p) - niveauBas(b.p) || a.c.caisses - b.c.caisses);

  if (direct && dansZone(direct) && !plusPetitsPlusBas.length) {
    explications.push(`Place libre trouvée au niveau ${niveauBas(direct)}${nomZone} : aucun client plus petit n'est placé plus bas, la règle « gros en bas, petits en haut » est respectée.`);
    return { type: "DIRECT", place: direct, deplacements: [], explications, manque: 0 };
  }

  // Échange : on libère la place d'un client plus petit, qui remonte sur une place libre plus haute
  for (const { c, p } of plusPetitsPlusBas) {
    const essai = new Grille(etageres);
    for (const [id, q] of placesActuelles) if (id !== nouveau.id && id !== c.id) essai.poser(id, q);
    const e = etageres.find((x) => x.numero === p.etagere)!;
    const pourNouveau = essai.chercher(nouveau.caisses, [e], niveauBas(p));
    if (!pourNouveau || niveauBas(pourNouveau) > niveauBas(p)) continue;
    essai.poser(nouveau.id, pourNouveau);
    const zoneC = parTournee && c.tourneeId ? new Set(zones.get(c.tourneeId) ?? []) : null;
    const ordreC = zoneC?.size ? [...tous.filter((x) => zoneC.has(x.numero)), ...tous.filter((x) => !zoneC.has(x.numero))] : tous;
    const versC = essai.chercher(c.caisses, ordreC, niveauBas(p));
    if (!versC) continue;
    const gain = direct ? niveauBas(direct) - niveauBas(pourNouveau) : null;
    explications.push(direct
      ? `Une place libre existe (${libellePlace(direct)}), mais « ${c.nom} » (${c.caisses} caisse(s)) est plus petit que la nouvelle ouverture (${nouveau.caisses} caisse(s)) et occupe le niveau ${niveauBas(p)}.`
      : `Aucune place libre ne suffit pour ${nouveau.caisses} caisse(s) d'un seul tenant${nomZone}.`);
    explications.push(`Proposition : remonter « ${c.nom} » vers ${libellePlace(versC)} et installer la nouvelle ouverture à sa place (${libellePlace(pourNouveau)})${gain ? `, soit ${gain} niveau(x) plus bas` : ""}.`);
    return { type: "DEPLACEMENT", place: pourNouveau, deplacements: [{ clientId: c.id, nom: c.nom, caisses: c.caisses, de: p, vers: versC }], explications, manque: 0 };
  }

  if (direct) {
    explications.push(`Place libre au niveau ${niveauBas(direct)}${dansZone(direct) ? nomZone : " (hors du bloc de sa tournée, faute de place dans le bloc)"}. Aucun échange avec un client plus petit n'est possible sans casser une autre place.`);
    return { type: "DIRECT", place: direct, deplacements: [], explications, manque: 0 };
  }

  // Plus de place d'un seul tenant : réorganisation complète simulée
  const libres = grille.libres();
  const sim = repartir(etageres, [...clients.filter((c) => c.id !== nouveau.id), nouveau], tournees, parTournee);
  if (!sim.nonPlaces.length) {
    const deplacements: Deplacement[] = [];
    for (const [id, p] of placesActuelles) {
      const q = sim.places.get(id), c = parId.get(id);
      if (q && c && id !== nouveau.id && JSON.stringify(q) !== JSON.stringify(p)) deplacements.push({ clientId: id, nom: c.nom, caisses: c.caisses, de: p, vers: q });
    }
    explications.push(`Il reste ${libres} case(s) libre(s), mais pas ${nouveau.caisses} d'un seul tenant. Une réorganisation complète permet de tout placer en déplaçant ${deplacements.length} client(s).`);
    return { type: "REORGANISATION", place: sim.places.get(nouveau.id) ?? null, deplacements, explications, manque: 0 };
  }
  const manque = sim.nonPlaces.reduce((s, c) => s + c.caisses, 0);
  explications.push(`Le local est plein : il manque environ ${manque} caisse(s) de place. Ajoutez des étagères (ou un niveau) dans le paramétrage du local.`);
  return { type: "IMPOSSIBLE", place: null, deplacements: [], explications, manque };
}
