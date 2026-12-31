"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { estAccueil, trouverPage, type EspaceApps } from "@/lib/apps";
import Icone from "./Icone";

// Première ligne d'onglets (ordinateur et tablette) : l'accueil, puis un onglet par app ouverte.
// Chaque onglet garde sa dernière adresse : on passe d'une app à l'autre sans perdre sa place, et on les ferme quand on veut.
// Les onglets sont propres à chaque espace (administration, chaque code de gestion…) et à chaque fenêtre du navigateur.
type Onglet = { id: string; href: string };
type Etat = { onglets: Onglet[]; actif: string | null };

const MAX = 12;
const cle = (contexte: string) => `onglets-apps:${contexte}`;
const adresse = () => `${location.pathname}${location.search}`;

function lire(contexte: string): Onglet[] {
  try {
    const e = JSON.parse(sessionStorage.getItem(cle(contexte)) ?? "") as Etat;
    if (Array.isArray(e.onglets)) return e.onglets;
  } catch {}
  return [];
}
/** App de la page affichée. null : l'accueil, ou une page hors des apps. */
const appIci = (espace: EspaceApps, chemin: string) => (estAccueil(espace, chemin) ? null : trouverPage(espace.apps, chemin)?.app.cle ?? null);

export default function OngletsTravail({ chemin, espace }: { chemin: string; espace: EspaceApps }) {
  const router = useRouter();
  const liste = useRef<HTMLDivElement>(null);
  // Premier affichage (serveur) : l'app de la page ; les autres onglets sont relus dans le navigateur
  const [etat, setEtat] = useState<Etat>(() => { const id = appIci(espace, chemin); return { onglets: id ? [{ id, href: chemin }] : [], actif: id }; });

  // À chaque page affichée : ouvre l'onglet de son app, ou met à jour son adresse
  useLayoutEffect(() => {
    const id = appIci(espace, chemin), ici = id ? { id, href: adresse() } : null;
    // App retirée depuis (droit ou module fermé) : son onglet disparaît
    let onglets = lire(espace.contexte).filter((o) => espace.apps.some((a) => a.cle === o.id));
    if (ici) onglets = onglets.some((o) => o.id === ici.id) ? onglets.map((o) => (o.id === ici.id ? ici : o)) : [...onglets, ici];
    // Pas plus de MAX onglets : on ferme les plus anciens (jamais l'actif)
    while (onglets.length > MAX) onglets = onglets.filter((o) => o !== onglets.find((x) => x.id !== id));
    const suivant = { onglets, actif: id };
    sessionStorage.setItem(cle(espace.contexte), JSON.stringify(suivant));
    setEtat(suivant);
  }, [chemin, espace]);
  useEffect(() => { liste.current?.querySelector(".actif")?.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [etat.actif, etat.onglets.length]);

  // Garde dans l'onglet actif les changements d'adresse sans changement de page (filtres, dates…)
  const figer = () => etat.onglets.map((o) => (o.id === etat.actif && o.href.split("?")[0] === location.pathname ? { ...o, href: adresse() } : o));
  const enregistrer = (s: Etat) => { sessionStorage.setItem(cle(espace.contexte), JSON.stringify(s)); setEtat(s); };
  const aller = (href: string, s: Etat) => { enregistrer(s); router.push(href); };

  const fermer = (o: Onglet) => {
    const i = etat.onglets.findIndex((x) => x.id === o.id);
    const reste = figer().filter((x) => x.id !== o.id);
    if (o.id !== etat.actif) return enregistrer({ ...etat, onglets: reste });
    const voisin = reste[Math.min(i, reste.length - 1)];
    if (voisin) aller(voisin.href, { onglets: reste, actif: voisin.id });
    else aller(espace.accueil, { onglets: reste, actif: null });
  };

  const surAccueil = estAccueil(espace, chemin);
  const clic = (e: React.MouseEvent, suite: () => void) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); suite(); };
  return (
    <nav className="onglets-travail" ref={liste} aria-label="Applications ouvertes">
      <div className={`onglet-travail onglet-accueil${surAccueil ? " actif" : ""}`}>
        <a href={espace.accueil} aria-current={surAccueil ? "page" : undefined} onClick={(e) => clic(e, () => { if (!surAccueil) aller(espace.accueil, { onglets: figer(), actif: null }); })}><Icone nom="accueil" /><span>Accueil</span></a>
      </div>
      {etat.onglets.map((o) => {
        const app = espace.apps.find((a) => a.cle === o.id);
        if (!app) return null;
        const actif = o.id === etat.actif;
        return (
          <div key={o.id} className={`onglet-travail${actif ? " actif" : ""}`} onMouseDown={(e) => { if (e.button === 1) { e.preventDefault(); fermer(o); } }}>
            <a href={o.href} title={app.titre} aria-current={actif ? "true" : undefined} onClick={(e) => clic(e, () => { if (!actif) aller(o.href, { onglets: figer(), actif: o.id }); })}>
              <span className="pastille-app" data-app={app.cle}><Icone nom={app.icone} /></span><span>{app.titre}</span>
            </a>
            <button type="button" aria-label={`Fermer l'onglet ${app.titre}`} title="Fermer" onClick={() => fermer(o)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        );
      })}
    </nav>
  );
}
