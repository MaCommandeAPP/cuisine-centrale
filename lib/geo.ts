// Géolocalisation des adresses et temps de trajet entre points
export type Point = { lat: number; lon: number };

// Base Adresse Nationale (service public gratuit, adresses françaises) : https://adresse.data.gouv.fr
export async function geocoder(adresse: string): Promise<(Point & { libelle: string; score: number }) | null> {
  const q = adresse.trim();
  if (q.length < 5) return null;
  try {
    const r = await fetch(`https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&limit=1`, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!r.ok) return null;
    const j = (await r.json()) as { features?: { geometry: { coordinates: [number, number] }; properties: { label: string; score: number } }[] };
    const f = j.features?.[0];
    if (!f || f.properties.score < 0.4) return null;
    return { lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], libelle: f.properties.label, score: f.properties.score };
  } catch {
    return null;
  }
}

// Distance à vol d'oiseau (km)
export function distanceKm(a: Point, b: Point) {
  const r = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export const FACTEUR_ROUTE = 1.3; // la route est en moyenne 30 % plus longue que le vol d'oiseau
// Sans péage : détours par les routes nationales et départementales, vitesse moyenne plus faible
export const FACTEUR_ROUTE_SANS_PEAGE = 1.4;
export const VITESSE_SANS_PEAGE = 0.85;

export type Matrice = { minutes: number[][]; km: number[][]; source: "ESTIMATION" | "OSRM" };

// Estimation sans Internet : distance routière ≈ vol d'oiseau × 1,3, à la vitesse moyenne réglée (+ 3 min de manœuvre)
export function matriceEstimee(points: Point[], vitesse: number, sansPeage = false): Matrice {
  const facteur = sansPeage ? FACTEUR_ROUTE_SANS_PEAGE : FACTEUR_ROUTE;
  if (sansPeage) vitesse = vitesse * VITESSE_SANS_PEAGE;
  const km = points.map((a) => points.map((b) => (a === b ? 0 : distanceKm(a, b) * facteur)));
  const minutes = km.map((l, i) => l.map((d, k) => (i === k ? 0 : Math.round((d / Math.max(10, vitesse)) * 60 + 3))));
  return { minutes, km, source: "ESTIMATION" };
}

// Itinéraires routiers réels (serveur public OSRM, données OpenStreetMap). Repli sur l'estimation en cas d'échec.
const cache = new Map<string, Matrice>();
export async function matriceTrajets(points: Point[], routage: string, vitesse: number, sansPeage = false): Promise<Matrice> {
  if (routage !== "OSRM" || points.length < 2 || points.length > 90) return matriceEstimee(points, vitesse, sansPeage);
  const coords = points.map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  const cle = `${sansPeage ? "sp:" : ""}${coords}`;
  const deja = cache.get(cle);
  if (deja) return deja;
  try {
    // exclude=toll : le profil voiture d'OSRM sait écarter les routes à péage
    const r = await fetch(`https://router.project-osrm.org/table/v1/driving/${coords}?annotations=duration,distance${sansPeage ? "&exclude=toll" : ""}`, { signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    const j = (await r.json()) as { code: string; durations: (number | null)[][]; distances: (number | null)[][] };
    if (j.code !== "Ok") throw new Error(j.code);
    const est = matriceEstimee(points, vitesse, sansPeage);
    const m: Matrice = {
      minutes: j.durations.map((l, i) => l.map((s, k) => (i === k ? 0 : s === null ? est.minutes[i][k] : Math.round(s / 60 + 2)))),
      km: j.distances.map((l, i) => l.map((d, k) => (i === k ? 0 : d === null ? est.km[i][k] : d / 1000))),
      source: "OSRM",
    };
    cache.set(cle, m);
    return m;
  } catch {
    return matriceEstimee(points, vitesse, sansPeage);
  }
}

// Liens de navigation pour le téléphone du chauffeur
export const lienNavigation = (p: Point | null, adresse: string | null) =>
  p ? `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}&travelmode=driving` : `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(adresse ?? "")}&travelmode=driving`;
export const lienWaze = (p: Point | null, adresse: string | null) =>
  p ? `https://waze.com/ul?ll=${p.lat},${p.lon}&navigate=yes` : `https://waze.com/ul?q=${encodeURIComponent(adresse ?? "")}&navigate=yes`;
export function lienItineraire(depart: Point | null, etapes: Point[]) {
  if (!depart || !etapes.length) return null;
  const f = (p: Point) => `${p.lat},${p.lon}`;
  const pts = etapes.slice(0, 9); // Google Maps accepte 9 étapes intermédiaires
  return `https://www.google.com/maps/dir/?api=1&origin=${f(depart)}&destination=${f(depart)}&waypoints=${pts.map(f).join("|")}&travelmode=driving`;
}
