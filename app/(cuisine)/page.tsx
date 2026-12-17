import { exigerRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { verrouillerCommandesEchues } from "@/lib/production";
import { aujourdhuiISO, versDate, ajouterJours, versISO, jourSemaine, formatDate } from "@/lib/dates";
import Icone from "@/components/Icone";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await exigerRole("ADMIN", "CUISINE");
  await verrouillerCommandesEchues();
  const demain = ajouterJours(versDate(aujourdhuiISO()), 1);
  const [etabs, recettes, produits, cmdDemain, sansIngredient, attendus] = await Promise.all([
    db.etablissement.count({ where: { actif: true } }),
    db.recette.count({ where: { actif: true } }),
    db.produit.count({ where: { actif: true } }),
    db.commande.findMany({ where: { date: demain }, include: { lignes: true, etablissement: true } }),
    db.recette.count({ where: { actif: true, ingredients: { none: {} } } }),
    db.serviceEtablissement.findMany({ where: { jour: jourSemaine(demain), etablissement: { actif: true } }, include: { etablissement: true } }),
  ]);
  const portions = cmdDemain.reduce((s, c) => s + c.lignes.reduce((t, l) => t + l.quantite, 0), 0);
  const manquantes = attendus.filter((a) => !cmdDemain.some((c) => c.etablissementId === a.etablissementId && c.repas === a.repas && c.statut !== "BROUILLON"));
  const tuiles = [
    { t: "Commandes pour demain", v: `${cmdDemain.filter((c) => c.statut !== "BROUILLON").length} / ${attendus.length}`, l: `/commandes?date=${versISO(demain)}`, i: "commandes" },
    { t: "Portions pour demain", v: portions.toLocaleString("fr-FR"), l: `/production?date=${versISO(demain)}`, i: "production" },
    { t: "Établissements actifs", v: etabs, l: "/admin/etablissements", i: "etablissements" },
    { t: "Fiches recettes", v: recettes, l: "/admin/recettes", i: "recettes" },
    { t: "Produits au catalogue", v: produits, l: "/admin/produits", i: "produits" },
  ];
  return (
    <>
      <h2>Bonjour {u.nom.split(" ")[0]}</h2>
      <p className="sous">Préparation du {formatDate(demain).toLowerCase()}.</p>
      {sansIngredient > 0 && u.role === "ADMIN" && <div className="alerte">{sansIngredient} fiche(s) recette sans ingrédient. <Link href="/admin/recettes">Les compléter</Link></div>}
      <div className="grille">
        {tuiles.map((x) => (
          <Link key={x.t} href={x.l} className="carte">
            <div className="tuile-icone"><Icone nom={x.i} /></div>
            <div className="stat">{x.v}</div><div className="stat-titre">{x.t}</div>
          </Link>
        ))}
      </div>
      <h3>Commandes non reçues pour demain</h3>
      {manquantes.length === 0 ? <div className="ok">Toutes les commandes attendues sont arrivées.</div> : (
        <div className="tableau"><table>
          <thead><tr><th>Établissement</th><th>Repas</th><th>Contact</th><th></th></tr></thead>
          <tbody>{manquantes.map((m) => (
            <tr key={m.id}><td>{m.etablissement.nom}</td><td>{m.repas === "MIDI" ? "Midi" : "Soir"}</td><td>{m.etablissement.contact ?? ""} {m.etablissement.email && <a href={`mailto:${m.etablissement.email}`}>{m.etablissement.email}</a>}</td>
              <td><Link href={`/commandes/${m.etablissementId}/${versISO(demain)}/${m.repas}`}>Saisir</Link></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
