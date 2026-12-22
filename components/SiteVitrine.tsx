import type { ReactNode } from "react";
import { domainePrincipal } from "@/lib/hote";
import { NOM_LOGICIEL } from "@/lib/logiciel";
import { MODULES_VENDABLES } from "@/lib/modules-vendus";
import { AVANTAGES, METIERS, QUESTIONS, SOLUTIONS, type Solution } from "@/lib/site-vitrine";
import { adresseEditeur } from "@/lib/societes";
import Carrousel from "./Carrousel";
import FormEspaceClient from "./FormEspaceClient";
import Icone from "./Icone";
import { LignePlateaux, SceneFournisseurs, SceneGestion, SceneHaccp, SceneLivraisons, SceneMenus, SceneProduction } from "./IllustrationsSite";
import s from "./SiteVitrine.module.css";

// Site du logiciel : une seule page, servie sur le domaine principal (mode plusieurs sociétés).
// Deux accès seulement : l'espace de chaque société cliente et l'espace du créateur (éditeur).
// Les textes sont dans lib/site-vitrine.ts.

const SCENES: Record<Solution["cle"], ReactNode> = {
  commandes: <SceneMenus />, production: <SceneProduction />, livraisons: <SceneLivraisons />,
  achats: <SceneFournisseurs />, haccp: <SceneHaccp />, gestion: <SceneGestion />,
};
const nomModule = (cle: string) => MODULES_VENDABLES.find((m) => m.cle === cle)?.libelle ?? cle;

function Logo() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/site/logo-clair.svg" width={1586} height={512} alt={NOM_LOGICIEL} className={s.logo} />;
}

