import { stocksDe } from "@/lib/stock";
import Link from "next/link";
import { db } from "@/lib/db";
import { contexteCommandes, STATUTS_CF, EN_COURS, totalLignes, euros } from "@/lib/commandes-fournisseurs";
import { aujourdhuiISO, versDate, ajouterJours, formatDate } from "@/lib/dates";
import Icone from "@/components/Icone";

export const dynamic = "force-dynamic";

export default async function Page() {
  const { where, cuisine, site, espace } = await contexteCommandes();
  const stocks = await stocksDe(espace);
  const auj = versDate(aujourdhuiISO());
  const debutMois = versDate(aujourdhuiISO().slice(0, 8) + "01");
  const [ouvertes, mois, sousMini] = await Promise.all([
    db.commandeFournisseur.findMany({ where: { ...where, statut: { in: EN_COURS } }, include: { fournisseur: true, lignes: true, site: true }, orderBy: { dateLivraison: "asc" } }),
    db.commandeFournisseur.findMany({ where: { ...where, statut: { not: "ANNULEE" }, creeLe: { gte: debutMois } }, include: { lignes: true } }),
    cuisine ? db.produit.findMany({ where: { actif: true, stockMini: { gt: 0 } }, include: { fournisseur: true } }).then((ps) => ps.filter((p) => (stocks.get(p.id) ?? 0) < p.stockMini)) : Promise.resolve([]),
  ]);
  const brouillons = ouvertes.filter((c) => c.statut === "BROUILLON");
  const attente = ouvertes.filter((c) => c.statut === "ENVOYEE");
  const aRecevoir = ouvertes.filter((c) => ["ENVOYEE", "CONFIRMEE", "PARTIELLE"].includes(c.statut));
  const retard = aRecevoir.filter((c) => c.dateLivraison < auj);
  const tuiles = [
    { t: "Brouillons à envoyer", v: brouillons.length, l: "/commandes-fournisseurs/commandes?statut=BROUILLON", i: "commandes" },
    { t: "En attente de confirmation", v: attente.length, l: "/commandes-fournisseurs/commandes?statut=ENVOYEE", i: "fournisseurs" },
    { t: "Livraisons attendues (2 jours)", v: aRecevoir.filter((c) => c.dateLivraison <= ajouterJours(auj, 1) && c.dateLivraison >= auj).length, l: "/commandes-fournisseurs/commandes", i: "livraison" },
    { t: "Commandé ce mois (HT)", v: euros(mois.reduce((s, c) => s + totalLignes(c.lignes) + c.fraisPort, 0)), l: "/commandes-fournisseurs/commandes", i: "euro" },
  ];
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Commandes fournisseurs</h2>
          <p className="sous">{cuisine ? "Cuisine centrale" : site?.nom} · besoins calculés depuis les fiches recettes et les commandes clients, bons de commande, envoi par e-mail ou EDI, réception reliée au stock, au HACCP et aux achats.</p>
        </div>
        <div className="ligne">
          {cuisine && <Link className="bouton" href="/commandes-fournisseurs/besoins">Calculer les besoins</Link>}
          <Link className="bouton" href="/commandes-fournisseurs/catalogue">Commander dans le catalogue</Link>
          <Link className="bouton second" href="/commandes-fournisseurs/commandes#nouveau">+ Bon de commande</Link>
        </div>
      </div>
      {retard.length > 0 && <div className="alerte">{retard.length} livraison(s) en retard : {retard.map((c) => <Link key={c.id} href={`/commandes-fournisseurs/commandes/${c.id}`} style={{ marginRight: 8 }}>{c.numero} ({c.fournisseur.nom})</Link>)}</div>}
      {sousMini.length > 0 && <div className="alerte">{sousMini.length} produit(s) sous le stock minimum : {sousMini.slice(0, 6).map((p) => p.nom).join(", ")}{sousMini.length > 6 ? "…" : ""}. <Link href="/commandes-fournisseurs/besoins">Préparer le réassort</Link></div>}
      <div className="grille">
        {tuiles.map((t) => (
          <Link key={t.t} href={t.l} className="carte"><div className="tuile-icone"><Icone nom={t.i} /></div><div className="stat">{t.v}</div><div className="stat-titre">{t.t}</div></Link>
        ))}
      </div>
      <h3>Bons de commande en cours</h3>
      {ouvertes.length ? (
        <div className="carte" style={{ padding: 0 }}>
          <table>
            <thead><tr><th>N°</th><th>Fournisseur</th>{"siteId" in where ? null : <th>Pour</th>}<th>Livraison</th><th>Statut</th><th style={{ textAlign: "right" }}>Montant HT</th></tr></thead>
            <tbody>
              {ouvertes.map((c) => (
                <tr key={c.id}>
                  <td><Link href={`/commandes-fournisseurs/commandes/${c.id}`}>{c.numero}</Link></td>
                  <td>{c.fournisseur.nom}</td>
                  {"siteId" in where ? null : <td>{c.site?.nom ?? "Cuisine centrale"}</td>}
                  <td>{formatDate(c.dateLivraison)}{c.dateLivraison < auj && <span className="badge rouge">en retard</span>}</td>
                  <td><span className={`badge ${STATUTS_CF[c.statut].classe}`}>{STATUTS_CF[c.statut].libelle}</span></td>
                  <td style={{ textAlign: "right" }}>{euros(totalLignes(c.lignes) + c.fraisPort)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="muted">Aucun bon de commande en cours.</p>}
    </>
  );
}
