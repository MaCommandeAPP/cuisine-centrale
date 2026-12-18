import { exigerSiteGestion, SERVICES_GESTION, TYPES_SITE } from "@/lib/gestion";
import { enregistrerReglagesSite } from "@/lib/actions-gestion";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  const sp = await searchParams;
  const admin = u.role === "ADMIN";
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
        <label className="champ">Objectif de coût denrées par repas (€ HT)<input name="coutDenreeCible" inputMode="decimal" defaultValue={site.coutDenreeCible !== null ? String(site.coutDenreeCible).replace(".", ",") : ""} className="moyen" /></label>
        <button>Enregistrer</button>
      </form>
    </>
  );
}
