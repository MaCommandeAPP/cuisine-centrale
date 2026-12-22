"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { enregistrerFactureFrais } from "@/lib/actions-compte";
import { provisionActive } from "@/lib/compte-calcul";
import ChoixRubrique, { type Rubrique } from "./ChoixRubrique";

type Provision = { id: number; categorie: string; fournisseur: string | null; libelle: string | null; montantHT: number; moisDebut: string; moisFin: string | null; soldes: { mois: string }[] };
type Ligne = { cle: number; categorie: string; ht: string; tva: string };
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const nombre = (v: string) => Number(v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".")) || 0;

/** Facture hors denrées : aperçu de la pièce, répartition sur plusieurs rubriques, provisions remplacées. */
export default function FormFacture({ siteId, mois, date, rubriques, rubrique, tva, fournisseurs, provisions, provisionId }: {
  siteId: number; mois: string; date: string; rubriques: Rubrique[]; rubrique: string; tva: number[]; fournisseurs: string[]; provisions: Provision[]; provisionId: number | null;
}) {
  const [etat, envoyer, enCours] = useActionState(enregistrerFactureFrais, {});
  const [lignes, setLignes] = useState<Ligne[]>([{ cle: 0, categorie: rubrique, ht: "", tva: "20" }]);
  const [moisCompte, setMois] = useState(mois);
  const [cochees, setCochees] = useState<number[]>(provisionId ? [provisionId] : []);
  const [apercu, setApercu] = useState<{ url: string; image: boolean } | null>(null);
  const suivante = useRef(1);
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu.url); }, [apercu]);

  const changer = (cle: number, x: Partial<Ligne>) => setLignes((l) => l.map((y) => (y.cle === cle ? { ...y, ...x } : y)));
  const ht = lignes.reduce((t, l) => t + nombre(l.ht), 0), totalTva = lignes.reduce((t, l) => t + (nombre(l.ht) * nombre(l.tva)) / 100, 0);
  const proposees = provisions.filter((p) => provisionActive(p, moisCompte) && lignes.some((l) => l.categorie === p.categorie));
  const attendue = provisions.find((p) => p.id === provisionId);

  return (
    // Envoi à la main : en cas d'erreur, la saisie et le fichier choisi restent en place
    <form className="cm-facture" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => envoyer(f)); }}>
      <input type="hidden" name="siteId" value={siteId} />
      <div className="cm-piece">
        {apercu ? (apercu.image ? <img src={apercu.url} alt="Facture choisie" /> : <iframe src={apercu.url} title="Facture choisie" />) : <p>L&apos;aperçu de la facture s&apos;affiche ici.</p>}
        <label className="champ">Facture en PDF ou en photo (4 Mo maximum)
          <input type="file" name="piece" accept="application/pdf,image/jpeg,image/png" onChange={(e) => { const x = e.target.files?.[0]; setApercu(x ? { url: URL.createObjectURL(x), image: x.type.startsWith("image/") } : null); }} />
        </label>
        {apercu && <a href={apercu.url} target="_blank" rel="noreferrer">Ouvrir en grand</a>}
      </div>
      <div className="carte">
        {etat.erreur && <div className="erreur" role="alert">{etat.erreur}</div>}
        <div className="cm-champs">
          <label className="champ">Fournisseur<input name="fournisseur" list="cm-fournisseurs" required defaultValue={attendue?.fournisseur ?? ""} /></label>
          <label className="champ">N° de facture<input name="numeroFacture" /></label>
          <label className="champ">Date<input type="date" name="date" defaultValue={date} required /></label>
          <label className="champ">Échéance<input type="date" name="echeance" /></label>
          <label className="champ">Mois du compte<input type="month" name="mois" value={moisCompte} onChange={(e) => setMois(e.target.value)} required /></label>
          <label className="champ">Libellé<input name="libelle" defaultValue={attendue?.libelle ?? ""} /></label>
        </div>
        <datalist id="cm-fournisseurs">{fournisseurs.map((f) => <option key={f} value={f} />)}</datalist>
        <h3>Répartition</h3>
        <table className="table-gestion cm-repartition">
          <thead><tr><th>Rubrique</th><th className="n">HT</th><th className="n">TVA</th><th></th></tr></thead>
          <tbody>{lignes.map((l, i) => (
            <tr key={l.cle}>
              <td><ChoixRubrique rubriques={rubriques} valeur={l.categorie} onChange={(categorie) => changer(l.cle, { categorie })} label={`Rubrique ${i + 1}`} /></td>
              <td className="n"><input name="montantHT" placeholder="HT" inputMode="decimal" required value={l.ht} onChange={(e) => changer(l.cle, { ht: e.target.value })} aria-label={`Montant HT ${i + 1}`} /></td>
              <td className="n"><select name="tauxTva" value={l.tva} onChange={(e) => changer(l.cle, { tva: e.target.value })} aria-label={`TVA ${i + 1}`}>{tva.map((t) => <option key={t} value={t}>{t.toLocaleString("fr-FR")} %</option>)}</select></td>
              <td>{lignes.length > 1 && <button type="button" className="lien-bouton danger" onClick={() => setLignes((x) => x.filter((y) => y.cle !== l.cle))} aria-label={`Retirer la rubrique ${i + 1}`}>✕</button>}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr><td><button type="button" className="lien-bouton" onClick={() => setLignes((l) => [...l, { cle: suivante.current++, categorie: l[l.length - 1].categorie, ht: "", tva: "20" }])}>+ Ajouter une rubrique</button></td><td className="n">{euros(ht)}</td><td className="n">{euros(totalTva)}</td><td></td></tr></tfoot>
        </table>
        <p className="cm-ttc">Total TTC <strong>{euros(ht + totalTva)}</strong></p>
        {proposees.map((p) => {
          const coche = cochees.includes(p.id);
          const ecart = lignes.filter((l) => l.categorie === p.categorie).reduce((t, l) => t + nombre(l.ht), 0) - p.montantHT;
          return (
            <label key={p.id} className={`cm-remplace${coche ? " cm-coche" : ""}`}>
              <input type="checkbox" name="provision" value={p.id} checked={coche} onChange={(e) => setCochees((c) => (e.target.checked ? [...c, p.id] : c.filter((x) => x !== p.id)))} />
              <span><strong>Remplace la provision « {[p.categorie, p.fournisseur].filter(Boolean).join(" · ")} » de {euros(p.montantHT)}</strong>
                <small>{coche ? `La provision est soldée pour ce mois. Écart : ${ecart > 0 ? "+" : ""}${euros(ecart)}.` : "Cochez si cette facture est celle que vous attendiez, pour ne pas compter la charge deux fois."}</small></span>
            </label>
          );
        })}
        <div className="cm-fin"><button disabled={enCours}>{enCours ? "Enregistrement…" : "Enregistrer la facture"}</button></div>
      </div>
    </form>
  );
}