/** Portion du fil bleu qui serpente derrière la page. */
function Fil({ d, className }: { d: string; className: string }) {
  return (
    <svg className={`${s.fil} ${className}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke="url(#fil)" strokeWidth="6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const CADRES_METIERS = ["", "505 55 430 330", "20 55 430 330", "990 55 430 330"];

function Capture({ nom, l, h, alt, className }: { nom: string; l: number; h: number; alt: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/site/${nom}.webp`} width={l} height={h} alt={alt} loading="lazy" className={className} />;
}

export default async function SiteVitrine() {
  const createur = await adresseEditeur();
  return (
    <div className={s.site}>
      <svg width="0" height="0" aria-hidden="true" className={s.defs}>
        <defs><linearGradient id="fil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1d4fb0" /><stop offset="1" stopColor="#4aa8f7" /></linearGradient></defs>
      </svg>

      <header className={s.entete}>
        <div className={s.hautEntete}>
          <a href="#haut" className={s.nom}><Logo /></a>
          <div className={s.acces2}>
            <a href={createur} className={s.lien}>Espace créateur</a>
            <a href="#connexion" className={s.plein}>Se connecter</a>
          </div>
        </div>
        <nav aria-label="Sections de la page"><a href="#solutions">Nos solutions</a><a href="#logiciel">Le logiciel</a><a href="#metiers">Vos métiers</a><a href="#questions">Questions</a></nav>
      </header>

      <div id="haut">
        <section className={s.accueil}>
          <div className={s.accroche}>
            <h1><strong>Le logiciel de gestion</strong> de la restauration collective</h1>
            <ul className={s.atouts}>
              <li><strong>{MODULES_VENDABLES.length} modules</strong> à la carte</li>
              <li><strong>Cuisine centrale</strong> ou restaurant sur place</li>
              <li><strong>Ordinateur,</strong> tablette et téléphone</li>
            </ul>
            <div className={s.depart}>
              <span className={s.pastille}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/site/logo-clair.svg" alt="" />
              </span>
              <a href="#solutions" className={s.plein}>Découvrir la solution</a>
            </div>
            <div className={s.descente}><Fil className={s.fil1} d="M0 0C0 85 100 55 100 100" /></div>
          </div>
          <div className={s.appareils}>
            <div className={s.ordinateur}><Capture nom="accueil" l={1600} h={1000} alt="Accueil de Repasto : une tuile par module et les chiffres du jour" /></div>
            <Capture nom="chauffeur" l={780} h={1560} alt="Tournée sur le téléphone du chauffeur : numéro d'allot et heure prévue de chaque arrêt" className={s.telephone} />
          </div>
        </section>

        <section className={s.vedette}>
          <Fil className={s.fil2} d="M100 0C100 30 8 20 4 55S30 85 0 100" />
          <figure><Capture nom="allotissement" l={1676} h={1066} alt="Vue 3D du local d'allotissement : étagères et caisses numérotées par client" /></figure>
          <p><strong>Pour les cuisines centrales,</strong> chaque client a son numéro et sa place sur les étagères. Le chauffeur charge sans chercher.</p>
        </section>

        <section className={s.encadres} aria-label="Ce que vous y gagnez">
          <Fil className={s.fil3} d="M0 0C-4 28 30 24 70 36S108 60 80 68S10 70 3 100" />
          <ul>{AVANTAGES.map((a) => <li key={a.fort}><strong>{a.fort}</strong> {a.suite}</li>)}</ul>
        </section>

        <section className={s.alliance} id="logiciel">
          <div>
            <h2><strong>Tout le travail de la cuisine</strong> et <strong>toute la gestion du site</strong> au même endroit</h2>
            <p>{NOM_LOGICIEL} accompagne les <strong>cuisines centrales</strong> et les <strong>restaurants collectifs</strong> : une commande saisie par un client sert ensuite à la production, aux achats, à la livraison et à la facture, <strong>sans être recopiée</strong>.</p>
          </div>
          <LignePlateaux className={s.plateau} cadre="505 70 430 305" titre="Un plateau-repas d'école vu de dessus" />
        </section>

        <section className={s.solutions} id="solutions" aria-label="Nos solutions">
          <Carrousel nom="Nos solutions">
            {SOLUTIONS.map((x) => (
              <article key={x.cle}>
                <div className={s.visuel}>{SCENES[x.cle]}</div>
                <h3>{x.nom}</h3>
                <p>{x.titre}</p>
                <details>
                  <summary>En savoir +<span className={s.lecteur}> sur {x.nom}</span></summary>
                  <p>{x.texte}</p>
                  <ul>{x.points.map((t) => <li key={t}>{t}</li>)}</ul>
                  <p className={s.modules}>{x.modules.length > 1 ? "Modules" : "Module"} : {x.modules.map(nomModule).join(", ")}</p>
                </details>
              </article>
            ))}
          </Carrousel>
        </section>

        <ul className={s.reperes}>
          <li><Icone nom="etablissements" /><strong>{MODULES_VENDABLES.length}</strong>modules<br />à la carte</li>
          <li><Icone nom="recettes" /><strong>1 000</strong>fiches recettes<br />modèles</li>
          <li><Icone nom="livraison" /><strong>7 j/7</strong>midi et soir,<br />client par client</li>
        </ul>

        <section className={s.metiers} id="metiers">
          <h2>Écoles, EHPAD ou salariés : <strong>Repasto suit votre organisation</strong></h2>
          <Carrousel nom="Vos métiers">
            {METIERS.map((m, i) => (
              <article key={m.nom}>
                <div className={s.visuel}>{i === 0 ? <SceneLivraisons /> : <LignePlateaux cadre={CADRES_METIERS[i]} titre="" />}</div>
                <h3>{m.nom}</h3>
                <p>{m.texte}</p>
              </article>
            ))}
          </Carrousel>
        </section>

        <section className={s.questions} id="questions">
          <div className={s.intro}>
            <SceneHaccp />
            <h2>Vous avez des questions ?</h2>
            <p>Les réponses aux questions qu&apos;on nous pose avant de se lancer.</p>
          </div>
          <div>{QUESTIONS.map((q) => <details key={q.question}><summary>{q.question}</summary><p>{q.reponse}</p></details>)}</div>
        </section>

        <section className={s.connexionBande} id="connexion">
          <div className={s.gauche}>
            <SceneProduction />
          </div>
          <div className={s.droite}>
            <h2>Se connecter</h2>
            <p>Tapez l&apos;identifiant de votre société, le début de votre adresse {NOM_LOGICIEL}. Pour commander des repas, passez par le lien envoyé par votre cuisine.</p>
            <FormEspaceClient domaine={domainePrincipal()} />
          </div>
        </section>
      </div>

      <footer className={s.pied}>
        <div><Logo /><p><strong>Le logiciel de gestion</strong><br />de la restauration collective</p></div>
        <nav aria-label="Solutions"><h2>Solutions</h2>{SOLUTIONS.map((x) => <a key={x.cle} href="#solutions">{x.nom}</a>)}</nav>
        <nav aria-label="Vos métiers"><h2>Métiers</h2>{METIERS.map((m) => <a key={m.nom} href="#metiers">{m.nom}</a>)}</nav>
        <nav aria-label="Accès"><h2>Accès</h2><a href="#connexion">Espace client</a><a href={createur}>Espace créateur</a></nav>
        <p className={s.note}>{NOM_LOGICIEL}. Écrans présentés avec des données d&apos;exemple.</p>
      </footer>
    </div>
  );
}
