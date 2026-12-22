import Link from "next/link";
import { db } from "@/lib/db";
import { MODES_FACTURATION } from "@/lib/repas";
import { exigerSiteGestion, euros } from "@/lib/gestion";

export const dynamic = "force-dynamic";

// Clients livrés par la cuisine centrale et leurs prix de vente
export default async function Page({ params }: { params: Promise<{ site: string }> }) {
  const { site: id } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "prix_clients");
  const clients = await db.etablissement.findMany({ where: { cuisineId: site.id }, include: { tarifs: true }, orderBy: [{ actif: "desc" }, { nom: "asc" }] });
  const b = `/gestion/${site.id}`;
  return (
    <>
      <h2>Clients et prix de vente</h2>
      <p className="sous">Ouvrez un client pour fixer ses prix, au repas, au nombre d&apos;éléments (petite enfance, goûters) ou à l&apos;élément (entrée, plat, dessert…). Un client au repas sans prix propre suit les <Link href={`${b}/factures/tarifs`}>tarifs généraux</Link>.</p>
      {clients.length ? (
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Client</th><th>Type</th><th>Facturation</th><th>Prix HT</th><th></th></tr></thead>
          <tbody>{clients.map((c) => {
            const prix = c.tarifs.filter((t) => t.mode === c.facturation && t.prixHT !== null).map((t) => t.prixHT!);
            const [min, max] = [Math.min(...prix), Math.max(...prix)];
            return (
              <tr key={c.id}>
                <td><Link href={`${b}/clients/${c.id}`}><strong>{c.nom}</strong></Link>{!c.actif && <> <span className="badge gris">inactif</span></>}</td>
                <td>{c.type}</td>
                <td>{MODES_FACTURATION.find((m) => m.code === c.facturation)?.libelle}</td>
                <td>{prix.length ? (min === max ? euros(min, 2) : `de ${euros(min, 2)} à ${euros(max, 2)}`) : c.facturation !== "REPAS" ? <span className="badge orange">à compléter</span> : <span className="muted">tarif général</span>}</td>
                <td><Link className="bouton second" href={`${b}/clients/${c.id}`}>Modifier les prix</Link></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      ) : <p className="muted">Aucun client livré par cette cuisine. Sur la fiche d&apos;un client, choisissez « {site.nom} » dans « Cuisine qui livre » : il apparaîtra ici.</p>}
    </>
  );
}
