"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { enregistrerFactureFrais } from "@/lib/actions-compte";
import { provisionActive, RUBRIQUE_INTERIM } from "@/lib/compte-calcul";
import ChoixRubrique, { type Rubrique } from "./ChoixRubrique";

type Provision = { id: number; categorie: string; fournisseur: string | null; libelle: string | null; montantHT: number; moisDebut: string; moisFin: string | null; soldes: { mois: string }[] };
type Mission = { id: number; mois: string; nom: string; agence: string; debut: string; fin: string; heuresPrevues: number; tauxHT: number };
type Ligne = { cle: number; categorie: string; ht: string; tva: string };
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const saisie = (n: number) => (n ? n.toFixed(2).replace(".", ",") : "");
const jour = (d: string) => d.slice(5).split("-").reverse().join("/");
const nombre = (v: string) => Number(v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".")) || 0;

/** Facture hors denrées : aperçu de la pièce, répartition sur plusieurs rubriques, provisions remplacées. */
export default function FormFacture({ siteId, mois, date, rubriques, rubrique, tva, fournisseurs, provisions, provisionId, missions, missionId }: {
  siteId: number; mois: string; date: string; rubriques: Rubrique[]; rubrique: string; tva: number[]; fournisseurs: string[]; provisions: Provision[]; provisionId: number | null; missions: Mission[]; missionId: number | null;
}) {
  const [etat, envoyer, enCours] = useActionState(enregistrerFactureFrais, {});
  const [lignes, setLignes] = useState<Ligne[]>(() => { const m = missions.find((x) => x.id === missionId); return [{ cle: 0, categorie: rubrique, ht: m ? saisie(m.heuresPrevues * m.tauxHT) : "", tva: "20" }]; });
  const [reglees, setReglees] = useState<Record<number, string>>(() => { const m = missions.find((x) => x.id === missionId); return m ? { [m.id]: String(m.heuresPrevues).replace(".", ",") } : {}; });
  const [moisCompte, setMois] = useState(mois);
  const [cochees, setCochees] = useState<number[]>(provisionId ? [provisionId] : []);
  const [apercu, setApercu] = useState<{ url: string; image: boolean } | null>(null);
  const suivante = useRef(1);
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu.url); }, [apercu]);

  const changer = (cle: number, x: Partial<Ligne>) => setLignes((l) => l.map((y) => (y.cle === cle ? { ...y, ...x } : y)));
  const ht = lignes.reduce((t, l) => t + nombre(l.ht), 0), totalTva = lignes.reduce((t, l) => t + (nombre(l.ht) * nombre(l.tva)) / 100, 0);
  const proposees = provisions.filter((p) => provisionActive(p, moisCompte) && lignes.some((l) => l.categorie === p.categorie));
  const ligneInterim = lignes.find((l) => l.categorie === RUBRIQUE_INTERIM);
  const missionsDuMois = ligneInterim ? missions.filter((m) => m.mois === moisCompte) : [];
  const attendu = (r: Record<number, string>) => missions.reduce((t, m) => t + (m.mois === moisCompte && m.id in r ? Math.round(nombre(r[m.id]) * m.tauxHT * 100) / 100 : 0), 0);
  // Le montant suit les missions cochées tant qu'il n'a pas été corrigé à la main
  const regler = (r: Record<number, string>) => {
    if (ligneInterim && (ligneInterim.ht === "" || ligneInterim.ht === saisie(attendu(reglees)))) changer(ligneInterim.cle, { ht: saisie(attendu(r)) });
    setReglees(r);
  };
  const ecartFacture = ligneInterim && attendu(reglees) ? nombre(ligneInterim.ht) - attendu(reglees) : 0;
  const mission = missions.find((m) => m.id === missionId);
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
          <label className="champ">Fournisseur<input name="fournisseur" list="cm-fournisseurs" required defaultValue={attendue?.fournisseur ?? mission?.agence ?? ""} /></label>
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
        {ligneInterim && (missionsDuMois.length > 0 ? (
          <fieldset className="cm-missions">
            <legend>Missions réglées par cette facture</legend>
            {missionsDuMois.map((m) => {
              const coche = m.id in reglees, ecart = coche ? Math.round((nombre(reglees[m.id]) - m.heuresPrevues) * 100) / 100 : 0;
              return (
                <div key={m.id} className={`cm-mission${coche ? " cm-coche" : ""}`}>
                  <label><input type="checkbox" name="mission" value={m.id} checked={coche} onChange={(e) => { const r = { ...reglees }; if (e.target.checked) r[m.id] = String(m.heuresPrevues).replace(".", ","); else delete r[m.id]; regler(r); }} />
                    <span><strong>{m.nom}</strong><small>{m.agence} · {jour(m.debut)} au {jour(m.fin)} · {m.heuresPrevues.toLocaleString("fr-FR")} h prévues à {euros(m.tauxHT)}</small></span></label>
                  {coche && <label className="cm-heures">Heures facturées<input name={`heures_${m.id}`} inputMode="decimal" required value={reglees[m.id]} onChange={(e) => regler({ ...reglees, [m.id]: e.target.value })} />{ecart !== 0 && <small className="depasse">{ecart > 0 ? "+" : ""}{ecart.toLocaleString("fr-FR")} h</small>}</label>}
                </div>
              );
            })}
            {Math.abs(ecartFacture) >= 0.01 && <p className="depasse">Heures × taux donnent {euros(attendu(reglees))}, soit {euros(Math.abs(ecartFacture))} de {ecartFacture > 0 ? "moins" : "plus"} que le montant saisi. C&apos;est le montant de la facture qui sera compté.</p>}
          </fieldset>
        ) : <p className="muted">Aucune mission d&apos;intérim sans facture ce mois-ci : la facture sera comptée telle quelle.</p>)}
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
