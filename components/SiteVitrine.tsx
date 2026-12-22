import { domainePrincipal } from "@/lib/hote";
import { MODULES_VENDABLES } from "@/lib/modules-vendus";
import { NOM_LOGICIEL } from "@/lib/logiciel";
import { PRESENTATION_MODULES } from "@/lib/site-vitrine";
import { adresseEditeur } from "@/lib/societes";
import CamionEnCoupe from "./CamionEnCoupe";
import FormEspaceClient from "./FormEspaceClient";
import { LignePlateaux, SceneFournisseurs, SceneHaccp, SceneMenus } from "./IllustrationsSite";
import s from "./SiteVitrine.module.css";

// Site du logiciel : une seule page, servie sur le domaine principal (mode plusieurs sociétés).
// Deux accès seulement : l'espace de chaque société cliente et l'espace du créateur (éditeur).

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
        <nav aria-label="Sections de la page"><a href="#logiciel">Le logiciel</a><a href="#cuisine-centrale">Cuisine centrale</a><a href="#modules">Modules</a></nav>
        <a href={createur} className={s.createur}>Espace créateur</a>
        <a href="#connexion" className={s.connexion}>Espace client</a>
      </header>

      <div className={s.corps} id="haut">
        <section className={s.accueil}>
          <div className={s.accroche}>
            <h1>Toute votre restauration collective dans un seul logiciel</h1>
            <div>
              <p>Écoles, EHPAD, entreprises, cuisine sur place ou cuisine centrale : menus, commandes, HACCP et gestion des sites au même endroit.</p>
              <a href="#connexion" className={s.bouton}>Se connecter</a>
            </div>
          </div>
          <LignePlateaux className={s.dessin} />
        </section>

        <section className={s.bande} id="logiciel">
          <div className={s.etape}>
            <div>
              <h2>Un plat, la bonne quantité pour chacun</h2>
              <p>Chaque fiche recette porte un grammage par type de convive, ses allergènes, ses textures et son coût par portion.</p>
              <p>Changez un grammage : la production et les achats se recalculent.</p>
            </div>
            <Capture nom="recette" l={1600} h={898} alt="Fiche recette du bœuf bourguignon : grammages bruts et coût par portion pour chaque type de convive" />
          </div>
          <div className={`${s.etape} ${s.inverse}`}>
            <div>
              <h2>Chaque site suit ses repas et ses dépenses</h2>
              <p>Le responsable saisit ses effectifs, ses achats, son personnel et ses frais. Il voit son coût de revient par repas et sa part de produits EGalim.</p>
              <p>Le siège compare tous les sites, au mois ou depuis janvier.</p>
            </div>
            <Capture nom="gestion" l={1600} h={1012} alt="Achats d'un restaurant scolaire : total du mois, part de produits durables et bio, factures" />
          </div>
        </section>

        <section className={s.scenes}>
          <article><SceneMenus /><h3>Les menus de la semaine</h3><p>Composez-les par type de convive, partagez-les avec les sites et imprimez-les avec les allergènes.</p></article>
          <article><SceneFournisseurs /><h3>Les commandes fournisseurs</h3><p>Un bon de commande par fournisseur, envoyé par e-mail ou EDI. La réception met à jour les stocks et les prix.</p></article>
          <article><SceneHaccp /><h3>Les contrôles HACCP</h3><p>Températures, cuissons, nettoyage et plats témoins. Un écart ouvre une non-conformité, et chaque lot se retrouve.</p></article>
        </section>

        <section className={s.centrale} id="cuisine-centrale">
          <div className={s.centraleTexte}>
            <h2>Et pour les cuisines centrales, toute la chaîne jusqu&apos;au client</h2>
            <ol>
              <li><strong>Commandes</strong>Les établissements commandent en ligne, jusqu&apos;à l&apos;heure limite.</li>
              <li><strong>Production</strong>Portions, matières premières et étiquettes se calculent seules.</li>
              <li><strong>Allotissement</strong>Chaque client a son numéro et sa place sur les étagères.</li>
              <li><strong>Livraison</strong>Le chauffeur suit sa tournée et ses températures sur son téléphone.</li>
            </ol>
          </div>
          <CamionEnCoupe className={s.camion} />
        </section>
        <section className={s.bande}>
          <div className={s.ecrans}>
            <figure><Capture nom="commandes" l={1600} h={1280} alt="Page de commande d'une école : repas à commander, commandes envoyées et heure limite" /><figcaption>L&apos;école commande ses repas</figcaption></figure>
            <figure><Capture nom="allotissement" l={1676} h={1066} alt="Vue 3D du local d'allotissement : étagères et caisses numérotées par client" /><figcaption>La cuisine range les caisses, en 3D</figcaption></figure>
            <figure><Capture nom="chauffeur" l={780} h={1560} alt="Téléphone du chauffeur : numéro d'allot, étagère, heure prévue et itinéraire de chaque arrêt" className={s.telephone} /><figcaption>Le chauffeur livre</figcaption></figure>
          </div>
          <p className={s.note}>Écrans de l&apos;application avec des données d&apos;exemple.</p>
        </section>

        <section className={`${s.bande} ${s.claire}`} id="modules">
          <h2>Prenez seulement les modules utiles</h2>
          <p className={s.chapeau}>Votre équipe ne voit que ce que vous avez choisi. Un module s&apos;ajoute plus tard sans rien réinstaller.</p>
          <dl className={s.modules}>
            {MODULES_VENDABLES.map((m) => <div key={m.cle}><dt>{m.libelle}</dt><dd>{PRESENTATION_MODULES[m.cle] ?? m.detail}</dd></div>)}
          </dl>
        </section>

        <section className={`${s.bande} ${s.sombre}`} id="connexion">
          <div className={s.portes}>
            <div>
              <h2>Votre espace, à votre adresse</h2>
              <p>Chaque société cliente a sa propre adresse, son logo et sa propre base de données, séparée de celle des autres.</p>
              <p>Vous commandez des repas pour un établissement ? Utilisez le lien d&apos;accès transmis par votre cuisine centrale.</p>
              <p className={s.porteCreateur}>Vous êtes le créateur du logiciel ? <a href={createur}>Ouvrir l&apos;espace créateur</a></p>
            </div>
            <FormEspaceClient domaine={domainePrincipal()} />
          </div>
        </section>
      </div>

      <footer className={s.pied}>
        <Logo />
        <a href="#connexion">Espace client</a>
        <a href={createur}>Espace créateur</a>
      </footer>
    </div>
  );
}
