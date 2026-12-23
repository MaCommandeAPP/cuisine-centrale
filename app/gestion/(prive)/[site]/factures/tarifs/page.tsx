import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, SERVICES_GESTION, SERVICE_DU_REPAS } from "@/lib/gestion";
import { enregistrerTarifsRepas } from "@/lib/actions-gestion";

export const dynamic = "force-dynamic";
const nombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 3 });

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "factures");
  const sp = await searchParams;
  const [tarifs, tva, saisis] = await Promise.all([
    db.tarifRepas.findMany({ where: { siteId: site.id } }),
    db.tauxTva.findMany({ where: { actif: true }, orderBy: { taux: "asc" } }),
    db.frequentation.findMany({ where: { siteId: site.id }, distinct: ["categorie"], select: { categorie: true } }),
  ]);
  // Cuisine centrale : les repas livrés aux clients se facturent par repas (déjeuner, dîner) et type de convive des commandes
  const typesConvives = site.accesCuisineCentrale ? (await db.typeConvive.findMany({ orderBy: { ordre: "asc" }, select: { nom: true } })).map((t) => t.nom) : [];
  const services = SERVICES_GESTION.filter((s) => site.services.includes(s) || (site.accesCuisineCentrale && Object.values(SERVICE_DU_REPAS).includes(s)));
  const convives = [...new Set([...site.convives, ...saisis.map((x) => x.categorie), ...typesConvives])];
  const tarif = (s: string, c: string) => tarifs.find((t) => t.service === s && t.convive === c);
  return (
    <>
      <Link href={`/gestion/${site.id}/factures`}>← Factures</Link>
      <h2>{site.accesCuisineCentrale ? "Tarifs généraux" : "Tarifs et client de la facture mensuelle"}</h2>
      {site.accesCuisineCentrale
        ? <p className="sous">Ces prix servent aux factures des clients livrés (repas du midi = Déjeuner, du soir = Dîner, par type de convive des commandes), sauf pour un client qui a ses <Link href={`/gestion/${site.id}/clients`}>propres prix</Link>. Le nom et l&apos;adresse de facturation de chaque client se règlent sur sa fiche client.</p>
        : <p className="sous">Chaque mois, la facture des repas reprend les effectifs saisis (un repas par convive et par service) et les multiplie par ces prix. Laissez vide un prix qui ne se facture pas.</p>}
      {sp.ok && <div className="ok">Tarifs enregistrés.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerTarifsRepas} className="carte formulaire">
        <input type="hidden" name="siteId" value={site.id} />
        {!site.accesCuisineCentrale && <>
        <h3 style={{ margin: 0 }}>Client facturé</h3>
        <div className="ligne">
          <label className="champ large">Nom du client<input name="clientNom" defaultValue={site.clientNom ?? ""} placeholder="Mairie de…, établissement…" /></label>
          <label className="champ large">Adresse<input name="clientAdresse" defaultValue={site.clientAdresse ?? ""} /></label>
        </div>
        <div className="ligne">
          <label className="champ">SIRET du client<input name="clientSiret" defaultValue={site.clientSiret ?? ""} /></label>
          <label className="champ">TVA intracom. du client<input name="clientTva" defaultValue={site.clientTva ?? ""} /></label>
        </div>
        </>}
        <h3 style={{ marginBottom: 0 }}>Prix par repas</h3>
        <div className="tableau"><table className="table-gestion table-tarifs">
          <thead><tr><th>Service</th><th>Convive</th><th className="n">Prix HT par repas (€)</th><th>TVA</th></tr></thead>
          <tbody>
            {services.flatMap((s) => convives.map((c, k) => {
              const t = tarif(s, c), cle = `${s}|${c}`;
              return (
                <tr key={cle} className={k === 0 ? "debut-groupe" : ""}>
                  <td>{k === 0 ? <strong>{s}</strong> : ""}</td><td>{c}<input type="hidden" name="cle" value={cle} /></td>
                  <td className="n"><input name={`prix|${cle}`} inputMode="decimal" defaultValue={t ? String(t.prixHT).replace(".", ",") : ""} className="petit" aria-label={`Prix ${s} ${c}`} /></td>
                  <td><select name={`tva|${cle}`} defaultValue={String(t?.tauxTva ?? (site.type.includes("scolaire") ? 5.5 : 10))} aria-label={`TVA ${s} ${c}`}>{tva.map((x) => <option key={x.id} value={x.taux}>{nombre(x.taux)} %</option>)}</select></td>
                </tr>
              );
            }))}
          </tbody>
        </table></div>
        <p className="muted" style={{ margin: 0 }}>TVA : 5,5 % pour les repas scolaires fournis par un prestataire, 10 % pour la restauration sur place et les cantines d&apos;entreprise (à vérifier selon votre situation).</p>
        <button>Enregistrer</button>
      </form>
    </>
  );
}
