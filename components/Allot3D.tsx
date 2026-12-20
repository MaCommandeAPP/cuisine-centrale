"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Vue 3D du local d'allotissement : étagères, caisses de chaque client, portes.
// Dessin maison sur <canvas> (projection orthographique, tri des faces du fond vers l'avant) : aucune bibliothèque à installer.

export type Etagere3D = { numero: number; x: number; y: number; longueur: number; profondeur: number; orientation: "H" | "V"; face: string; niveaux: number; capacite: number; zoneCouleur: string | null; zoneNom: string | null };
export type Bloc3D = { clientId: number; etagere: number; niveau: number; debut: number; nb: number; couleur: string; numero: number; nom: string; detail: string; etat: "normal" | "rouge" | "orange" };
export type Ouverture3D = { mur: string; position: number; largeur: number; couleur: string; libelle: string; degagement: { x0: number; y0: number; x1: number; y1: number } };

type V3 = [number, number, number]; // x (longueur), y (largeur), z (hauteur)
type Face = { pts: V3[]; couleur: string; ombre: number; contour?: string; bloc?: Bloc3D; texte?: string; profondeur: number };

const eclaircir = (hex: string, f: number) => {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(f >= 1 ? v + (255 - v) * (f - 1) : v * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

export default function Allot3D({ local, etageres, blocs, ouvertures, hauteurEtagere, surligne }: {
  local: { longueur: number; largeur: number; hauteur: number };
  etageres: Etagere3D[]; blocs: Bloc3D[]; ouvertures: Ouverture3D[]; hauteurEtagere: number; surligne?: number | null;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const boite = useRef<HTMLDivElement>(null);
  const [vue, setVue] = useState({ lacet: -0.6, tangage: 0.62, zoom: 1 });
  const [choix, setChoix] = useState<Bloc3D | null>(() => blocs.find((b) => b.clientId === surligne) ?? null);
  const [survol, setSurvol] = useState<{ b: Bloc3D; x: number; y: number } | null>(null);
  const [taille, setTaille] = useState({ l: 900, h: 560 });
  const glisse = useRef<{ x: number; y: number; lacet: number; tangage: number; bouge: boolean } | null>(null);
  const cibles = useRef<{ poly: [number, number][]; bloc: Bloc3D }[]>([]);

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTaille({ l: el.clientWidth, h: Math.max(380, Math.min(680, Math.round(el.clientWidth * 0.62))) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const dessiner = useCallback(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = taille.l * dpr; cv.height = taille.h * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, taille.l, taille.h);
    const { lacet, tangage, zoom } = vue;
    const cx = local.longueur / 2, cy = local.largeur / 2;
    const cl = Math.cos(lacet), sl = Math.sin(lacet), ct = Math.cos(tangage), st = Math.sin(tangage);
    const diag = Math.hypot(local.longueur, local.largeur);
    const echelle = (Math.min(taille.l, taille.h * 1.4) / (diag * 1.08)) * zoom;
    // Vue : rotation autour de la verticale (lacet) puis inclinaison (tangage)
    const proj = ([x, y, z]: V3) => {
      const a = (x - cx) * cl - (y - cy) * sl;
      const b = (x - cx) * sl + (y - cy) * cl; // vers le spectateur quand b augmente
      return { sx: taille.l / 2 + a * echelle, sy: taille.h * 0.56 - (z * ct - b * st) * echelle, d: b * ct + z * st };
    };
    const versSpectateur = ([nx, ny, nz]: V3) => ((nx * sl + ny * cl) * ct + nz * st);
    const faces: Face[] = [];
    const ajouterBoite = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, couleur: string, opt: { bloc?: Bloc3D; texte?: string; faceTexte?: string; contour?: string } = {}) => {
      const p = (x: number, y: number, z: number): V3 => [x, y, z];
      const defs: [V3[], V3, number, string][] = [
        [[p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)], [0, 0, 1], 1.08, "haut"],
        [[p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)], [0, -1, 0], 0.86, "S"],
        [[p(x1, y1, z0), p(x0, y1, z0), p(x0, y1, z1), p(x1, y1, z1)], [0, 1, 0], 0.92, "N"],
        [[p(x0, y1, z0), p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1)], [-1, 0, 0], 0.78, "O"],
        [[p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)], [1, 0, 0], 0.72, "E"],
      ];
      for (const [pts, n, ombre, nom] of defs) {
        if (versSpectateur(n) <= 0.001) continue;
        const d = pts.reduce((s, q) => s + proj(q).d, 0) / 4;
        faces.push({ pts, couleur, ombre, bloc: opt.bloc, contour: opt.contour, texte: nom === opt.faceTexte ? opt.texte : undefined, profondeur: d });
      }
    };

    // Sol, dégagements et portes
    const sol: V3[] = [[0, 0, 0], [local.longueur, 0, 0], [local.longueur, local.largeur, 0], [0, local.largeur, 0]];
    const poly = (pts: V3[], fill: string, stroke?: string, epais = 1) => {
      ctx.beginPath();
      pts.forEach((q, i) => { const s = proj(q); if (i) ctx.lineTo(s.sx, s.sy); else ctx.moveTo(s.sx, s.sy); });
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = epais; ctx.stroke(); }
    };
    poly(sol, "#eef2f5", "#94a3b8", 1.5);
    // Quadrillage tous les mètres
    ctx.strokeStyle = "rgba(148,163,184,.25)"; ctx.lineWidth = 0.6;
    for (let x = 1; x < local.longueur; x++) { const a = proj([x, 0, 0]), b = proj([x, local.largeur, 0]); ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
    for (let y = 1; y < local.largeur; y++) { const a = proj([0, y, 0]), b = proj([local.longueur, y, 0]); ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke(); }
    for (const o of ouvertures) {
      const z = o.degagement;
      poly([[Math.max(0, z.x0), Math.max(0, z.y0), 0], [Math.min(local.longueur, z.x1), Math.max(0, z.y0), 0], [Math.min(local.longueur, z.x1), Math.min(local.largeur, z.y1), 0], [Math.max(0, z.x0), Math.min(local.largeur, z.y1), 0]], o.couleur + "22", o.couleur + "66");
    }
    // Murs bas (repère) et ouvertures en couleur
    const hm = Math.min(local.hauteur, 0.25);
    const murs: [V3, V3][] = [[[0, 0, 0], [local.longueur, 0, 0]], [[local.longueur, 0, 0], [local.longueur, local.largeur, 0]], [[local.longueur, local.largeur, 0], [0, local.largeur, 0]], [[0, local.largeur, 0], [0, 0, 0]]];
    for (const [a, b] of murs) poly([a, b, [b[0], b[1], hm], [a[0], a[1], hm]], "rgba(100,116,139,.18)", "#64748b");
    for (const o of ouvertures) {
      const seg: [V3, V3] = o.mur === "S" ? [[o.position, 0, 0], [o.position + o.largeur, 0, 0]] : o.mur === "N" ? [[o.position, local.largeur, 0], [o.position + o.largeur, local.largeur, 0]] : o.mur === "O" ? [[0, o.position, 0], [0, o.position + o.largeur, 0]] : [[local.longueur, o.position, 0], [local.longueur, o.position + o.largeur, 0]];
      const h = Math.min(local.hauteur, 2.2);
      poly([seg[0], seg[1], [seg[1][0], seg[1][1], h], [seg[0][0], seg[0][1], h]], o.couleur + "40", o.couleur, 2);
      const m = proj([(seg[0][0] + seg[1][0]) / 2, (seg[0][1] + seg[1][1]) / 2, h + 0.15]);
      ctx.font = "600 11px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = o.couleur; ctx.fillText(o.libelle, m.sx, m.sy);
    }

    // Étagères (montants, tablettes) et caisses
    const parNumero = new Map(etageres.map((e) => [e.numero, e]));
    for (const e of etageres) {
      const L = e.orientation === "H" ? e.longueur : e.profondeur, P = e.orientation === "H" ? e.profondeur : e.longueur;
      const x0 = e.x, y0 = e.y, x1 = e.x + L, y1 = e.y + P;
      const metal = e.zoneCouleur ? eclaircir(e.zoneCouleur, 1.55) : "#cbd5e1";
      const t = 0.045;
      for (const [ax, ay] of [[x0, y0], [x1 - t, y0], [x0, y1 - t], [x1 - t, y1 - t]]) ajouterBoite(ax, ay, 0, ax + t, ay + t, hauteurEtagere, "#64748b");
      const pas = hauteurEtagere / e.niveaux;
      for (let n = 0; n < e.niveaux; n++) ajouterBoite(x0, y0, 0.08 + n * pas, x1, y1, 0.08 + n * pas + 0.03, metal, { contour: "rgba(71,85,105,.5)" });
      // Numéro de l'étagère au sol, côté allée
      const fx = e.face === "E" ? x1 + 0.25 : e.face === "O" ? x0 - 0.25 : (x0 + x1) / 2;
      const fy = e.face === "N" ? y1 + 0.25 : e.face === "S" ? y0 - 0.25 : (y0 + y1) / 2;
      faces.push({ pts: [[fx, fy, 0.01]], couleur: "", ombre: 1, texte: `E${e.numero}`, profondeur: proj([fx, fy, 0]).d - 0.01 });
    }
    for (const b of blocs) {
      const e = parNumero.get(b.etagere);
      if (!e) continue;
      const pas = hauteurEtagere / e.niveaux;
      const z0 = 0.08 + (b.niveau - 1) * pas + 0.03, z1 = z0 + pas * 0.72;
      const u0 = (b.debut / e.capacite) * e.longueur + 0.03, u1 = ((b.debut + b.nb) / e.capacite) * e.longueur - 0.03;
      const marge = e.profondeur * 0.08;
      let x0, y0, x1, y1;
      if (e.orientation === "H") { x0 = e.x + u0; x1 = e.x + u1; y0 = e.y + marge; y1 = e.y + e.profondeur - marge; }
      else { y0 = e.y + u0; y1 = e.y + u1; x0 = e.x + marge; x1 = e.x + e.profondeur - marge; }
      const couleur = b.etat === "rouge" ? "#dc2626" : b.etat === "orange" ? "#f59e0b" : b.couleur;
      const actif = choix?.clientId === b.clientId;
      ajouterBoite(x0, y0, z0, x1, y1, z1, actif ? eclaircir(couleur, 1.25) : couleur, { bloc: b, texte: String(b.numero), faceTexte: e.face, contour: actif ? "#0f172a" : "rgba(15,23,42,.35)" });
    }

    faces.sort((a, b) => a.profondeur - b.profondeur);
    const nouvellesCibles: { poly: [number, number][]; bloc: Bloc3D }[] = [];
    for (const f of faces) {
      if (f.pts.length === 1) { // étiquette au sol
        const s = proj(f.pts[0]);
        ctx.font = "700 11px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#334155"; ctx.fillText(f.texte!, s.sx, s.sy + 4);
        continue;
      }
      const pts = f.pts.map(proj);
      ctx.beginPath();
      pts.forEach((s, i) => (i ? ctx.lineTo(s.sx, s.sy) : ctx.moveTo(s.sx, s.sy)));
      ctx.closePath();
      ctx.fillStyle = f.couleur.startsWith("#") ? eclaircir(f.couleur, f.ombre) : f.couleur;
      ctx.fill();
      if (f.contour) { ctx.strokeStyle = f.contour; ctx.lineWidth = 0.8; ctx.stroke(); }
      if (f.bloc) nouvellesCibles.push({ poly: pts.map((s) => [s.sx, s.sy]), bloc: f.bloc });
      if (f.texte) {
        const cxp = pts.reduce((s, q) => s + q.sx, 0) / 4, cyp = pts.reduce((s, q) => s + q.sy, 0) / 4;
        const larg = Math.max(...pts.map((q) => q.sx)) - Math.min(...pts.map((q) => q.sx));
        const haut = Math.max(...pts.map((q) => q.sy)) - Math.min(...pts.map((q) => q.sy));
        if (larg > 14 && haut > 9) {
          ctx.font = `700 ${Math.max(8, Math.min(13, haut * 0.6))}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillStyle = "#fff"; ctx.fillText(f.texte, cxp, cyp); ctx.textBaseline = "alphabetic";
        }
      }
    }
    cibles.current = nouvellesCibles;
    // Boussole
    const n0 = proj([cx, cy, 0]), n1 = proj([cx, cy + 1, 0]);
    const ang = Math.atan2(n1.sy - n0.sy, n1.sx - n0.sx);
    ctx.save(); ctx.translate(36, 36); ctx.rotate(ang + Math.PI / 2);
    ctx.fillStyle = "#0f172a"; ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(6, 6); ctx.lineTo(0, 2); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
    ctx.restore(); ctx.font = "700 11px system-ui"; ctx.textAlign = "center"; ctx.fillStyle = "#0f172a"; ctx.fillText("N", 36, 66);
  }, [vue, taille, local, etageres, blocs, ouvertures, hauteurEtagere, choix]);

  useEffect(() => { dessiner(); }, [dessiner]);

  const trouver = (x: number, y: number) => {
    const dans = (p: [number, number][]) => {
      let c = false;
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c;
      return c;
    };
    for (let i = cibles.current.length - 1; i >= 0; i--) if (dans(cibles.current[i].poly)) return cibles.current[i].bloc;
    return null;
  };
  const pos = (e: React.PointerEvent | React.WheelEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  return (
    <div className="allot-3d" ref={boite}>
      <div className="allot-3d-outils">
        <button type="button" className="second petit-bouton" onClick={() => setVue({ lacet: -0.6, tangage: 0.62, zoom: 1 })}>Vue 3D</button>
        <button type="button" className="second petit-bouton" onClick={() => setVue((v) => ({ ...v, lacet: 0, tangage: Math.PI / 2 - 0.001 }))}>Vue de dessus</button>
        <button type="button" className="second petit-bouton" onClick={() => setVue((v) => ({ ...v, lacet: 0, tangage: 0.12 }))}>Face (côté sud)</button>
        <button type="button" className="second petit-bouton" onClick={() => setVue((v) => ({ ...v, zoom: Math.min(4, v.zoom * 1.25) }))}>＋</button>
        <button type="button" className="second petit-bouton" onClick={() => setVue((v) => ({ ...v, zoom: Math.max(0.4, v.zoom / 1.25) }))}>－</button>
        <span className="muted">Glissez pour tourner, molette pour zoomer, cliquez sur une caisse.</span>
      </div>
      <canvas
        ref={ref}
        style={{ width: taille.l, height: taille.h, touchAction: "none", cursor: glisse.current ? "grabbing" : survol ? "pointer" : "grab" }}
        onPointerDown={(e) => { (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId); glisse.current = { x: e.clientX, y: e.clientY, lacet: vue.lacet, tangage: vue.tangage, bouge: false }; }}
        onPointerMove={(e) => {
          const g = glisse.current;
          if (g) {
            const dx = e.clientX - g.x, dy = e.clientY - g.y;
            if (Math.abs(dx) + Math.abs(dy) > 3) g.bouge = true;
            if (g.bouge) setVue((v) => ({ ...v, lacet: g.lacet + dx * 0.008, tangage: Math.max(0.05, Math.min(Math.PI / 2 - 0.001, g.tangage + dy * 0.006)) }));
            return;
          }
          const p = pos(e); const b = trouver(p.x, p.y);
          setSurvol(b ? { b, ...p } : null);
        }}
        onPointerUp={(e) => { const g = glisse.current; glisse.current = null; if (g && !g.bouge) { const p = pos(e); setChoix(trouver(p.x, p.y)); } }}
        onPointerLeave={() => setSurvol(null)}
        onWheel={(e) => { e.preventDefault(); setVue((v) => ({ ...v, zoom: Math.max(0.4, Math.min(4, v.zoom * (e.deltaY < 0 ? 1.1 : 0.9))) })); }}
      />
      {survol && !glisse.current && <div className="allot-bulle" style={{ left: survol.x + 14, top: survol.y + 10 }}><strong>n° {survol.b.numero} · {survol.b.nom}</strong><br />{survol.b.detail}</div>}
      {choix && (
        <div className={`allot-choix${choix.etat === "rouge" ? " rouge" : ""}`}>
          <strong>n° {choix.numero} · {choix.nom}</strong> <span className="muted">{choix.detail}</span>
          {choix.etat === "rouge" && <span className="badge rouge">À contrôler en fin d&apos;allotissement</span>}
          {choix.etat === "orange" && <span className="badge orange">Client à recontrôler</span>}
          <button type="button" className="lien-bouton" onClick={() => setChoix(null)}>Fermer</button>
        </div>
      )}
    </div>
  );
}
