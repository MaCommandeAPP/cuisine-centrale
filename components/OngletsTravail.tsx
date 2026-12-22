"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { trouverPage, type EspaceApps } from "@/lib/apps";

// Onglets de travail en haut de l'écran (ordinateur et tablette) : un onglet par app ouverte, après l'accueil.
// Chaque onglet garde sa dernière adresse : on passe d'une app à l'autre sans perdre sa place, et on les ferme quand on veut.
// Les onglets sont propres à chaque espace (administration, chaque code de gestion…) et à chaque fenêtre du navigateur.
// Un menu sans apps (espace éditeur) garde un onglet par page.
type Onglet = { id: string; href: string; titre: string };
type Etat = { onglets: Onglet[]; actif: string | null };

const MAX = 12;
const VIDE: Etat = { onglets: [], actif: null };
const cle = (contexte: string) => `onglets-apps:${contexte}`;
const adresse = () => `${location.pathname}${location.search}`;

function lire(contexte: string): Etat {
  try {
    const e = JSON.parse(sessionStorage.getItem(cle(contexte)) ?? "") as Etat;
    if (Array.isArray(e.onglets)) return e;
  } catch {}
  return VIDE;
}

/** Onglet de la page affichée : son app, ou à défaut le lien actif du menu. null : l'accueil, ou une page hors des apps. */
function ongletIci(espace: EspaceApps | null, chemin: string): Onglet | null {
  if (espace) {
    const app = chemin === espace.accueil ? null : trouverPage(espace.apps, chemin)?.app;
    return app ? { id: app.cle, href: adresse(), titre: app.titre } : null;
  }
  const a = document.querySelector<HTMLAnchorElement>("nav.menu a.lien.actif");
  return a ? { id: a.getAttribute("href") ?? "", href: adresse(), titre: (a.textContent ?? "").trim() } : null;
}

export default function OngletsTravail({ chemin, espace }: { chemin: string; espace: EspaceApps | null }) {
  const router = useRouter();
  const [contexte, setContexte] = useState("");
  const [etat, setEtat] = useState<Etat>(VIDE);

  // À chaque page affichée : ouvre l'onglet de son app, ou met à jour son adresse
  useEffect(() => {
    const t = setTimeout(() => {
      const ctx = espace?.contexte ?? document.querySelector("nav.menu[data-contexte]")?.getAttribute("data-contexte") ?? "";
      const ici = ongletIci(espace, chemin);
      let onglets = lire(ctx).onglets;
      // App retirée depuis (droit ou module fermé) : son onglet disparaît
      if (espace) onglets = onglets.filter((o) => espace.apps.some((a) => a.cle === o.id));
      if (ici) onglets = onglets.some((o) => o.id === ici.id) ? onglets.map((o) => (o.id === ici.id ? ici : o)) : [...onglets, ici];
      // Pas plus de MAX onglets : on ferme les plus anciens (jamais l'actif)
      while (onglets.length > MAX) onglets = onglets.filter((o) => o !== onglets.find((x) => x.id !== ici?.id));
      const suivant = { onglets, actif: ici?.id ?? null };
      sessionStorage.setItem(cle(ctx), JSON.stringify(suivant));
      setContexte(ctx);
      setEtat(suivant);
    }, 60);
    return () => clearTimeout(t);
  }, [chemin, espace]);

  // Garde dans l'onglet actif les changements d'adresse sans changement de page (filtres, dates…)
  const figer = () => etat.onglets.map((o) => (o.id === etat.actif && o.href.split("?")[0] === location.pathname ? { ...o, href: adresse() } : o));
  const enregistrer = (s: Etat) => { sessionStorage.setItem(cle(contexte), JSON.stringify(s)); setEtat(s); };
  const aller = (href: string, s: Etat) => { enregistrer(s); router.push(href); };

  const fermer = (o: Onglet) => {
    const i = etat.onglets.findIndex((x) => x.id === o.id);
    const reste = figer().filter((x) => x.id !== o.id);
    if (o.id !== etat.actif) return enregistrer({ ...etat, onglets: reste });
    const voisin = reste[Math.min(i, reste.length - 1)];
    if (voisin) aller(voisin.href, { onglets: reste, actif: voisin.id });
    else if (espace) aller(espace.accueil, { onglets: reste, actif: null });
  };

  if (!espace && etat.onglets.length === 0) return null;
  const surAccueil = !!espace && chemin === espace.accueil;
  const clic = (e: React.MouseEvent, suite: () => void) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); suite(); };
  return (
    <div className="onglets-travail no-print" role="tablist" aria-label={espace ? "Apps ouvertes" : "Pages ouvertes"}>
      {espace && (
        <div role="tab" aria-selected={surAccueil} className={`onglet-travail onglet-accueil${surAccueil ? " actif" : ""}`}>
          <a href={espace.accueil} onClick={(e) => clic(e, () => { if (!surAccueil) aller(espace.accueil, { onglets: figer(), actif: null }); })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>
            Accueil
          </a>
        </div>
      )}
      {etat.onglets.map((o) => (
        <div key={o.id} role="tab" aria-selected={o.id === etat.actif} className={`onglet-travail${o.id === etat.actif ? " actif" : ""}`}
          onMouseDown={(e) => { if (e.button === 1) { e.preventDefault(); fermer(o); } }}>
          <a href={o.href} title={o.titre} onClick={(e) => clic(e, () => { if (o.id !== etat.actif) aller(o.href, { onglets: figer(), actif: o.id }); })}>{o.titre}</a>
          {(espace || etat.onglets.length > 1) && (
            <button type="button" aria-label={`Fermer l'onglet ${o.titre}`} title="Fermer" onClick={() => fermer(o)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
