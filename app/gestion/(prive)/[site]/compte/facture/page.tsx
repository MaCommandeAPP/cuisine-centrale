import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, moisValide, referentielsGestion } from "@/lib/gestion";
import { rubriquesFrais } from "@/lib/compte";
import { aujourdhuiISO } from "@/lib/dates";
import FormFacture from "@/components/gestion/FormFacture";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; poste?: string; provision?: string }> }) {
  const { site } = await exigerSiteGestion(Number((await params).site) || 0, "frais");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ tva }, { rubriques }, fournisseurs, provisions] = await Promise.all([
    referentielsGestion(), rubriquesFrais(),
    db.depense.findMany({ where: { siteId: site.id, nature: "FRAIS", fournisseur: { not: null } }, distinct: ["fournisseur"], select: { fournisseur: true }, take: 100 }),
    db.provision.findMany({ where: { siteId: site.id }, include: { soldes: { select: { mois: true } } }, orderBy: { id: "asc" } }),
  ]);
  const p = provisions.find((x) => x.id === Number(sp.provision));
  return (
    <>
      <Link href={`/gestion/${site.id}/compte?mois=${mois}&poste=${sp.poste ?? "GENERAUX"}`}>← Compte du mois</Link>
      <h2>Ajouter une facture</h2>
      <p className="sous">Toutes les factures sauf les denrées, qui se saisissent dans Achats.</p>
      <FormFacture siteId={site.id} mois={mois} date={aujourdhuiISO().startsWith(mois) ? aujourdhuiISO() : `${mois}-01`}
        rubriques={rubriques} rubrique={p?.categorie ?? rubriques.find((r) => r.groupe === sp.poste)?.libelle ?? rubriques[0]?.libelle ?? ""}
        tva={tva.map((t) => t.taux)} fournisseurs={fournisseurs.map((f) => f.fournisseur!)} provisionId={p?.id ?? null}
        provisions={provisions.map((x) => ({ id: x.id, categorie: x.categorie, fournisseur: x.fournisseur, libelle: x.libelle, montantHT: x.montantHT, moisDebut: x.moisDebut, moisFin: x.moisFin, soldes: x.soldes }))} />
    </>
  );
}
