import { exigerRole } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
import { enregistrerParametres } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await exigerRole("ADMIN");
  const { ok } = await searchParams;
  const p = await lireParametres();
  return (
    <>
      <h2>Paramètres de la cuisine</h2>
      <p className="sous">Ces informations apparaissent sur les étiquettes et les documents imprimés.</p>
      {ok && <div className="ok">Paramètres enregistrés.</div>}
      <form action={enregistrerParametres} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <label className="champ plein">Nom de la cuisine centrale<input name="nomCuisine" defaultValue={p.nomCuisine} required /></label>
        <label className="champ plein">Adresse<input name="adresse" defaultValue={p.adresse ?? ""} /></label>
        <label className="champ plein">Téléphone<input name="telephone" defaultValue={p.telephone ?? ""} /></label>
        <label className="champ plein">Numéro d'agrément sanitaire (estampille)<input name="numeroAgrement" defaultValue={p.numeroAgrement ?? ""} placeholder="FR 75.056.001 CE" /></label>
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
    </>
  );
}
