import Link from "next/link";
import { db } from "@/lib/db";
import { contexteCommandes, STATUTS_CF, MODES_ENVOI, totalLignes, euros } from "@/lib/commandes-fournisseurs";
import { creerCommande } from "@/lib/actions-commandes-fournisseurs";
import { formatDate } from "@/lib/dates";
import FiltreTableau from "@/components/FiltreTableau";

export const dynamic = "force-dynamic";
const sansAccent = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export default async function Page({ searchParams }: { searchParams: Promise<{ crees?: string; erreur?: string; statut?: string }> }) {
  const { where } = await contexteCommandes();
  const sp = await searchParams;
  const [commandes, fournisseurs] = await Promise.all([
    db.commandeFournisseur.findMany({ where, include: { fournisseur: true, lignes: true, site: true }, orderBy: { id: "desc" }, take: 300 }),
    db.fournisseur.findMany({ orderBy: { nom: "asc" }, include: { _count: { select: { produits: true } } } }),
  ]);
  const tous = !("siteId" in where);
  return (
    <>
      <div className="entete-page">
        <div><h2>Bons de commande</h2><p className="sous">Tous les bons de commande, du brouillon à la réception.</p></div>
        <div className="ligne" style={{ margin: 0 }}><Link className="bouton" href="/commandes-fournisseurs/catalogue">Catalogue de commande</Link><Link className="bouton second" href="/commandes-fournisseurs">← Tableau de bord</Link></div>
      </div>
      {sp.crees && <div className="ok">{sp.crees} bon(s) de commande créé(s) en brouillon : vérifiez-les puis envoyez-les.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={creerCommande} className="carte ligne" id="nouveau">
        <label className="champ">Nouveau bon de commande chez
          <select name="fournisseurId" required defaultValue="">
            <option value="" disabled>Choisir un fournisseur</option>
            {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom} ({f._count.produits} produit(s) · {MODES_ENVOI[f.modeEnvoi]?.split(" ")[0]})</option>)}
          </select>
        </label>
        <button>Créer le brouillon</button>
        <Link href="/admin/fournisseurs" className="muted">Fiches fournisseurs (franco, jours de livraison, EDI)</Link>
      </form>
      <FiltreTableau cible="liste-bc" filtres={Object.entries(STATUTS_CF).map(([k, v]) => ({ valeur: k, libelle: v.libelle }))} placeholder="Rechercher un n°, un fournisseur…" initial={sp.statut ?? ""} />
      <div className="carte" style={{ padding: 0 }}>
        <table id="liste-bc">
          <thead><tr><th>N°</th><th>Fournisseur</th>{tous && <th>Pour</th>}<th>Créé le</th><th>Livraison</th><th>Envoi</th><th>Statut</th><th style={{ textAlign: "right" }}>Montant HT</th></tr></thead>
          <tbody>
            {commandes.map((c) => (
              <tr key={c.id} data-texte={sansAccent(`${c.numero} ${c.fournisseur.nom} ${c.site?.nom ?? "cuisine centrale"} ${c.referenceFournisseur ?? ""}`)} data-filtre={c.statut}>
                <td><Link href={`/commandes-fournisseurs/commandes/${c.id}`}>{c.numero}</Link>{c.origine === "BESOINS" && <span className="badge cyan">besoins</span>}{c.origine === "CATALOGUE" && <span className="badge gris">catalogue</span>}</td>
                <td>{c.fournisseur.nom}</td>
                {tous && <td>{c.site?.nom ?? "Cuisine centrale"}</td>}
                <td>{formatDate(c.creeLe)}</td>
                <td>{formatDate(c.dateLivraison)}</td>
                <td>{MODES_ENVOI[c.modeEnvoi]?.split(" ")[0]}</td>
                <td><span className={`badge ${STATUTS_CF[c.statut].classe}`}>{STATUTS_CF[c.statut].libelle}</span></td>
                <td style={{ textAlign: "right" }}>{euros(totalLignes(c.lignes) + c.fraisPort)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!commandes.length && <p className="muted" style={{ padding: 16 }}>Aucun bon de commande pour l&apos;instant.</p>}
      </div>
    </>
  );
}
