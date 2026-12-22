"use client";

import { useEffect } from "react";
import { choisirAffichage, colonnes } from "@/lib/tableaux-mobiles";

// Tableaux trop larges pour l'écran, dans toutes les pages (posé une fois dans app/layout.tsx).
// Téléphone : chaque ligne devient une fiche, avec le nom de la colonne au-dessus de chaque valeur.
// Tablette, et grilles de chiffres : le tableau défile de côté, première colonne figée (les lignes à remplir restent en fiches).
// Un tableau peut imposer le défilement avec data-tableau="defile". Mise en forme : app/globals.css.
const CONTROLES = "input:not([type=hidden]), select, textarea, button, a.bouton, summary";
const CHAMPS = "input:not([type=hidden], [type=checkbox], [type=radio]), select, textarea";
const DOCUMENTS = ".feuille-menu, .planche-etiquettes";
const DEFILENT = "[data-tableau=defile], .liste-condi, .grille-saisie, .feuille-route table, .bon-livraison table";
// Pas innerWidth : il grandit quand la page déborde
const ecran = () => document.documentElement.clientWidth;

function largeurDisponible(t: HTMLTableElement) {
  const parent = t.parentElement!, s = getComputedStyle(parent);
  const dedans = parent.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  // Un parent peut s'être élargi avec son tableau : la place restante à l'écran fait foi
  return Math.min(dedans, ecran() - parent.getBoundingClientRect().left - parseFloat(s.paddingLeft));
}

function poser(e: HTMLElement, nom: string, valeur: string | null) {
  if (valeur === null) { if (e.hasAttribute(nom)) e.removeAttribute(nom); }
  else if (e.getAttribute(nom) !== valeur) e.setAttribute(nom, valeur);
}

function etiqueter(t: HTMLTableElement) {
  const titres = t.tHead?.rows[0] ? colonnes(Array.from(t.tHead.rows[0].cells, (c) => ({ texte: (c.textContent ?? "").trim(), largeur: c.colSpan }))) : [];
  for (const corps of [...Array.from(t.tBodies), ...(t.tFoot ? [t.tFoot] : [])]) for (const ligne of Array.from(corps.rows)) {
    let i = 0, titre = false;
    for (const c of Array.from(ligne.cells)) {
      const texte = (c.textContent ?? "").trim(), controles = c.querySelectorAll(CONTROLES);
      const coche = controles.length === 1 && !texte && controles[0].matches("[type=checkbox]") && i === 0;
      const vide = !controles.length && !c.querySelector("img, svg") && /^[—–-]?$/.test(texte);
      const estTitre: boolean = !titre && !vide && !coche && !controles.length;
      // La fiche a au plus un titre : la première cellule de texte, si aucun champ ne la précède
      if (!vide && !coche) titre = true;
      poser(c, "data-label", c.colSpan === 1 && !estTitre && titres[i] ? titres[i] : null);
      poser(c, "data-role", vide ? "vide" : coche ? "coche" : estTitre ? "titre" : c.colSpan > 1 || controles.length > 1 || texte.length > 34 && !c.querySelector("select") ? "large" : null);
      i += c.colSpan;
    }
  }
}

function adapter(remesurer: boolean) {
  const largeur = ecran();
  for (const t of Array.from(document.querySelectorAll<HTMLTableElement>("main table"))) {
    if (t.closest(DOCUMENTS)) continue;
    if (remesurer) { poser(t, "data-mobile", null); poser(t, "data-fige", null); }
    if (!t.dataset.mobile && t.offsetWidth) {
      const mode = choisirAffichage({
        ecran: largeur, depasse: t.offsetWidth > largeurDisponible(t) + 1,
        impose: t.matches(DEFILENT),
        fusionne: (t.tHead?.rows.length ?? 0) > 1 || !!t.querySelector("[rowspan]:not([rowspan='1'])"),
        chiffres: t.matches(".table-gestion:not(.table-consolidee)") && !t.tBodies[0]?.querySelector(CONTROLES),
        saisie: (t.tBodies[0]?.rows[0]?.querySelectorAll(CHAMPS).length ?? 0) >= 4,
      });
      if (mode === "defile") {
        const premiere = t.tBodies[0]?.rows[0]?.cells[0];
        if (premiere && !premiere.querySelector(CONTROLES) && premiere.offsetWidth < largeur * 0.45) poser(t, "data-fige", "");
      }
      if (mode) poser(t, "data-mobile", mode);
    }
    if (t.dataset.mobile === "fiches") etiqueter(t);
  }
}

export default function TableauxMobiles() {
  useEffect(() => {
    let prevu = 0, remesurer = false, largeur = ecran();
    const demander = (tout: boolean) => {
      remesurer ||= tout;
      if (!prevu) prevu = requestAnimationFrame(() => { prevu = 0; const r = remesurer; remesurer = false; adapter(r); });
    };
    const page = new MutationObserver(() => demander(false));
    page.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["open", "hidden"] });
    // Le clavier et la barre d'adresse changent la hauteur : seule la largeur compte
    const taille = () => { if (ecran() !== largeur) { largeur = ecran(); demander(true); } };
    window.addEventListener("resize", taille);
    document.fonts?.ready.then(() => demander(true));
    demander(false);
    return () => { page.disconnect(); window.removeEventListener("resize", taille); cancelAnimationFrame(prevu); };
  }, []);
  return null;
}
