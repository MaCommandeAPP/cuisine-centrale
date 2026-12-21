import { exigerRole } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
import { enregistrerParametres } from "@/lib/actions";
import { iaConfiguree, MODELE_IA } from "@/lib/ia-recettes";
import Link from "next/link";
import { enregistrerReglagesSociete } from "@/lib/actions-societe";
import { reglagesEmail, masquer } from "@/lib/reglages-societe";
import { multiSocietes } from "@/lib/hote";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerRole("ADMIN");
  const { ok, erreur } = await searchParams;
  const p = await lireParametres();
  const [ia, email] = await Promise.all([iaConfiguree(), reglagesEmail()]);
  const multi = multiSocietes();
  return (
    <>
      <h2>Paramètres de la cuisine</h2>
      <p className="sous">Ces informations apparaissent sur les étiquettes et les documents imprimés. Chaque code de gestion « cuisine centrale » peut avoir sa propre identité (agrément, adresse, mentions, GLN) dans ses <em>Réglages du site</em> ; à défaut, ce sont celles-ci qui s&apos;appliquent.</p>
      {ok && <div className="ok">Paramètres enregistrés.</div>}
      {erreur && <div className="erreur">{erreur}</div>}
      <form action={enregistrerParametres} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <label className="champ plein">Nom de la cuisine centrale<input name="nomCuisine" defaultValue={p.nomCuisine} required /></label>
        <label className="champ plein">Adresse<input name="adresse" defaultValue={p.adresse ?? ""} /></label>
        <label className="champ plein">Téléphone<input name="telephone" defaultValue={p.telephone ?? ""} /></label>
        <label className="champ plein">Numéro d'agrément sanitaire (estampille)<input name="numeroAgrement" defaultValue={p.numeroAgrement ?? ""} placeholder="FR 75.056.001 CE" /></label>
        <label className="champ plein">GLN de la cuisine (identifiant EDI des commandes fournisseurs)<input name="gln" defaultValue={p.gln ?? ""} inputMode="numeric" placeholder="13 chiffres, fourni par GS1 France" /></label>
        <span className="muted" style={{ marginTop: -8 }}>Format habituel : FR, numéro du département, de la commune (INSEE) et de l'établissement, puis CE. Il s'affiche dans l'ovale sanitaire de chaque étiquette.</span>
        <label className="champ plein">Conditions de conservation<input name="conservation" defaultValue={p.conservation} /></label>
        <label className="champ plein">Mention libre en bas d'étiquette<input name="mentionEtiquette" defaultValue={p.mentionEtiquette ?? ""} placeholder="ex. À consommer après remise en température à cœur à 63 °C minimum" /></label>
        <h3 style={{ marginBottom: 0 }}>Livraisons et tournées</h3>
        <div className="ligne">
          <label className="champ">Latitude de la cuisine<input name="latitude" inputMode="decimal" defaultValue={p.latitude?.toString() ?? ""} placeholder="calculée depuis l'adresse" className="moyen" /></label>
          <label className="champ">Longitude<input name="longitude" inputMode="decimal" defaultValue={p.longitude?.toString() ?? ""} placeholder="calculée" className="moyen" /></label>
        </div>
        <span className="muted" style={{ marginTop: -8 }}>Point de départ et de retour des tournées. La position se calcule depuis l&apos;adresse (Base Adresse Nationale) ; vous pouvez la corriger à la main.</span>
        <div className="ligne">
          <label className="champ">Durée maximale d&apos;une tournée (heures)<input name="dureeMaxHeures" inputMode="decimal" defaultValue={String(p.dureeMaxTournee / 60).replace(".", ",")} className="petit" /></label>
          <label className="champ">Portions par conteneur isotherme<input name="portionsParConteneur" type="number" min="1" max="500" defaultValue={p.portionsParConteneur} className="petit" /></label>
          <label className="champ">Vitesse moyenne (km/h)<input name="vitesseMoyenne" type="number" min="15" max="110" defaultValue={p.vitesseMoyenne} className="petit" /></label>
          <label className="champ">Calcul des temps de trajet<select name="routage" defaultValue={p.routage}>
            <option value="ESTIMATION">Estimation (sans connexion Internet)</option>
            <option value="OSRM">Itinéraires routiers réels (OpenStreetMap, Internet)</option>
          </select></label>
          <label className="coche"><input type="checkbox" name="eviterPeages" defaultChecked={p.eviterPeages} /> Éviter les péages par défaut</label>
        </div>
        <fieldset className="coches"><legend>Jours de livraison <span className="muted">(livraison la veille de la consommation)</span></legend>
          {[["1", "Lundi"], ["2", "Mardi"], ["3", "Mercredi"], ["4", "Jeudi"], ["5", "Vendredi"], ["6", "Samedi"], ["0", "Dimanche"]].map(([v, l]) => <label key={v} className="coche"><input type="checkbox" name="joursLivraison" value={v} defaultChecked={p.joursLivraison.includes(Number(v))} /> {l}</label>)}
        </fieldset>
        <span className="muted" style={{ marginTop: -8 }}>Exemple : livraisons du lundi au vendredi. Le lundi soir apporte les repas du mardi ; le vendredi apporte ceux du samedi, du dimanche et du lundi.</span>
        <label className="champ plein">Adresse de l&apos;application pour les téléphones<input name="adressePublique" defaultValue={p.adressePublique ?? ""} placeholder="ex. http://192.168.1.20:3000 ou https://cuisine.mondomaine.fr" /></label>
        <span className="muted" style={{ marginTop: -8 }}>Utilisée dans les QR codes des chauffeurs. Laissez vide pour utiliser automatiquement l&apos;adresse de cet ordinateur sur le Wi-Fi.</span>
        <div><button>Enregistrer</button></div>
      </form>

      <h3 id="emails">Société, envoi des e-mails et assistant IA</h3>
      <form action={enregistrerReglagesSociete} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <label className="champ plein">Raison sociale de la société<input name="nomSociete" defaultValue={p.nomSociete ?? ""} placeholder="ex. Restauration Dupont SAS" /></label>

        <h4 style={{ margin: "6px 0 0" }}>Envoi des e-mails {email.smtpUrl ? <span className="badge vert">Serveur configuré</span> : <span className="badge orange">Aucun serveur : les e-mails ne partent pas</span>}</h4>
        <span className="muted" style={{ marginTop: -8 }}>Liens de connexion des clients et de l&apos;équipe, bons de commande fournisseurs. Les e-mails partent au nom de votre société, depuis votre propre serveur (votre hébergeur de messagerie vous donne ces informations).</span>
        <label className="champ plein">Expéditeur<input name="mailFrom" defaultValue={p.mailFrom ?? ""} placeholder="ex. Cuisine Dupont <commandes@dupont.fr>" /></label>
        <label className="champ plein">Serveur d&apos;envoi (SMTP){p.smtpUrl && <span className="muted"> · enregistré ({masquer(p.smtpUrl)}) : laissez vide pour le garder</span>}
          <input name="smtpUrl" type="password" autoComplete="off" placeholder="smtps://utilisateur:motdepasse@smtp.exemple.fr:465" />
        </label>
        {p.smtpUrl && <label className="coche"><input type="checkbox" name="smtpUrl_effacer" /> Supprimer le serveur enregistré</label>}

        <h4 id="ia" style={{ margin: "6px 0 0" }}>Assistant IA (fiches recettes, allotissement) {ia === "cle" ? <span className="badge vert">{p.cleIa ? "Clé de la société enregistrée" : "Clé API présente"}</span> : ia === "connexion" ? <span className="badge vert">Connecté avec ant auth login</span> : <span className="badge orange">IA pas encore branchée</span>}</h4>
        <span className="muted" style={{ marginTop: -8 }}>Modèle utilisé : Claude Opus 5.5 (<code>{MODELE_IA}</code>), d&apos;Anthropic. <Link href="/admin/recettes/ia">Créer une fiche avec l&apos;IA</Link></span>
        <label className="champ plein">Clé de l&apos;API Claude de la société{p.cleIa && <span className="muted"> · enregistrée ({masquer(p.cleIa)}) : laissez vide pour la garder</span>}
          <input name="cleIa" type="password" autoComplete="off" placeholder="sk-ant-…" />
        </label>
        {p.cleIa && <label className="coche"><input type="checkbox" name="cleIa_effacer" /> Supprimer la clé enregistrée</label>}
        <div><button>Enregistrer</button></div>
      </form>
      <div className="carte" style={{ maxWidth: 760 }}>
        <p><strong>Obtenir une clé de l&apos;API Claude</strong></p>
        <ol>
          <li>Créez un compte sur <a href="https://platform.claude.com" target="_blank" rel="noreferrer">platform.claude.com</a> (compte « Console », distinct d&apos;un abonnement Claude.ai) et ajoutez du crédit (paiement à l&apos;usage, 5 $ suffisent pour commencer).</li>
          <li>Dans <em>API keys</em>, créez une clé, copiez-la et collez-la ci-dessus.</li>
        </ol>
        {!multi && <p>Autres solutions sur ce Mac : la ligne <code>ANTHROPIC_API_KEY=&quot;sk-ant-…&quot;</code> dans le fichier <code>.env</code>, ou <code>ant auth login</code> dans le Terminal, puis redémarrer l&apos;application.</p>}
        <p className="muted petit-texte">Coût : environ 5 à 15 centimes par fiche rédigée (tarif du modèle : 4 $ par million de jetons lus, 20 $ par million de jetons écrits). Le coût réel de chaque rédaction est affiché sur la page de relecture. La clé reste dans votre base et n&apos;est jamais réaffichée en entier.</p>
      </div>
    </>
  );
}
