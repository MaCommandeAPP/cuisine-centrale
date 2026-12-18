import { supprimerDepense } from "@/lib/actions-gestion";
import { euros, EGALIM } from "@/lib/gestion";

type D = { id: number; date: Date; fournisseur: string | null; categorie: string; libelle: string | null; montantHT: number; tauxTva: number; egalim: string | null; numeroFacture?: string | null; envoi?: { statut: string } | null };
const fmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });

// Liste des achats ou frais d'un mois, avec totaux HT / TVA / TTC
export default function ListeDepenses({ siteId, lignes, denrees }: { siteId: number; lignes: D[]; denrees?: boolean }) {
  const ht = lignes.reduce((t, l) => t + l.montantHT, 0);
  const tva = lignes.reduce((t, l) => t + l.montantHT * l.tauxTva / 100, 0);
  return (
    <div className="tableau"><table className="table-gestion">
      <thead><tr><th>Date</th><th>Fournisseur</th><th>{denrees ? "Famille" : "Catégorie"}</th><th>N° facture</th><th>Libellé</th>{denrees && <th>EGalim</th>}<th className="n">HT</th><th className="n">TVA</th><th className="n">TTC</th><th></th></tr></thead>
      <tbody>
        {lignes.map((l) => (
          <tr key={l.id}>
            <td>{fmt.format(l.date)}</td><td>{l.fournisseur}</td><td>{l.categorie}</td><td>{l.numeroFacture}</td><td>{l.libelle}</td>
            {denrees && <td><span className={`badge egalim-${(l.egalim ?? "NON").toLowerCase()}`}>{EGALIM.find((e) => e.code === l.egalim)?.libelle.split(" (")[0] ?? "Non EGalim"}</span></td>}
            <td className="n">{euros(l.montantHT, 2)}</td><td className="n">{l.tauxTva.toLocaleString("fr-FR")} %</td><td className="n">{euros(l.montantHT * (1 + l.tauxTva / 100), 2)}</td>
            <td>{l.envoi && l.envoi.statut !== "A_CORRIGER"
              ? <span className="badge gris" title="Envoyée au siège : période close">Envoyée</span>
              : <form action={supprimerDepense}><input type="hidden" name="siteId" value={siteId} /><input type="hidden" name="id" value={l.id} /><button className="lien-bouton danger" aria-label="Supprimer">Supprimer</button></form>}</td>
          </tr>
        ))}
        {!lignes.length && <tr><td colSpan={denrees ? 10 : 9} className="muted">Aucune saisie ce mois-ci.</td></tr>}
      </tbody>
      {lignes.length > 0 && <tfoot><tr><td colSpan={denrees ? 6 : 5}>Total</td><td className="n">{euros(ht, 2)}</td><td className="n">{euros(tva, 2)}</td><td className="n">{euros(ht + tva, 2)}</td><td></td></tr></tfoot>}
    </table></div>
  );
}
