import type { ReactNode } from "react";
import { domainePrincipal } from "@/lib/hote";
import { NOM_LOGICIEL } from "@/lib/logiciel";
import { MODULES_VENDABLES } from "@/lib/modules-vendus";
import { AVANTAGES, METIERS, QUESTIONS, SOLUTIONS, type Solution } from "@/lib/site-vitrine";
import { adresseEditeur } from "@/lib/societes";
import FormEspaceClient from "./FormEspaceClient";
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

/** Logo pour fond sombre ou bleu : le carré de l'icône se fond dans le bleu de l'en-tête. */
function Logo() {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/site/logo.svg" width={1586} height={512} alt={NOM_LOGICIEL} className={s.logo} />;
}

function Capture({ nom, l, h, alt, className }: { nom: string; l: number; h: number; alt: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/site/${nom}.webp`} width={l} height={h} alt={alt} loading="lazy" className={className} />;
}

export default async function SiteVitrine() {
  const createur = await adresseEditeur();
  return (
    <div className={s.site}>
      <header className={s.entete}>
        <a href="#haut" className={s.nom}><Logo /></a>
        <nav aria-label="Sections de la page"><a href="#solutions">Nos solutions</a><a href="#metiers">Vos métiers</a><a href="#questions">Questions</a></nav>
        <a href={createur} className={s.createur}>Espace créateur</a>
        <a href="#connexion" className={s.connexion}>Se connecter</a>
      </header>

      <div id="haut">
        <section className={s.accueil}>
          <div className={s.accroche}>
            <h1>Le logiciel de gestion de la restauration collective</h1>
            <p>Commandes, menus, production, livraisons, HACCP, achats et facturation, pour les cuisines centrales comme pour les restaurants sur place.</p>
            <a href="#solutions" className={s.bouton}>Découvrir nos solutions</a>
          </div>
          <LignePlateaux className={s.dessin} />
        </section>
        <ul className={s.reperes}>
          <li><strong>{MODULES_VENDABLES.length} modules</strong>à prendre à la carte</li>
          <li><strong>1 000 fiches recettes</strong>modèles, à adapter à votre cuisine</li>
          <li><strong>Midi et soir, 7 j/7</strong>jours et services réglés client par client</li>
        </ul>

        <section className={`${s.bande} ${s.avantages}`}>
          <div className={s.appareils}>
            <div className={s.ordinateur}><Capture nom="accueil" l={1600} h={1000} alt="Accueil de Repasto pour un directeur de cuisine centrale : une tuile par module et les chiffres du jour" /></div>
            <Capture nom="chauffeur" l={780} h={1560} alt="Tournée sur le téléphone du chauffeur : numéro d'allot, étagère et heure prévue de chaque arrêt" className={s.telephone} />
          </div>
          <div>
            <h2>Moins de papier, moins d&apos;appels, moins de ressaisie</h2>
            <dl>{AVANTAGES.map((a) => <div key={a.titre}><dt>{a.titre}</dt><dd>{a.texte}</dd></div>)}</dl>
          </div>
        </section>

        <section className={`${s.bande} ${s.claire}`} id="solutions">
          <h2>Nos solutions</h2>
          <div className={s.cartes}>
            {SOLUTIONS.map((x) => (
              <article key={x.cle}>
                {SCENES[x.cle]}
                <div>
                  <p className={s.famille}>{x.nom}</p>
                  <h3>{x.titre}</h3>
                  <p>{x.texte}</p>
                  <details>
                    <summary>En savoir plus<span className={s.lecteur}> sur {x.nom}</span></summary>
                    <ul>{x.points.map((t) => <li key={t}>{t}</li>)}</ul>
                    <p className={s.modules}>{x.modules.length > 1 ? "Modules" : "Module"} : {x.modules.map(nomModule).join(", ")}</p>
                  </details>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={s.bande} id="metiers">
          <h2>Un outil pensé avec les contraintes de votre métier</h2>
          <div className={s.centrale}>
            <div>
              <h3>Cuisines centrales</h3>
              <p>C&apos;est là que Repasto va le plus loin : commandes de tous vos clients, plan de production, bacs, étiquettes, place de chaque caisse en chambre froide, tournées et bons de livraison.</p>
              <p>Plusieurs cuisines ? Chacune garde ses clients, ses tournées et son numéro d&apos;agrément.</p>
            </div>
            <Capture nom="allotissement" l={1676} h={1066} alt="Vue 3D du local d'allotissement : étagères et caisses numérotées par client" />
          </div>
          <div className={s.metiers}>{METIERS.map((m) => <article key={m.nom}><h3>{m.nom}</h3><p>{m.texte}</p></article>)}</div>
        </section>

        <section className={`${s.bande} ${s.claire} ${s.questions}`} id="questions">
          <h2>Vous avez des questions ?</h2>
          <div>{QUESTIONS.map((q) => <details key={q.question}><summary>{q.question}</summary><p>{q.reponse}</p></details>)}</div>
        </section>

        <section className={`${s.bande} ${s.bleue}`} id="connexion">
          <div className={s.portes}>
            <div>
              <h2>Déjà client ? Connectez-vous</h2>
              <p>Tapez l&apos;identifiant de votre société. Il figure dans votre message d&apos;accueil, au début de votre adresse {NOM_LOGICIEL}.</p>
              <p>Pour commander vos repas, passez par le lien envoyé par votre cuisine.</p>
            </div>
            <FormEspaceClient domaine={domainePrincipal()} />
          </div>
        </section>
      </div>

      <footer className={s.pied}>
        <div><Logo /><p>Logiciel de gestion de la restauration collective</p></div>
        <nav aria-label="Nos solutions">{SOLUTIONS.map((x) => <a key={x.cle} href="#solutions">{x.nom}</a>)}</nav>
        <nav aria-label="Accès"><a href="#connexion">Espace client</a><a href={createur}>Espace créateur</a></nav>
        <p className={s.note}>Écrans présentés avec des données d&apos;exemple.</p>
      </footer>
    </div>
  );
}
