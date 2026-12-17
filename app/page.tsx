import Link from "next/link";
import { db } from "@/lib/db";
import { verrouillerCommandesEchues } from "@/lib/production";
import { aujourdhuiISO, versDate, ajouterJours, versISO } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page() {
  await verrouillerCommandesEchues();
  const demain = ajouterJours(versDate(aujourdhuiISO()), 1);
  const [etabs, recettes, produits, convives, cmdDemain, incompletes] = await Promise.all([
    db.etablissement.count({ where: { actif: true } }),
    db.recette.count({ where: { actif: true } }),
    db.produit.count({ where: { actif: true } }),
    db.typeConvive.count({ where: { actif: true } }),
    db.commande.findMany({ where: { date: demain }, include: { lignes: true } }),
    db.recette.count({ where: { actif: true, ingredients: { none: {} } } }),
  ]);
  const portions = cmdDemain.reduce((s, c) => s + c.lignes.reduce((t, l) => t + l.quantite, 0), 0);
  const tuiles = [
    { t: "Établissements actifs", v: etabs, l: "/admin/etablissements" },
    { t: "Fiches recettes", v: recettes, l: "/admin/recettes" },
    { t: "Produits au catalogue", v: produits, l: "/admin/produits" },
    { t: "Types de convives", v: convives, l: "/admin/convives" },
    { t: "Commandes pour demain", v: cmdDemain.length, l: `/commandes?date=${versISO(demain)}` },
    { t: "Portions pour demain", v: portions, l: `/production?date=${versISO(demain)}` },
  ];
  return (
    <>
      <h2>Tableau de bord</h2>
      <p className="sous">Vue d'ensemble de la cuisine centrale.</p>
      {incompletes > 0 && <div className="alerte">{incompletes} fiche(s) recette sans ingrédient. <Link href="/admin/recettes">Les compléter</Link></div>}
      <div className="grille">
        {tuiles.map((x) => <Link key={x.t} href={x.l} className="carte"><div className="stat">{x.v.toLocaleString("fr-FR")}</div><div className="muted">{x.t}</div></Link>)}
      </div>
    </>
  );
}
