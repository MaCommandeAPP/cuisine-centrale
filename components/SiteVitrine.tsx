import { domainePrincipal } from "@/lib/hote";
import { MODULES_VENDABLES } from "@/lib/modules-vendus";
import { NOM_LOGICIEL, PRESENTATION_MODULES } from "@/lib/site-vitrine";
import { adresseEditeur } from "@/lib/societes";
import CamionEnCoupe from "./CamionEnCoupe";
import FormEspaceClient from "./FormEspaceClient";
import s from "./SiteVitrine.module.css";

// Site du logiciel : une seule page, servie sur le domaine principal (mode plusieurs sociétés).
// Deux accès seulement : l'espace de chaque société cliente et l'espace du créateur (éditeur).

/** Signe du logo du logiciel (C et fourchette), en blanc sur le bleu de l'en-tête. */
function Signe() {
  return (
    <svg viewBox="80 80 352 352" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path strokeWidth="48" d="M353.99 156.97A148 148 0 1 0 353.99 355.03" /><path strokeWidth="30" d="M186 206h54a50 50 0 0 1 0 100h-54M186 256h240" />
    </svg>
  );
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
        <a href="#haut" className={s.nom}><Signe />{NOM_LOGICIEL}</a>
        <nav aria-label="Sections de la page"><a href="#journee">Le logiciel</a><a href="#modules">Modules</a></nav>
        <a href={createur} className={s.createur}>Espace créateur</a>
        <a href="#connexion" className={s.connexion}>Espace client</a>
      </header>

      <div className={s.corps} id="haut">
        <section className={s.accueil}>
          <div className={s.accroche}>
            <h1>Le logiciel des cuisines centrales, de la commande à la livraison</h1>
            <div>
              <p>Vos établissements commandent en ligne. Vous obtenez le plan de production, les achats, la place de chaque caisse et les tournées du jour.</p>
              <a href="#connexion" className={s.bouton}>Se connecter</a>
            </div>
          </div>
          <CamionEnCoupe className={s.dessin} />
        </section>

        <section className={s.bande} id="journee">
          <div className={s.etape}>
            <div>
              <h2>Les établissements commandent eux-mêmes</h2>
              <p>Écoles, crèches, EHPAD ou entreprises saisissent leurs quantités par plat, type de convive et texture. À l&apos;heure limite, la commande se verrouille toute seule.</p>
              <p>Un lien reçu par e-mail suffit pour entrer, sans mot de passe à retenir.</p>
            </div>
            <Capture nom="commandes" l={1600} h={1280} alt="Page de commande d'une école : repas à commander, commandes envoyées et heure limite" />
          </div>
          <div className={`${s.etape} ${s.inverse}`}>
            <div>
              <h2>La production se calcule toute seule</h2>
              <p>Portions par recette, convive et texture, matières premières selon vos grammages, quantités à acheter une fois le stock déduit.</p>
              <p>Les étiquettes sortent avec le lot, les allergènes, la DLC et votre numéro d&apos;agrément.</p>
            </div>
            <Capture nom="production" l={1600} h={1122} alt="Plan de production : portions par recette, type de convive et texture" />
          </div>
        </section>

        <section className={`${s.bande} ${s.sombre}`}>
          <div className={`${s.etape} ${s.grande}`}>
            <div>
              <h2>Chaque client a sa place sur les étagères</h2>
              <p>Décrivez votre local : l&apos;application place les étagères et donne un numéro à chaque client, gros clients en bas, petits clients en haut.</p>
              <p>Au chargement, le chauffeur lit le numéro sur son téléphone et signale ce qui manque.</p>
            </div>
            <Capture nom="allotissement" l={1676} h={1066} alt="Vue 3D du local d'allotissement : étagères et caisses numérotées par client" />
          </div>
        </section>

        <section className={s.bande}>
          <div className={`${s.etape} ${s.livraison}`}>
            <div>
              <h2>Des tournées qui tiennent dans la journée</h2>
              <p>L&apos;assistant répartit les arrêts selon les horaires de réception, la capacité des camions et la durée maximale de la tournée.</p>
              <p>Le chauffeur scanne son QR code, suit ses arrêts, relève les températures et valide chaque livraison. La cuisine le voit en direct.</p>
            </div>
            <Capture nom="livraisons" l={1232} h={1520} alt="Plan de livraison : deux tournées avec l'ordre et l'heure de chaque arrêt" />
            <Capture nom="chauffeur" l={780} h={1560} alt="Téléphone du chauffeur : numéro d'allot, étagère, heure prévue et itinéraire de chaque arrêt" className={s.telephone} />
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

        <section className={`${s.bande} ${s.bleue}`} id="connexion">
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
        <strong>{NOM_LOGICIEL}</strong>
        <a href="#connexion">Espace client</a>
        <a href={createur}>Espace créateur</a>
      </footer>
    </div>
  );
}
