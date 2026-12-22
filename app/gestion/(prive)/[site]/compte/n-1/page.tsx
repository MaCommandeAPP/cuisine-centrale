import Link from "next/link";
import { db } from "@/lib/db";
import { moisCourant } from "@/lib/gestion";
import { exigerCompte } from "@/lib/compte";
import { POSTES_REFERENCE } from "@/lib/compte-calcul";
import { enregistrerReference, importerReference } from "@/lib/actions-compte";

export const dynamic = "force-dynamic";
const MOIS = ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin", "Juil.", "Août", "Sept.", "Oct.", "Nov.", "Déc."];

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ annee?: string; ok?: string; erreur?: string }> }) {
  const { site } = await exigerCompte(Number((await params).site) || 0);
  const sp = await searchParams;
  const courante = Number(moisCourant().slice(0, 4));
  const annee = /^20\d\d$/.test(sp.annee ?? "") ? Number(sp.annee) : courante - 1;
  const refs = await db.compteReference.findMany({ where: { siteId: site.id, mois: { startsWith: `${annee}-` } } });
  const valeur = (poste: string, m: number) => refs.find((r) => r.poste === poste && Number(r.mois.slice(5)) === m)?.montant;
  const b = `/gestion/${site.id}/compte/n-1`;
  return (
    <>
      <h2>Chiffres N-1</h2>
      <p className="sous">Remplissez ce que l&apos;application n&apos;a pas connu l&apos;an dernier. Une case vide reprend ses propres données, s&apos;il y en a.</p>
      <div className="selecteur-mois">
        <Link className="bouton second" href={`${b}?annee=${annee - 1}`} aria-label="Année précédente">←</Link><strong>{annee}</strong>
        <Link className="bouton second" href={`${b}?annee=${annee + 1}`} aria-label="Année suivante">→</Link>
      </div>
      {sp.ok && <div className="ok">{Number(sp.ok) > 1 ? `${sp.ok} montants importés.` : "Enregistré."}</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerReference} key={`${annee}-${refs.map((r) => r.montant).join()}`}>
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="annee" value={annee} />
        <div className="tableau"><table className="table-gestion cm-n1" data-tableau="defile">
          <thead><tr><th>Montants HT</th>{MOIS.map((m) => <th key={m} className="n">{m}</th>)}</tr></thead>
          <tbody>{POSTES_REFERENCE.map((p) => (
            <tr key={p.code}><td>{p.libelle}</td>{MOIS.map((nom, i) => <td key={nom}><input name={`${p.code}_${i + 1}`} inputMode="decimal" aria-label={`${p.libelle}, ${nom} ${annee}`} defaultValue={valeur(p.code, i + 1)?.toString().replace(".", ",") ?? ""} /></td>)}</tr>
          ))}</tbody>
        </table></div>
        <button>Enregistrer</button>
      </form>
      <form action={importerReference} className="carte" style={{ marginTop: 18 }}>
        <h3 style={{ marginTop: 0 }}>Importer depuis Excel</h3>
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="annee" value={annee} />
        <p className="muted">Une ligne par poste, puis janvier à décembre. Seules les cases remplies du fichier remplacent les montants de {annee}. <a href={`${b}/modele?annee=${annee}`}>Télécharger le modèle</a></p>
        <div className="ligne" style={{ margin: 0 }}><input type="file" name="fichier" accept=".xlsx,.csv" required aria-label="Fichier Excel ou CSV" /><button className="second">Importer</button></div>
      </form>
    </>
  );
}
