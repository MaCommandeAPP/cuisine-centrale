"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

// Onglets de travail en haut de l'écran (ordinateur et tablette) :
// chaque page ouverte depuis le menu latéral s'ouvre dans un onglet, qui garde sa dernière adresse.
// On passe d'un onglet à l'autre sans perdre sa place, et on les ferme quand on veut.
// Les onglets sont propres à chaque espace (administration, chaque code de gestion…) et à chaque fenêtre du navigateur.
type Onglet = { id: string; racine: string; href: string; titre: string };
type Etat = { onglets: Onglet[]; actif: string | null };

const MAX = 12;
const cle = (contexte: string) => `onglets-travail:${contexte}`;
const adresse = () => `${location.pathname}${location.search}`;
const nouvelId = () => Math.random().toString(36).slice(2, 9);

function lire(contexte: string): Etat {
  try {
    const e = JSON.parse(sessionStorage.getItem(cle(contexte)) ?? "") as Etat;
    if (Array.isArray(e.onglets)) return e;
  } catch {}
  return { onglets: [], actif: null };
}

/** Lien du menu qui correspond à la page affichée (le plus long qui la contient). */
function lienDuMenu(chemin: string): HTMLAnchorElement | null {
  const actif = document.querySelector<HTMLAnchorElement>("nav.menu a.lien.actif");
  if (actif) return actif;
  let meilleur: HTMLAnchorElement | null = null;
  document.querySelectorAll<HTMLAnchorElement>("nav.menu a.lien").forEach((a) => {
    const h = a.getAttribute("href") ?? "";
    if (h && h !== "/" && (chemin === h || chemin.startsWith(`${h}/`)) && h.length > (meilleur?.getAttribute("href")?.length ?? 0)) meilleur = a;
  });
  return meilleur;
}

function titrePage(chemin: string) {
  const a = lienDuMenu(chemin);
  return (a?.textContent ?? "").trim() || document.querySelector("main h1, main h2")?.textContent?.trim() || "Page";
}

export default function OngletsTravail({ chemin }: { chemin: string }) {
  const router = useRouter();
  const [contexte, setContexte] = useState("");
  const [etat, setEtat] = useState<Etat>({ onglets: [], actif: null });
  // Origine de la prochaine navigation : un lien du menu (nouvel onglet) ou un onglet choisi
  const origine = useRef<{ type: "menu"; racine: string } | { type: "onglet"; id: string } | null>(null);

  // Un clic dans le menu latéral ouvre (ou retrouve) l'onglet de cette page
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>("nav.menu a.lien");
      const href = a?.getAttribute("href");
      if (a && href && a.target !== "_blank") origine.current = { type: "menu", racine: href };
    };
    document.addEventListener("click", clic, true);
    return () => document.removeEventListener("click", clic, true);
  }, []);

  // À chaque page affichée : met à jour l'onglet actif, ou en ouvre un nouveau
  useEffect(() => {
    const t = setTimeout(() => {
      const ctx = document.querySelector("nav.menu[data-contexte]")?.getAttribute("data-contexte") ?? "";
      setContexte(ctx);
      const e = lire(ctx);
      const ici = adresse();
      const titre = titrePage(location.pathname);
      const o = origine.current;
      origine.current = null;
      let onglets = [...e.onglets];
      let actif = e.actif;
      const maj = (id: string) => { onglets = onglets.map((x) => (x.id === id ? { ...x, href: ici, titre } : x)); actif = id; };
      if (o?.type === "onglet" && onglets.some((x) => x.id === o.id)) maj(o.id);
      else if (o?.type === "menu") {
        const deja = onglets.find((x) => x.racine === o.racine);
        if (deja) maj(deja.id);
        else {
          const id = nouvelId();
          onglets.push({ id, racine: o.racine, href: ici, titre });
          actif = id;
        }
      } else {
        // Navigation dans la page (lien, formulaire, retour arrière) : l'onglet actif suit
        const existant = onglets.find((x) => x.href === ici);
        if (existant) maj(existant.id);
        else if (actif && onglets.some((x) => x.id === actif)) maj(actif);
        else {
          const id = nouvelId();
          onglets.push({ id, racine: lienDuMenu(location.pathname)?.getAttribute("href") ?? location.pathname, href: ici, titre });
          actif = id;
        }
      }
      // Pas plus de MAX onglets : on ferme les plus anciens (jamais l'actif)
      while (onglets.length > MAX) {
        const i = onglets.findIndex((x) => x.id !== actif);
        onglets.splice(i, 1);
      }
      const suivant = { onglets, actif };
      sessionStorage.setItem(cle(ctx), JSON.stringify(suivant));
      setEtat(suivant);
    }, 60);
    return () => clearTimeout(t);
  }, [chemin]);

  const enregistrer = (s: Etat) => { sessionStorage.setItem(cle(contexte), JSON.stringify(s)); setEtat(s); };
  // Garde dans l'onglet actif les changements d'adresse sans changement de page (filtres, dates…)
  const figer = (): Etat => ({
    ...etat,
    onglets: etat.onglets.map((x) => (x.id === etat.actif && x.href.split("?")[0] === location.pathname ? { ...x, href: adresse() } : x)),
  });

  const choisir = (o: Onglet) => {
    if (o.id === etat.actif) return;
    origine.current = { type: "onglet", id: o.id };
    enregistrer({ ...figer(), actif: o.id });
    router.push(o.href);
  };

  const fermer = (o: Onglet) => {
    const i = etat.onglets.findIndex((x) => x.id === o.id);
    const reste = figer().onglets.filter((x) => x.id !== o.id);
    if (o.id !== etat.actif) return enregistrer({ ...etat, onglets: reste });
    const voisin = reste[Math.min(i, reste.length - 1)];
    enregistrer({ onglets: reste, actif: voisin?.id ?? null });
    if (voisin) { origine.current = { type: "onglet", id: voisin.id }; router.push(voisin.href); }
  };

  if (etat.onglets.length === 0) return null;
  return (
    <div className="onglets-travail no-print" role="tablist" aria-label="Pages ouvertes">
      {etat.onglets.map((o) => (
        <div key={o.id} role="tab" aria-selected={o.id === etat.actif} className={`onglet-travail${o.id === etat.actif ? " actif" : ""}`}
          onMouseDown={(e) => { if (e.button === 1) { e.preventDefault(); fermer(o); } }}>
          <a href={o.href} title={o.titre} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); choisir(o); }}>{o.titre}</a>
          {etat.onglets.length > 1 && (
            <button type="button" aria-label={`Fermer l'onglet ${o.titre}`} title="Fermer" onClick={() => fermer(o)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
