import { ChoixModules } from "@/components/FormCodeGestion";
import { exigerSiteGestion, SERVICES_GESTION, TYPES_SITE, referentielsGestion } from "@/lib/gestion";
import { enregistrerReglagesSite } from "@/lib/actions-gestion";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  const sp = await searchParams;
  const admin = u.role === "ADMIN";
  const { convives } = await referentielsGestion();
  const listeConvives = [...new Set([...site.convives, ...convives])];
  return (
    <>
      <h2>Réglages du site</h2>
      {sp.ok && <div className="ok">Réglages enregistrés.</div>}
      <form action={enregistrerReglagesSite} className="carte formulaire" style={{ maxWidth: 640 }}>
        <input type="hidden" name="siteId" value={site.id} />
        <label className="champ">Nom du site<input name="nom" defaultValue={site.nom} disabled={!admin} /></label>
        <label className="champ">Type<select name="type" defaultValue={site.type} disabled={!admin}>{TYPES_SITE.map((t) => <option key={t}>{t}</option>)}</select></label>
        {!admin && <p className="muted">Le nom, le type et le code de gestion ({site.code}) sont gérés par l'administrateur.</p>}
        <label className="champ">Adresse<input name="adresse" defaultValue={site.adresse ?? ""} /></label>
        <label className="champ">Responsable<input name="responsable" defaultValue={site.responsable ?? ""} /></label>
        <fieldset className="coches"><legend>Services assurés</legend>
          {SERVICES_GESTION.map((s) => <label key={s} className="coche"><input type="checkbox" name="services" value={s} defaultChecked={site.services.includes(s)} /> {s}</label>)}
        </fieldset>
        <fieldset className="coches"><legend>Convives servis (colonnes des effectifs){!admin && " : réglés par l'administrateur"}</legend>
          {listeConvives.map((c) => <label key={c} className="coche"><input type="checkbox" name="convives" value={c} defaultChecked={site.convives.includes(c)} disabled={!admin} /> {c}</label>)}
        </fieldset>
        <ChoixModules cuisine={site.accesCuisineCentrale} estCuisine={site.type === "Cuisine centrale"} modules={site.modules} desactive={!admin} />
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
    </>
  );
}
