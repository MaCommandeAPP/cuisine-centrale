import { cookies } from "next/headers";
import Link from "next/link";
import { appsVisibles, type EspaceApps } from "@/lib/apps";
import { COOKIE_FOND, fondValide } from "@/lib/fond-accueil";
import ChoixFond from "./ChoixFond";
import GrilleApps from "./GrilleApps";
import Horloge from "./Horloge";

/** Carte de l'accueil, à côté des apps : quelques chiffres du jour, chacun avec sa page. */
export type CarteApercu = { titre: string; lignes: { titre: string; valeur: string; href: string; detail?: string }[] };

// Page d'accueil : un bureau sur fond d'écran (heure, chiffres du jour, recherche, une icône par app),
// puis le tableau de bord en dessous pour les comptes qui en ont un.
export default async function Accueil({ espace, titre, sous, actions, avis, apercu = [], children }: {
  espace: EspaceApps; titre: string; sous?: React.ReactNode; actions?: React.ReactNode; avis?: React.ReactNode; apercu?: CarteApercu[]; children?: React.ReactNode;
}) {
  const fond = fondValide((await cookies()).get(COOKIE_FOND)?.value);
  return (
    <div className={`accueil${children ? "" : " accueil-seul"}`}>
      <section className={`bureau${apercu.length ? " avec-apercu" : ""}`} data-fond={fond}>
        <svg className="bureau-fond" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          <path d="M0 470C180 400 330 380 520 440S900 520 1080 430S1340 380 1440 410V900H0Z" />
          <path d="M0 590C220 510 420 560 640 600S1080 620 1440 520V900H0Z" />
          <path d="M0 720C260 650 520 700 760 730S1220 720 1440 660V900H0Z" />
          <path d="M0 830C300 780 700 800 960 830S1300 840 1440 800V900H0Z" />
        </svg>
        <div className="bureau-grille">
          <div className="bureau-tete">
            <div className="bureau-titre"><h2>{titre}</h2>{sous && <p className="sous">{sous}</p>}</div>
            <div className="bureau-outils no-print">{actions}<ChoixFond initial={fond} /></div>
            <Horloge />
          </div>
          {avis && <div className="bureau-avis">{avis}</div>}
          {apercu.length > 0 && (
            <aside className="bureau-apercu" aria-label="Chiffres du jour">
              <Horloge carte />
              {apercu.map((c) => (
                <div key={c.titre} className="bureau-carte">
                  <h3>{c.titre}</h3>
                  {c.lignes.map((l) => (
                    <Link key={l.titre} href={l.href} className={l.detail ? "avec-detail" : undefined}>
                      <span>{l.titre}</span><strong>{l.valeur}</strong>{l.detail && <small>{l.detail}</small>}
                    </Link>
                  ))}
                </div>
              ))}
            </aside>
          )}
          <GrilleApps apps={appsVisibles(espace)} />
        </div>
      </section>
      {children && <div className="accueil-corps">{children}</div>}
    </div>
  );
}
