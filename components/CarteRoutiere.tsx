"use client";

// Carte routière des tournées : fond OpenStreetMap, tracés routiers réels (OSRM, avec ou sans péage),
// stations-service avec leurs prix (prix-carburants.gouv.fr) et bornes de recharge (OpenStreetMap) le long des trajets.
// Tout est chargé par le navigateur : sans connexion Internet, la carte garde les arrêts et des tracés à vol d'oiseau.
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";

type Pt = { lat: number; lon: number };
export type TourneeCarte = { nom: string; couleur: string; sansPeage?: boolean; energie?: string | null; etapes: (Pt & { nom: string; info?: string; livre?: boolean })[] };
export type CamionCarte = Pt & { nom: string; couleur: string; depuis: string; alerte?: boolean };
type Prix = { carburant: string; prix: number; maj: string | undefined };
type Station = Pt & { nom: string; adresse: string; prix: Prix[]; automate?: boolean };
type Borne = Pt & { nom: string; details: string[] };

const DISTANCE_MAX_KM = 1.2; // stations et bornes à moins de 1,2 km du trajet
const CARBURANTS: Record<string, string> = { gazole: "Gazole", sp95: "SP95", e10: "SP95-E10", sp98: "SP98", e85: "E85", gplc: "GPLc" };

// Distance (km) d'un point à une polyligne, en projection locale
function distanceAuTrajet(p: Pt, ligne: Pt[]) {
  const k = Math.cos((p.lat * Math.PI) / 180) * 111.32, m = 110.57;
  let min = Infinity;
  for (let i = 0; i < ligne.length - 1; i++) {
    const ax = (ligne[i].lon - p.lon) * k, ay = (ligne[i].lat - p.lat) * m;
    const bx = (ligne[i + 1].lon - p.lon) * k, by = (ligne[i + 1].lat - p.lat) * m;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    min = Math.min(min, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return min;
}
const echantillon = (l: Pt[], max: number) => (l.length <= max ? l : l.filter((_, i) => i % Math.ceil(l.length / max) === 0).concat(l[l.length - 1]));
const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const euros = (n: number) => `${n.toLocaleString("fr-FR", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} €`;

// Serveurs Overpass (OpenStreetMap) : le principal limite les requêtes simultanées, d'où une file d'attente et des serveurs de secours
const SERVEURS_OVERPASS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter", "https://overpass.private.coffee/api/interpreter"];
let fileOverpass: Promise<unknown> = Promise.resolve();
async function overpass(lignes: Pt[][], filtre: string) {
  const parts = lignes.map((l) => `nwr[${filtre}](around:${DISTANCE_MAX_KM * 1000},${echantillon(l, 80).map((p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`).join(",")});`).join("");
  const corps = "data=" + encodeURIComponent(`[out:json][timeout:40];(${parts});out center tags;`);
  const appel = async () => {
    let derniere: unknown = null;
    for (const [n, url] of [...SERVEURS_OVERPASS, SERVEURS_OVERPASS[0]].entries()) {
      try {
        if (n) await new Promise((r) => setTimeout(r, 1500));
        const r = await fetch(url, { method: "POST", body: corps, headers: { "Content-Type": "application/x-www-form-urlencoded" } });
        if (!r.ok) throw new Error(String(r.status));
        return (await r.json()) as { elements: { lat?: number; lon?: number; center?: Pt; tags?: Record<string, string> }[] };
      } catch (e) { derniere = e; }
    }
    throw derniere;
  };
  const suite = fileOverpass.then(appel, appel);
  fileOverpass = suite.catch(() => null);
  const j = await suite;
  return j.elements.map((e) => ({ lat: e.lat ?? e.center?.lat, lon: e.lon ?? e.center?.lon, tags: e.tags ?? {} })).filter((e): e is Pt & { tags: Record<string, string> } => e.lat !== undefined && e.lon !== undefined);
}

// Stations : liste officielle des prix (data.economie.gouv.fr), complétée par le nom des stations dans OpenStreetMap
async function chercherStations(lignes: Pt[][]): Promise<Station[]> {
  const tous = lignes.flat();
  const [s, n] = [Math.min(...tous.map((p) => p.lat)) - 0.02, Math.max(...tous.map((p) => p.lat)) + 0.02];
  const [w, e] = [Math.min(...tous.map((p) => p.lon)) - 0.03, Math.max(...tous.map((p) => p.lon)) + 0.03];
  const [osm, officielles] = await Promise.all([
    overpass(lignes, '"amenity"="fuel"').catch(() => [] as Awaited<ReturnType<typeof overpass>>),
    (async () => {
      const res: Record<string, unknown>[] = [];
      for (let page = 0; page < 6; page++) {
        const url = `https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records?where=${encodeURIComponent(`in_bbox(geom,${s},${w},${n},${e})`)}&limit=100&offset=${page * 100}`;
        const r = await fetch(url);
        if (!r.ok) break;
        const j = (await r.json()) as { results?: Record<string, unknown>[] };
        res.push(...(j.results ?? []));
        if ((j.results ?? []).length < 100) break;
      }
      return res;
    })().catch(() => [] as Record<string, unknown>[]),
  ]);
  const proches = (p: Pt) => lignes.some((l) => distanceAuTrajet(p, l) <= DISTANCE_MAX_KM);
  const nomOsm = (p: Pt) => {
    let best: { d: number; nom: string } | null = null;
    for (const o of osm) {
      const d = distanceAuTrajet(p, [o, o]);
      if (d < 0.15 && (!best || d < best.d)) best = { d, nom: o.tags.name || o.tags.brand || "" };
    }
    return best?.nom || "";
  };
  const stations: Station[] = [];
  for (const r of officielles) {
    const g = r.geom as { lat?: number; lon?: number } | undefined;
    let lat = Number(g?.lat ?? r.latitude), lon = Number(g?.lon ?? r.longitude);
    if (Math.abs(lat) > 90) { lat /= 100000; lon /= 100000; }
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || !proches({ lat, lon })) continue;
    const prix = Object.entries(r)
      .map(([k, v]): Prix | null => { const m = /^(\w+)_prix$/.exec(k); return m && typeof v === "number" && v > 0 ? { carburant: CARBURANTS[m[1]] ?? m[1], prix: v > 10 ? v / 1000 : v, maj: typeof r[`${m[1]}_maj`] === "string" ? String(r[`${m[1]}_maj`]).slice(0, 10) : undefined } : null; })
      .filter((x): x is Prix => !!x)
      .sort((a, b) => Object.values(CARBURANTS).indexOf(a.carburant) - Object.values(CARBURANTS).indexOf(b.carburant));
    stations.push({ lat, lon, nom: nomOsm({ lat, lon }) || "Station-service", adresse: [r.adresse, r.cp, r.ville].filter(Boolean).join(" "), prix, automate: r.horaires_automate_24_24 === "Oui" });
  }
  if (!stations.length) // service des prix indisponible : stations OpenStreetMap seules
    for (const o of osm) if (proches(o)) stations.push({ lat: o.lat, lon: o.lon, nom: o.tags.name || o.tags.brand || "Station-service", adresse: [o.tags["addr:street"], o.tags["addr:city"]].filter(Boolean).join(", "), prix: [] });
  return stations;
}

async function chercherBornes(lignes: Pt[][]): Promise<Borne[]> {
  const els = await overpass(lignes, '"amenity"="charging_station"');
  return els.filter((b) => lignes.some((l) => distanceAuTrajet(b, l) <= DISTANCE_MAX_KM)).map((b) => {
    const t = b.tags;
    const prises = [["socket:type2_combo", "Combo CCS"], ["socket:type2", "Type 2"], ["socket:chademo", "CHAdeMO"], ["socket:typee", "Prise domestique"]]
      .filter(([k]) => t[k] && t[k] !== "no").map(([k, l]) => `${l}${/^\d+$/.test(t[k]) ? ` × ${t[k]}` : ""}${t[`${k}:output`] ? ` (${t[`${k}:output`]})` : ""}`);
    const details = [
      t.operator && `Opérateur : ${t.operator}`,
      t.capacity && `${t.capacity} point(s) de charge`,
      prises.length ? `Prises : ${prises.join(", ")}` : "",
      t["charging_station:output"] && `Puissance : ${t["charging_station:output"]}`,
      t.opening_hours && `Horaires : ${t.opening_hours === "24/7" ? "24 h/24" : t.opening_hours}`,
      t.fee === "no" ? "Gratuite" : t.fee === "yes" ? "Payante" : "",
      t.access && t.access !== "yes" && t.access !== "public" ? `Accès : ${t.access}` : "",
    ].filter(Boolean) as string[];
    return { lat: b.lat, lon: b.lon, nom: t.name || t.network || t.operator || "Borne de recharge", details };
  });
}

// suivi : numéro de la tournée du jour suivie en direct depuis le téléphone du chauffeur (position affichée et envoyée à la cuisine)
// camions : dernières positions connues des camions (vue cuisine)
export default function CarteRoutiere({ cuisine, tournees, hauteur = 460, stationsParDefaut = false, bornesParDefaut = false, suivi = null, camions = [] }: { cuisine: Pt; tournees: TourneeCarte[]; hauteur?: number; stationsParDefaut?: boolean; bornesParDefaut?: boolean; suivi?: number | null; camions?: CamionCarte[] }) {
  const div = useRef<HTMLDivElement>(null);
  const carte = useRef<{ L: typeof Leaflet; map: Leaflet.Map; couches: Leaflet.LayerGroup; stations: Leaflet.LayerGroup; bornes: Leaflet.LayerGroup } | null>(null);
  const [traces, setTraces] = useState<Pt[][] | null>(null);
  const [routier, setRoutier] = useState<"attente" | "ok" | "estime">("attente");
  const [voirStations, setVoirStations] = useState(stationsParDefaut);
  const [voirBornes, setVoirBornes] = useState(bornesParDefaut);
  const [infoStations, setInfoStations] = useState("");
  const [infoBornes, setInfoBornes] = useState("");
  const cle = JSON.stringify([cuisine, tournees, camions]);
  const [moi, setMoi] = useState<Pt | null>(null);
  const [gps, setGps] = useState("");
  const repereMoi = useRef<Leaflet.Marker | null>(null);

  // Création de la carte (une fois)
  useEffect(() => {
    let annule = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (annule || !div.current || carte.current) return;
      const map = L.map(div.current, { scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      carte.current = { L, map, couches: L.layerGroup().addTo(map), stations: L.layerGroup().addTo(map), bornes: L.layerGroup().addTo(map) };
      map.on("focus", () => map.scrollWheelZoom.enable());
      map.on("blur", () => map.scrollWheelZoom.disable());
      setTraces(null);
      dessiner();
    })();
    return () => { annule = true; carte.current?.map.remove(); carte.current = null; repereMoi.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arrêts et tracés (à chaque changement de tournées)
  function dessiner() {
    const c = carte.current;
    if (!c) return;
    const { L, map, couches } = c;
    couches.clearLayers();
    const icone = (html: string, classe: string, taille = 24) => L.divIcon({ html, className: classe, iconSize: [taille, taille], iconAnchor: [taille / 2, taille / 2] });
    const limites = L.latLngBounds([[cuisine.lat, cuisine.lon]]);
    const lignes: Pt[][] = tournees.map((t) => [cuisine, ...t.etapes, cuisine]);
    const droites = lignes.map((l, i) => L.polyline(l.map((p) => [p.lat, p.lon]), { color: tournees[i].couleur, weight: 3, opacity: 0.7, dashArray: "6 6" }).addTo(couches));
    tournees.forEach((t) => t.etapes.forEach((e, i) => {
      limites.extend([e.lat, e.lon]);
      L.marker([e.lat, e.lon], { icon: icone(`<span style="background:${e.livre ? "#94a3b8" : t.couleur}">${e.livre ? "✓" : i + 1}</span>`, `repere-arret${e.livre ? " livre" : ""}`), title: `${t.nom} · arrêt ${i + 1} : ${e.nom}${e.livre ? " (livré)" : ""}` })
        .bindPopup(`<strong>${echapper(e.nom)}</strong><br>${echapper(t.nom)} · arrêt ${i + 1}${e.info ? `<br>${echapper(e.info)}` : ""}`).addTo(couches);
    }));
    for (const c of camions) {
      limites.extend([c.lat, c.lon]);
      L.marker([c.lat, c.lon], { icon: icone(`<span style="border-color:${c.couleur}">🚚</span>`, `repere-camion${c.alerte ? " alerte" : ""}`, 30), title: `${c.nom} · position à ${c.depuis}`, zIndexOffset: 2000 })
        .bindPopup(`<strong>${echapper(c.nom)}</strong><br>Position envoyée à ${echapper(c.depuis)}${c.alerte ? "<br><strong>Problème signalé</strong>" : ""}`).addTo(couches);
    }
    L.marker([cuisine.lat, cuisine.lon], { icon: icone("<span>C</span>", "repere-cuisine", 28), title: "Cuisine centrale", zIndexOffset: 1000 }).bindPopup("<strong>Cuisine centrale</strong><br>Départ et retour des tournées").addTo(couches);
    map.fitBounds(limites, { padding: [30, 30] });
    setRoutier("attente");
    // Tracés routiers réels (serveur public OSRM, données OpenStreetMap)
    Promise.all(lignes.map(async (l, i) => {
      const coords = l.map((p) => `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson${tournees[i].sansPeage ? "&exclude=toll" : ""}`);
      const j = (await r.json()) as { code: string; routes?: { geometry: { coordinates: [number, number][] } }[] };
      if (j.code !== "Ok" || !j.routes?.length) throw new Error(j.code);
      return j.routes[0].geometry.coordinates.map(([lon, lat]) => ({ lat, lon }));
    }).map((p) => p.catch(() => null))).then((res) => {
      if (carte.current !== c) return;
      const finales = res.map((g, i) => {
        if (!g) return lignes[i];
        couches.removeLayer(droites[i]);
        L.polyline(g.map((p) => [p.lat, p.lon]), { color: tournees[i].couleur, weight: 4, opacity: 0.85 }).bindTooltip(tournees[i].nom + (tournees[i].sansPeage ? " (sans péage)" : ""), { sticky: true }).addTo(couches);
        return g;
      });
      setRoutier(res.every(Boolean) ? "ok" : "estime");
      setTraces(finales);
    });
  }
  useEffect(() => { if (carte.current) { setTraces(null); dessiner(); } }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stations-service le long des trajets
  useEffect(() => {
    const c = carte.current;
    if (!c) return;
    c.stations.clearLayers();
    if (!voirStations || !traces) { setInfoStations(voirStations ? "Calcul des trajets…" : ""); return; }
    let annule = false;
    setInfoStations("Recherche des stations…");
    chercherStations(traces).then((st) => {
      if (annule) return;
      const gazole = st.map((s) => ({ s, p: s.prix.find((x) => x.carburant === "Gazole")?.prix })).filter((x) => x.p).sort((a, b) => a.p! - b.p!);
      const moinsChere = gazole[0]?.s;
      for (const s of st) {
        const html = `<strong>${echapper(s.nom)}</strong>${s.adresse ? `<br>${echapper(s.adresse)}` : ""}${s.automate ? "<br>Automate 24 h/24" : ""}` +
          (s.prix.length ? `<table class="prix-carburants">${s.prix.map((p) => `<tr><td>${echapper(p.carburant)}</td><td>${euros(p.prix)}</td>${p.maj ? `<td>${p.maj.split("-").reverse().join("/")}</td>` : ""}</tr>`).join("")}</table>` : "<br><em>Prix non disponibles</em>");
        c.L.marker([s.lat, s.lon], { icon: c.L.divIcon({ html: "<span>⛽</span>", className: `repere-station${s === moinsChere ? " moins-chere" : ""}`, iconSize: [24, 24], iconAnchor: [12, 12] }), title: s.nom }).bindPopup(html).addTo(c.stations);
      }
      setInfoStations(st.length ? `${st.length} station(s) à moins de ${String(DISTANCE_MAX_KM).replace(".", ",")} km du trajet${moinsChere ? ` · gazole le moins cher : ${euros(gazole[0].p!)} (${moinsChere.nom}${moinsChere.adresse ? `, ${moinsChere.adresse}` : ""})` : ""}` : "Aucune station trouvée près du trajet (ou recherche impossible sans Internet).");
    }).catch(() => !annule && setInfoStations("Recherche des stations impossible (connexion Internet ?)."));
    return () => { annule = true; };
  }, [voirStations, traces]);

  // Bornes de recharge le long des trajets
  useEffect(() => {
    const c = carte.current;
    if (!c) return;
    c.bornes.clearLayers();
    if (!voirBornes || !traces) { setInfoBornes(voirBornes ? "Calcul des trajets…" : ""); return; }
    let annule = false;
    setInfoBornes("Recherche des bornes…");
    chercherBornes(traces).then((bs) => {
      if (annule) return;
      for (const b of bs) c.L.marker([b.lat, b.lon], { icon: c.L.divIcon({ html: "<span>⚡</span>", className: "repere-borne", iconSize: [24, 24], iconAnchor: [12, 12] }), title: b.nom })
        .bindPopup(`<strong>${echapper(b.nom)}</strong>${b.details.map((d) => `<br>${echapper(d)}`).join("")}`).addTo(c.bornes);
      setInfoBornes(bs.length ? `${bs.length} borne(s) de recharge à moins de ${String(DISTANCE_MAX_KM).replace(".", ",")} km du trajet` : "Aucune borne trouvée près du trajet (ou recherche impossible sans Internet).");
    }).catch(() => !annule && setInfoBornes("Recherche des bornes impossible (connexion Internet ?)."));
    return () => { annule = true; };
  }, [voirBornes, traces]);

  // Suivi en direct (téléphone du chauffeur) : position affichée sur la carte et envoyée à la cuisine toutes les minutes
  useEffect(() => {
    if (!suivi || typeof navigator === "undefined" || !navigator.geolocation) return;
    let dernierEnvoi = 0;
    const id = navigator.geolocation.watchPosition((p) => {
      const pos = { lat: p.coords.latitude, lon: p.coords.longitude };
      setMoi(pos); setGps("");
      if (Date.now() - dernierEnvoi > 60000) {
        dernierEnvoi = Date.now();
        fetch("/chauffeur/position", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tourneeJourId: suivi, ...pos }) }).catch(() => {});
      }
    }, () => setGps("Position GPS indisponible : autorisez la localisation pour ce site."), { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [suivi]);
  useEffect(() => {
    const c = carte.current;
    if (!c || !moi) return;
    if (!repereMoi.current) repereMoi.current = c.L.marker([moi.lat, moi.lon], { icon: c.L.divIcon({ html: "<span>🚚</span>", className: "repere-camion moi", iconSize: [30, 30], iconAnchor: [15, 15] }), title: "Ma position", zIndexOffset: 2000 }).addTo(c.map);
    else repereMoi.current.setLatLng([moi.lat, moi.lon]);
  }, [moi]);

  return (
    <figure className="carte-routiere">
      <div className="carte-options">
        <label className="coche"><input type="checkbox" checked={voirStations} onChange={(e) => setVoirStations(e.target.checked)} /> ⛽ Stations-service et prix</label>
        <label className="coche"><input type="checkbox" checked={voirBornes} onChange={(e) => setVoirBornes(e.target.checked)} /> ⚡ Bornes de recharge</label>
        {suivi && moi && <button type="button" className="second petit-bouton" onClick={() => carte.current?.map.setView([moi.lat, moi.lon], 15)}>Me centrer</button>}
        {gps && <span className="texte-alerte">{gps}</span>}
        <span className="muted">{routier === "attente" ? "Calcul des itinéraires…" : routier === "ok" ? "Itinéraires routiers réels" : "Tracés en pointillés : itinéraire routier indisponible (connexion Internet ?)"}</span>
      </div>
      <div ref={div} className="carte-fond" style={{ height: hauteur }} role="region" aria-label="Carte des tournées" tabIndex={0} />
      <figcaption className="legende-tournees">
        <span><i className="carre-cuisine" /> Cuisine</span>
        {tournees.map((t) => <span key={t.nom}><i style={{ background: t.couleur }} /> {t.nom}{t.sansPeage ? " · sans péage" : ""}</span>)}
        {infoStations && <span className="info-carte">{infoStations}</span>}
        {infoBornes && <span className="info-carte">{infoBornes}</span>}
      </figcaption>
    </figure>
  );
}
