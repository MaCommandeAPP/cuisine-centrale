import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, libelleMois, moisValide } from "@/lib/gestion";
import { rubriquesFrais } from "@/lib/compte";
import { enregistrerProvision } from "@/lib/actions-compte";
import ChoixRubrique from "@/components/gestion/ChoixRubrique";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; poste?: string; id?: string; erreur?: string }> }) {
  const { site } = await exigerSiteGestion(Number((await params).site) || 0, "frais");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const { rubriques, groupeDe } = await rubriquesFrais();
  const p = sp.id ? await db.provision.findFirst({ where: { id: Number(sp.id) || 0, siteId: site.id } }) : null;
  const poste = p ? groupeDe(p.categorie) : sp.poste ?? "GENERAUX";
  const repetee = p ? p.moisFin !== p.moisDebut : true;
  return (
    <>
      <Link href={`/gestion/${site.id}/compte?mois=${mois}&poste=${poste}`}>← Compte du mois</Link>
      <h2>{p ? "Modifier la provision" : "Ajouter une provision"}</h2>
      <p className="sous">{p && p.moisDebut < mois ? `Le changement s'applique à partir de ${libelleMois(mois).toLowerCase()} ; les mois d'avant ne bougent pas.` : "Une charge que vous attendez : elle compte dans l'estimation jusqu'à l'arrivée de la facture."}</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerProvision} className="carte" style={{ maxWidth: 760 }}>
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} /><input type="hidden" name="id" value={p?.id ?? ""} />
        <div className="ligne">
          <label className="champ">Rubrique<ChoixRubrique rubriques={rubriques} defaut={p?.categorie ?? rubriques.find((r) => r.groupe === poste)?.libelle} /></label>
          <label className="champ">Montant HT par mois<input name="montantHT" inputMode="decimal" required className="moyen" defaultValue={p ? String(p.montantHT).replace(".", ",") : ""} /></label>
        </div>
        <div className="ligne">
          <label className="champ">Fournisseur<input name="fournisseur" defaultValue={p?.fournisseur ?? ""} /></label>
          <label className="champ large">Description<input name="libelle" defaultValue={p?.libelle ?? ""} placeholder="Prime annuelle ÷ 12, estimation du relevé…" /></label>
        </div>
        <div className="ligne">
          <label className="champ">Répétition<select name="repetition" defaultValue={repetee ? "MOIS" : "UNE"}><option value="MOIS">Chaque mois</option><option value="UNE">{libelleMois(mois)} seulement</option></select></label>
          <label className="champ">Dernier mois (si répétée)<input type="month" name="moisFin" min={mois} defaultValue={repetee ? p?.moisFin ?? "" : ""} /></label>
          <button>Enregistrer</button>
        </div>
        <p className="muted" style={{ margin: 0 }}>Sans dernier mois, la provision continue jusqu&apos;à ce que vous l&apos;arrêtiez.</p>
      </form>
    </>
  );
}
