import Link from "next/link";
import { db } from "@/lib/db";
import { COULEUR_ENVOI, depensesDesMois, euros, libelleMois } from "@/lib/gestion";
import { rubriquesFrais } from "@/lib/compte";
import { provisionActive, provisionCouvre, type GroupeFrais } from "@/lib/compte-calcul";
import { supprimerDepense } from "@/lib/actions-gestion";
import { arreterProvision, reprendreProvision, solderProvision } from "@/lib/actions-compte";

const jour = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
const ETAT: Record<string, string> = { ENVOYE: "À contrôler", VISE: "Visée", CONTROLE: "Contrôlée", A_CORRIGER: "À corriger" };

/** Factures et provisions d'une ligne de frais du compte, pour un mois. */
export default async function DetailFrais({ siteId, mois, groupe, modifiable }: { siteId: number; mois: string; groupe: GroupeFrais; modifiable: boolean }) {
  const { groupeDe } = await rubriquesFrais();
  const [toutes, provs] = await Promise.all([
    db.depense.findMany({ where: { siteId, nature: "FRAIS", ...depensesDesMois([mois]) }, include: { envoi: { select: { statut: true } } }, orderBy: [{ date: "asc" }, { id: "asc" }] }),
    db.provision.findMany({ where: { siteId, moisDebut: { lte: mois } }, include: { soldes: { include: { depense: { select: { numeroFacture: true, fournisseur: true } } } } }, orderBy: [{ categorie: "asc" }, { id: "asc" }] }),
  ]);
  const factures = toutes.filter((d) => groupeDe(d.categorie) === groupe);
  const provisions = provs.filter((p) => groupeDe(p.categorie) === groupe && provisionCouvre(p, mois));
  const actives = provisions.filter((p) => provisionActive(p, mois)), soldees = provisions.filter((p) => !provisionActive(p, mois));
  const champs = (id: number) => <><input type="hidden" name="siteId" value={siteId} /><input type="hidden" name="mois" value={mois} /><input type="hidden" name="id" value={id} /></>;
  const nom = groupe === "PERSONNEL" ? "Factures de personnel" : "Factures";
  const q = `mois=${mois}&poste=${groupe}`, b = `/gestion/${siteId}/compte`;
  return (
    <>
      <div className="tableau">
        <div className="cm-bloc-titre"><h3>{nom} <span className="cm-nombre">{factures.length}</span></h3><strong>{euros(factures.reduce((t, d) => t + d.montantHT, 0), 2)} HT</strong></div>
        <table className="table-gestion">
          <thead><tr><th>Date</th><th>Fournisseur</th><th>Rubrique</th><th>Facture</th><th className="n">HT</th><th>État</th>{modifiable && <th></th>}</tr></thead>
          <tbody>
            {factures.map((d) => {
              const statut = d.envoi?.statut;
              return (
                <tr key={d.id}><td>{jour.format(d.date)}</td><td><strong>{d.fournisseur}</strong>{d.libelle && <small>{d.libelle}</small>}</td><td>{d.categorie}</td><td>{d.pieceId ? <a href={`/pieces/${d.pieceId}`} target="_blank" rel="noreferrer">{d.numeroFacture ?? "Ouvrir"}</a> : d.numeroFacture}</td><td className="n">{euros(d.montantHT, 2)}</td>
                  <td><span className={`badge ${statut ? COULEUR_ENVOI[statut] : "gris"}`}>{statut ? ETAT[statut] : "À envoyer"}</span></td>
                  {modifiable && <td>{(!statut || statut === "A_CORRIGER") && <form action={supprimerDepense}>{champs(d.id)}<button className="lien-bouton danger">Supprimer</button></form>}</td>}</tr>
              );
            })}
            {!factures.length && <tr><td colSpan={7} className="muted">Aucune facture en {libelleMois(mois).toLowerCase()}.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="tableau">
        <div className="cm-bloc-titre"><h3>Provisions <span className="cm-nombre">{actives.length}</span></h3><strong>{euros(actives.reduce((t, p) => t + p.montantHT, 0), 2)} HT</strong></div>
        <table className="table-gestion">
          <thead><tr><th>Rubrique</th><th>Fournisseur</th><th>Répétition</th><th className="n">HT</th>{modifiable && <th></th>}</tr></thead>
          <tbody>
            {actives.map((p) => {
              const repetee = p.moisFin !== p.moisDebut;
              return (
                <tr key={p.id}><td>{p.categorie}</td><td><strong>{p.fournisseur}</strong>{p.libelle && <small>{p.libelle}</small>}</td>
                  <td><span className={`badge ${repetee ? "violet" : "gris"}`}>{repetee ? "Chaque mois" : "Ce mois-ci"}</span>{repetee && p.moisFin && <small>jusqu&apos;à {libelleMois(p.moisFin, true).toLowerCase()}</small>}</td>
                  <td className="n">{euros(p.montantHT, 2)}</td>
                  {modifiable && <td><div className="cm-actions"><Link href={`${b}/facture?${q}&provision=${p.id}`}>Facture reçue</Link><Link href={`${b}/provision?${q}&id=${p.id}`}>Modifier</Link>
                    <form action={solderProvision}>{champs(p.id)}<button className="lien-bouton" title="Pas de facture ce mois-ci : la provision ne compte plus pour ce mois">Annuler ce mois</button></form>
                    {repetee && <form action={arreterProvision}>{champs(p.id)}<button className="lien-bouton danger" title="La provision ne compte plus à partir de ce mois">Arrêter</button></form>}
                    {!repetee && <form action={arreterProvision}>{champs(p.id)}<button className="lien-bouton danger">Supprimer</button></form>}</div></td>}</tr>
              );
            })}
            {soldees.map((p) => {
              const s = p.soldes.find((x) => x.mois === mois)!;
              return (
                <tr key={p.id} className="inactif"><td>{p.categorie}</td><td>{p.fournisseur}{p.libelle && <small>{p.libelle}</small>}</td>
                  <td colSpan={2}>{s.depenseId ? `Remplacée par la facture ${s.depense?.numeroFacture ?? s.depense?.fournisseur ?? "reçue"}` : "Annulée ce mois-ci"} ({euros(p.montantHT, 2)})</td>
                  {modifiable && <td><form action={reprendreProvision}>{champs(p.id)}<button className="lien-bouton">Remettre</button></form></td>}</tr>
              );
            })}
            {!provisions.length && <tr><td colSpan={5} className="muted">Aucune provision.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
