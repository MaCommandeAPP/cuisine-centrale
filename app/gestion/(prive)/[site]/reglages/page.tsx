import { redirect } from "next/navigation";
import { peutModifier } from "@/lib/auth";
import { estLimite } from "@/lib/droits";
import { ChoixModules } from "@/components/FormCodeGestion";
import { exigerSiteGestion, SERVICES_GESTION, TYPES_SITE, referentielsGestion } from "@/lib/gestion";
import { enregistrerReglagesSite, enregistrerReglagesCuisine } from "@/lib/actions-gestion";
import { parametresCuisine } from "@/lib/parametres";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  if (estLimite(u.droits) && !site.modules.includes("pilotage")) redirect(`/gestion/${site.id}?module=ferme`);
  const sp = await searchParams;
  // L'administrateur, ou le directeur du secteur dans la limite de ses droits, règle l'identité et les modules du code
  const admin = u.role === "ADMIN" || u.role === "DIRECTEUR";
  const autorisesRole = u.role === "DIRECTEUR" ? (await db.utilisateur.findUnique({ where: { id: u.id } }))?.modulesAutorises ?? [] : null;
  // Jamais au-delà des modules vendus à la société
  const autorises = u.vendus ? (autorisesRole ?? u.vendus).filter((m) => u.vendus!.includes(m)) : autorisesRole ?? undefined;
  const directeurs = u.role === "ADMIN" ? await db.utilisateur.findMany({ where: { role: "DIRECTEUR" }, select: { id: true, nom: true, secteur: true }, orderBy: { nom: "asc" } }) : [];
  const { convives } = await referentielsGestion();
  const listeConvives = [...new Set([...site.convives, ...convives])];
  const cc = site.accesCuisineCentrale ? await parametresCuisine(site.id) : null;
  const propres = cc ? await db.parametres.findUnique({ where: { siteId: site.id }, select: { latitude: true, longitude: true } }) : null;
  const modifCuisine = u.role !== "CUISINE" || peutModifier(u, "production");
  return (
    <>
      <h2>Réglages du site</h2>
      {sp.ok && <div className="ok">Réglages enregistrés.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerReglagesSite} className="carte formulaire" style={{ maxWidth: 640 }}>
        <input type="hidden" name="siteId" value={site.id} />
        <label className="champ">Nom du site<input name="nom" defaultValue={site.nom} disabled={!admin} /></label>
        <label className="champ">Type<select name="type" defaultValue={site.type} disabled={!admin}>{TYPES_SITE.map((t) => <option key={t}>{t}</option>)}</select></label>
        {!admin && <p className="muted">Le nom, le type et le code de gestion ({site.code}) sont gérés par l'administrateur.</p>}
        {u.role === "ADMIN" && <label className="champ">Directeur du secteur<select name="directeurId" defaultValue={site.directeurId ?? ""}><option value="">Aucun (suivi par le siège)</option>{directeurs.map((d) => <option key={d.id} value={d.id}>{d.nom}{d.secteur ? ` · ${d.secteur}` : ""}</option>)}</select></label>}
        <label className="champ">Adresse<input name="adresse" defaultValue={site.adresse ?? ""} /></label>
        <label className="champ">Responsable<input name="responsable" defaultValue={site.responsable ?? ""} /></label>
        <fieldset className="coches"><legend>Services assurés</legend>
          {SERVICES_GESTION.map((s) => <label key={s} className="coche"><input type="checkbox" name="services" value={s} defaultChecked={site.services.includes(s)} /> {s}</label>)}
        </fieldset>
        <fieldset className="coches"><legend>Convives servis (colonnes des effectifs){!admin && " : réglés par l'administrateur"}</legend>
          {listeConvives.map((c) => <label key={c} className="coche"><input type="checkbox" name="convives" value={c} defaultChecked={site.convives.includes(c)} disabled={!admin} /> {c}</label>)}
        </fieldset>
        <ChoixModules cuisine={site.accesCuisineCentrale} estCuisine={site.type === "Cuisine centrale"} modules={site.modulesDuSite} desactive={!admin} autorises={autorises} />
        {!admin && <p className="muted">Les modules ouverts par votre code sont choisis par l&apos;administrateur.</p>}
        <label className="champ">Objectif de coût denrées par repas (€ HT)<input name="coutDenreeCible" inputMode="decimal" defaultValue={site.coutDenreeCible !== null ? String(site.coutDenreeCible).replace(".", ",") : ""} className="moyen" /></label>
        <h3>Facturation</h3>
        <p className="muted">Ces informations figurent sur les factures émises par le site (mentions obligatoires).</p>
        <label className="champ">Raison sociale (émetteur)<input name="raisonSociale" defaultValue={site.raisonSociale ?? ""} placeholder={site.nom} /></label>
        <div className="ligne">
          <label className="champ">SIRET<input name="siret" defaultValue={site.siret ?? ""} /></label>
          <label className="champ">N° de TVA intracommunautaire<input name="tvaIntra" defaultValue={site.tvaIntra ?? ""} /></label>
        </div>
        <div className="ligne">
          <label className="champ large">IBAN<input name="iban" defaultValue={site.iban ?? ""} /></label>
          <label className="champ">Délai de paiement (jours)<input name="delaiPaiement" type="number" min="0" defaultValue={site.delaiPaiement} className="petit" /></label>
        </div>
        <button>Enregistrer</button>
      </form>
      {cc && (
        <form action={enregistrerReglagesCuisine} id="cuisine" className="carte formulaire" style={{ maxWidth: 640, marginTop: 18 }}>
          <input type="hidden" name="siteId" value={site.id} />
          <h3 style={{ marginTop: 0 }}>Cuisine centrale de ce code</h3>
          <p className="muted">Identité imprimée sur les étiquettes, les plans de production et les bons de commande de cette cuisine.</p>
          <label className="champ">Nom de la cuisine (étiquettes)<input name="nomCuisine" defaultValue={cc.nomCuisine} disabled={!modifCuisine} /></label>
          <label className="champ">Adresse de la cuisine<input name="adresseCuisine" defaultValue={cc.adresse ?? ""} disabled={!modifCuisine} /></label>
          <div className="ligne">
            <label className="champ">Latitude<input name="latitude" inputMode="decimal" defaultValue={propres?.latitude?.toString() ?? ""} placeholder="calculée depuis l'adresse" className="moyen" disabled={!modifCuisine} /></label>
            <label className="champ">Longitude<input name="longitude" inputMode="decimal" defaultValue={propres?.longitude?.toString() ?? ""} placeholder="calculée" className="moyen" disabled={!modifCuisine} /></label>
          </div>
          <span className="muted">Point de départ et de retour des tournées de cette cuisine.</span>
          <label className="champ">Téléphone<input name="telephone" defaultValue={cc.telephone ?? ""} disabled={!modifCuisine} /></label>
          <label className="champ">Numéro d&apos;agrément sanitaire (estampille)<input name="numeroAgrement" defaultValue={cc.numeroAgrement ?? ""} placeholder="FR 69.123.001 CE" disabled={!modifCuisine} /></label>
          <label className="champ">GLN (identifiant EDI des commandes fournisseurs)<input name="gln" defaultValue={cc.gln ?? ""} inputMode="numeric" disabled={!modifCuisine} /></label>
          <label className="champ">Conditions de conservation<input name="conservation" defaultValue={cc.conservation} disabled={!modifCuisine} /></label>
          <label className="champ">Mention libre en bas d&apos;étiquette<input name="mentionEtiquette" defaultValue={cc.mentionEtiquette ?? ""} disabled={!modifCuisine} /></label>
          <h4 style={{ margin: "8px 0 0" }}>Livraisons et tournées</h4>
          <div className="ligne">
            <label className="champ">Durée max. d&apos;une tournée (h)<input name="dureeMaxHeures" inputMode="decimal" defaultValue={String(cc.dureeMaxTournee / 60).replace(".", ",")} className="petit" disabled={!modifCuisine} /></label>
            <label className="champ">Portions par conteneur<input name="portionsParConteneur" type="number" min="1" max="500" defaultValue={cc.portionsParConteneur} className="petit" disabled={!modifCuisine} /></label>
            <label className="champ">Vitesse moyenne (km/h)<input name="vitesseMoyenne" type="number" min="15" max="110" defaultValue={cc.vitesseMoyenne} className="petit" disabled={!modifCuisine} /></label>
          </div>
          <div className="ligne">
            <label className="champ">Calcul des trajets<select name="routage" defaultValue={cc.routage} disabled={!modifCuisine}>
              <option value="ESTIMATION">Estimation (sans Internet)</option>
              <option value="OSRM">Itinéraires routiers réels (Internet)</option>
            </select></label>
            <label className="coche"><input type="checkbox" name="eviterPeages" defaultChecked={cc.eviterPeages} disabled={!modifCuisine} /> Éviter les péages</label>
          </div>
          <fieldset className="coches"><legend>Jours de livraison (la veille de la consommation)</legend>
            {[["1", "Lundi"], ["2", "Mardi"], ["3", "Mercredi"], ["4", "Jeudi"], ["5", "Vendredi"], ["6", "Samedi"], ["0", "Dimanche"]].map(([v, l]) => <label key={v} className="coche"><input type="checkbox" name="joursLivraison" value={v} defaultChecked={cc.joursLivraison.includes(Number(v))} disabled={!modifCuisine} /> {l}</label>)}
          </fieldset>
          <h4 style={{ margin: "6px 0 0" }}>Production</h4>
          <fieldset className="coches"><legend>Feuilles de production et de conditionnement</legend>
            <label className="coche"><input type="radio" name="modeProduction" value="CONDITIONNEMENT" defaultChecked={cc.modeProduction !== "POIDS"} disabled={!modifCuisine} /> Au conditionnement : les bacs sont calculés d&apos;après le modèle de chaque fiche</label>
            <label className="coche"><input type="radio" name="modeProduction" value="POIDS" defaultChecked={cc.modeProduction === "POIDS"} disabled={!modifCuisine} /> Au poids : poids par client, la cuisine choisit ses bacs (petites cuisines)</label>
          </fieldset>
          {modifCuisine ? <button>Enregistrer la cuisine</button> : <p className="muted">Réglages réservés au droit Production.</p>}
        </form>
      )}
    </>
  );
}
