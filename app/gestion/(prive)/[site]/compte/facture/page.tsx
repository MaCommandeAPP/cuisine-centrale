import Link from "next/link";
import { db } from "@/lib/db";
import { moisValide, referentielsGestion } from "@/lib/gestion";
import { exigerSaisie, moduleDuGroupe, pageDuGroupe, rubriquesFrais } from "@/lib/compte";
import { aujourdhuiISO } from "@/lib/dates";
import FormFacture from "@/components/gestion/FormFacture";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; poste?: string; provision?: string; mission?: string }> }) {
  const { site, ouvert } = await exigerSaisie(Number((await params).site) || 0);
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [{ tva }, { rubriques: toutes, groupeDe }, fournisseurs, toutesProvisions, missions] = await Promise.all([
    referentielsGestion(), rubriquesFrais(),
    db.depense.findMany({ where: { siteId: site.id, nature: "FRAIS", fournisseur: { not: null } }, distinct: ["fournisseur"], select: { fournisseur: true }, take: 100 }),
    db.provision.findMany({ where: { siteId: site.id }, include: { soldes: { select: { mois: true } } }, orderBy: { id: "asc" } }),
    ouvert("personnel") ? db.missionInterim.findMany({ where: { siteId: site.id, depenseId: null }, orderBy: [{ debut: "asc" }, { id: "asc" }] }) : [],
  ]);
  const rubriques = toutes.filter((r) => ouvert(moduleDuGroupe(r.groupe))), provisions = toutesProvisions.filter((x) => ouvert(moduleDuGroupe(groupeDe(x.categorie))));
  const mission = missions.find((m) => m.id === Number(sp.mission));
  const poste = mission ? "PERSONNEL" : sp.poste ?? (ouvert("frais") ? "GENERAUX" : "PERSONNEL");
  const p = provisions.find((x) => x.id === Number(sp.provision));
  return (
    <>
      <Link href={pageDuGroupe(site.id, poste, mois, "interim")}>← {poste === "PERSONNEL" ? "Personnel et intérim" : "Compte du mois"}</Link>
      <h2>Ajouter une facture</h2>
      <p className="sous">Toutes les factures sauf les denrées, qui se saisissent dans Achats. Choisissez le fichier : une facture électronique remplit les cases toute seule.</p>
      <FormFacture siteId={site.id} mois={mois} date={aujourdhuiISO().startsWith(mois) ? aujourdhuiISO() : `${mois}-01`}
        rubriques={rubriques} rubrique={p?.categorie ?? rubriques.find((r) => r.groupe === poste)?.libelle ?? rubriques[0]?.libelle ?? ""}
        tva={tva.map((t) => t.taux)} missions={missions.map((m) => ({ id: m.id, mois: m.mois, nom: m.nom, agence: m.agence, debut: m.debut.toISOString().slice(0, 10), fin: m.fin.toISOString().slice(0, 10), heuresPrevues: m.heuresPrevues, tauxHT: m.tauxHT }))} missionId={mission?.id ?? null}
        fournisseurs={fournisseurs.map((f) => f.fournisseur!)} provisionId={p?.id ?? null}
        provisions={provisions.map((x) => ({ id: x.id, categorie: x.categorie, fournisseur: x.fournisseur, libelle: x.libelle, montantHT: x.montantHT, moisDebut: x.moisDebut, moisFin: x.moisFin, soldes: x.soldes }))} />
    </>
  );
}
