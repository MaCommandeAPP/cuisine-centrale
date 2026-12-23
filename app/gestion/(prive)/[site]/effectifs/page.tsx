import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisValide, joursDuMois, clientsDesEffectifs, debutMois, moisSuivant } from "@/lib/gestion";
import { enregistrerFrequentation, reprendreEffectifsCommandes } from "@/lib/actions-gestion";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Verrou from "@/components/gestion/Verrou";

export const dynamic = "force-dynamic";

const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; service?: string; ok?: string; repris?: string; erreur?: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "effectifs");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const service = site.services.includes(sp.service ?? "") ? sp.service! : site.services[0] ?? "Déjeuner";
  const { convives } = await referentielsGestion();
  const saisies = await db.frequentation.findMany({ where: { siteId: site.id, service, date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } } });
  const parService = await db.frequentation.groupBy({ by: ["service"], where: { siteId: site.id, date: { gte: debutMois(mois), lt: debutMois(moisSuivant(mois)) } }, _sum: { nbRepas: true } });
  // Colonnes : convives choisis pour le site (et toute catégorie déjà saisie, pour ne rien masquer)
  const categories = [...new Set([...(site.convives.length ? site.convives : convives), ...saisies.map((s) => s.categorie)])];
  const clients = await db.etablissement.count({ where: clientsDesEffectifs(site) });
  const n = joursDuMois(mois);
  const valeur = (j: number, c: string) => saisies.find((s) => s.date.getUTCDate() === j && s.categorie === c)?.nbRepas;
  const totalCat = (c: string) => saisies.filter((s) => s.categorie === c).reduce((t, s) => t + s.nbRepas, 0);
  const b = `/gestion/${site.id}/effectifs`;
  return (
    <>
      <h2>Effectifs</h2>
      <p className="sous">Nombre de convives servis par jour, pour chaque type de convive du site. Un onglet par service. Laissez vide les jours sans service ; Tabulation pour passer d'une case à l'autre.</p>
      <SelecteurMois mois={mois} base={b} extra={`&service=${encodeURIComponent(service)}`} />
      <Verrou siteId={site.id} mois={mois} compte={site.modules.includes("frais") || site.modules.includes("pilotage")}>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {(site.accesCuisineCentrale || clients > 0) && (
        <form action={reprendreEffectifsCommandes} className="carte ligne">
          <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} />
          <span style={{ flex: 1 }}>{site.accesCuisineCentrale ? "Cuisine centrale : reprenez les repas commandés par les clients que vous livrez" : "Reprenez les repas commandés à la cuisine centrale pour ce site"} (déjeuner et dîner, par type de convive, jusqu&apos;à aujourd&apos;hui). Les jours déjà saisis pour ces services et convives sont remplacés.</span>
          <button className="second">Reprendre depuis les commandes</button>
        </form>
      )}
      {sp.repris && <div className="ok">{Number(sp.repris).toLocaleString("fr-FR")} repas repris des commandes.</div>}
      {sp.ok && <div className="ok">Effectifs enregistrés. <Link href={`/gestion/${site.id}/factures?mois=${mois}`}>{site.accesCuisineCentrale ? "Voir les factures du mois" : "Voir la facture des repas du mois"}</Link></div>}
      <div className="onglets">
        {site.services.map((s) => (
          <Link key={s} href={`${b}?mois=${mois}&service=${encodeURIComponent(s)}`} className={s === service ? "actif" : ""}>
            {s}<span className="compte">{(parService.find((p) => p.service === s)?._sum.nbRepas ?? 0).toLocaleString("fr-FR")}</span>
          </Link>
        ))}
      </div>
      <form action={enregistrerFrequentation} className="carte">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} /><input type="hidden" name="service" value={service} />
        {categories.map((c) => <input key={c} type="hidden" name="categorie" value={c} />)}
        <div className="tableau-defilant">
          <table className="grille-saisie">
            <thead><tr><th>Jour</th>{categories.map((c) => <th key={c} className="n">{c}</th>)}<th className="n">Total</th></tr></thead>
            <tbody>
              {Array.from({ length: n }, (_, i) => i + 1).map((j) => {
                const d = new Date(Date.UTC(Number(mois.slice(0, 4)), Number(mois.slice(5)) - 1, j));
                const we = d.getUTCDay() === 0 || d.getUTCDay() === 6;
                const tot = categories.reduce((t, c) => t + (valeur(j, c) ?? 0), 0);
                return (
                  <tr key={j} className={we ? "weekend" : ""}>
                    <td>{JOURS[d.getUTCDay()]} {j}</td>
                    {categories.map((c, k) => <td key={c} className="n"><input name={`n_${j}_${k}`} type="number" min="0" defaultValue={valeur(j, c) ?? ""} className="petit" aria-label={`${c}, ${j}`} /></td>)}
                    <td className="n">{tot ? tot.toLocaleString("fr-FR") : ""}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td>Total du mois</td>{categories.map((c) => <td key={c} className="n">{totalCat(c).toLocaleString("fr-FR")}</td>)}<td className="n"><strong>{saisies.reduce((t, s) => t + s.nbRepas, 0).toLocaleString("fr-FR")}</strong></td></tr></tfoot>
          </table>
        </div>
        <div className="barre-actions"><button>Enregistrer les effectifs · {service}</button></div>
      </form>
      </Verrou>
    </>
  );
}
