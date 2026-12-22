"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { enregistrerFactureFrais, lireFacture } from "@/lib/actions-compte";
import { provisionActive, RUBRIQUE_INTERIM } from "@/lib/compte-calcul";
import type { FacturePreremplie, ResultatLecture } from "@/lib/lecture-calcul";
import ChoixRubrique, { type Rubrique } from "./ChoixRubrique";

type Provision = { id: number; categorie: string; fournisseur: string | null; libelle: string | null; montantHT: number; moisDebut: string; moisFin: string | null; soldes: { mois: string }[] };
type Mission = { id: number; mois: string; nom: string; agence: string; debut: string; fin: string; heuresPrevues: number; tauxHT: number };
type Ligne = { cle: number; categorie: string; ht: string; tva: string };
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const saisie = (n: number) => (n ? n.toFixed(2).replace(".", ",") : "");
const jour = (d: string) => d.slice(5).split("-").reverse().join("/");
const nombre = (v: string) => Number(v.replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".")) || 0;

const TAILLE_MAX = 4 * 1024 * 1024;

/** Facture hors denrées : lecture automatique et aperçu de la pièce, répartition sur plusieurs rubriques, provisions remplacées. */
export default function FormFacture({ siteId, mois, date, rubriques, rubrique, tva, fournisseurs, provisions, provisionId, missions, missionId }: {
  siteId: number; mois: string; date: string; rubriques: Rubrique[]; rubrique: string; tva: number[]; fournisseurs: string[]; provisions: Provision[]; provisionId: number | null; missions: Mission[]; missionId: number | null;
}) {
  const [etat, envoyer, enCours] = useActionState(enregistrerFactureFrais, {});
  const [lignes, setLignes] = useState<Ligne[]>(() => { const m = missions.find((x) => x.id === missionId); return [{ cle: 0, categorie: rubrique, ht: m ? saisie(m.heuresPrevues * m.tauxHT) : "", tva: "20" }]; });
  const [reglees, setReglees] = useState<Record<number, string>>(() => { const m = missions.find((x) => x.id === missionId); return m ? { [m.id]: String(m.heuresPrevues).replace(".", ",") } : {}; });
  const [moisCompte, setMois] = useState(mois);
  const [cochees, setCochees] = useState<number[]>(provisionId ? [provisionId] : []);
  const mission = missions.find((m) => m.id === missionId), attendue = provisions.find((p) => p.id === provisionId);
  const [entete, setEntete] = useState({ fournisseur: attendue?.fournisseur ?? mission?.agence ?? "", numeroFacture: "", date, echeance: "", libelle: attendue?.libelle ?? "" });
  const [apercu, setApercu] = useState<{ url: string; type: string } | null>(null);
  const [lecture, setLecture] = useState<ResultatLecture & { enCours?: "FICHIER" | "IA" }>({});
  const suivante = useRef(1), formulaire = useRef<HTMLFormElement>(null), tour = useRef(0);
  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu.url); }, [apercu]);

  const remplir = (x: FacturePreremplie) => {
    setEntete((e) => ({ fournisseur: x.fournisseur || e.fournisseur, numeroFacture: x.numero || e.numeroFacture, date: x.date || e.date, echeance: x.echeance, libelle: e.libelle || x.libelle }));
    if (x.mois) setMois(x.mois);
    // Venu d'une provision ou d'une mission : sa rubrique sert quand la lecture n'en propose pas
    if (x.repartition.length) setLignes(x.repartition.map((l) => ({ cle: suivante.current++, categorie: l.categorie || (attendue || mission ? rubrique : ""), ht: saisie(l.montantHT), tva: String(l.tauxTva) })));
    setReglees((r) => ({ ...r, ...Object.fromEntries(Object.entries(x.heures).map(([id, h]) => [id, String(h).replace(".", ",")])) }));
    setCochees((c) => [...new Set([...c, ...x.provisions])]);
  };
  /** Une facture électronique est lue dès qu'elle est choisie ; l'IA, seulement sur demande. */
  const lire = async (ia: boolean) => {
    const n = ++tour.current, f = new FormData(formulaire.current!);
    if (ia) f.set("ia", "1");
    setLecture({ enCours: ia ? "IA" : "FICHIER" });
    let r: ResultatLecture;
    try { r = await lireFacture(f); } catch { r = { erreur: "La lecture a échoué. Vérifiez votre connexion, ou remplissez les cases à la main.", iaPossible: ia }; }
    if (n !== tour.current) return; // un autre fichier a été choisi entre-temps
    if (r.facture) remplir(r.facture);
    setLecture(r);
  };
  const choisir = (x: File | undefined) => {
    tour.current++;
    setApercu(x ? { url: URL.createObjectURL(x), type: /\.xml$/i.test(x.name) ? "application/xml" : x.type } : null);
    if (x && x.size > TAILLE_MAX) setLecture({ erreur: "Le fichier dépasse 4 Mo." }); else if (x) void lire(false); else setLecture({});
  };
  const champ = (nom: keyof typeof entete) => ({ name: nom, value: entete[nom], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEntete((x) => ({ ...x, [nom]: e.target.value })) });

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
  const lue = lecture.facture;

  return (
    // Envoi à la main : en cas d'erreur, la saisie et le fichier choisi restent en place
    <form className="cm-facture" ref={formulaire} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => envoyer(f)); }}>
      <input type="hidden" name="siteId" value={siteId} />
      <div className="cm-piece">
        <label className="champ">Facture en PDF, en photo ou au format électronique XML (4 Mo maximum)
          <input type="file" name="piece" accept="application/pdf,image/jpeg,image/png,application/xml,text/xml,.xml" onChange={(e) => choisir(e.target.files?.[0])} />
        </label>
        {lecture.enCours && <div className="cm-lecture" role="status">{lecture.enCours === "IA" ? "L'IA lit la facture, comptez quelques dizaines de secondes…" : "Lecture du fichier…"}</div>}
        {!lecture.enCours && lecture.iaPossible === true && <div className="cm-lecture"><button type="button" onClick={() => lire(true)}>Remplir avec l&apos;IA</button><small>Le fichier est alors envoyé à l&apos;API Claude d&apos;Anthropic, avec la clé de votre société.</small></div>}
        {lecture.iaPossible === false && <div className="cm-lecture">Ce fichier n&apos;est pas une facture électronique : remplissez les cases à la main. L&apos;administrateur peut activer la lecture par l&apos;IA dans Paramètres.</div>}
        {!apercu ? <p>L&apos;aperçu de la facture s&apos;affiche ici.</p> : apercu.type.startsWith("image/") ? <img src={apercu.url} alt="Facture choisie" /> : apercu.type === "application/pdf" ? <iframe src={apercu.url} title="Facture choisie" /> : lue ? (
          <div className="cm-xml"><strong>{lue.fournisseur} · {lue.numero}</strong>
            <table className="table-gestion"><thead><tr><th>Désignation</th><th className="n">Quantité</th><th className="n">HT</th></tr></thead>
              <tbody>{lue.detail.map((l, i) => <tr key={i}><td>{l.designation}</td><td className="n">{l.quantite?.toLocaleString("fr-FR")}</td><td className="n">{l.montantHT === null ? "" : euros(l.montantHT)}</td></tr>)}{!lue.detail.length && <tr><td colSpan={3} className="muted">La facture ne donne pas de détail.</td></tr>}</tbody></table>
          </div>
        ) : null}
        {apercu && apercu.type !== "application/xml" && <a href={apercu.url} target="_blank" rel="noreferrer">Ouvrir en grand</a>}
      </div>
      <div className="carte">
        {lecture.erreur && <div className="erreur" role="alert">{lecture.erreur}</div>}
        {lue && <div className="ok" role="status">{lue.source === "IA" ? "Facture lue par l'IA : comparez chaque case avec le document avant d'enregistrer." : "Facture électronique lue : vérifiez puis enregistrez."}</div>}
        {lue && lue.alertes.length > 0 && <div className="alerte" role="alert"><div>{lue.alertes.map((x) => <div key={x}>{x}</div>)}</div></div>}
        {etat.erreur && <div className="erreur" role="alert">{etat.erreur}</div>}
        <div className="cm-champs">
          <label className="champ">Fournisseur<input {...champ("fournisseur")} list="cm-fournisseurs" required /></label>
          <label className="champ">N° de facture<input {...champ("numeroFacture")} /></label>
          <label className="champ">Date<input type="date" {...champ("date")} required /></label>
          <label className="champ">Échéance<input type="date" {...champ("echeance")} /></label>
          <label className="champ">Mois du compte<input type="month" name="mois" value={moisCompte} onChange={(e) => setMois(e.target.value)} required /></label>
          <label className="champ">Libellé<input {...champ("libelle")} /></label>
        </div>
        <datalist id="cm-fournisseurs">{fournisseurs.map((f) => <option key={f} value={f} />)}</datalist>
        <h3>Répartition</h3>
        <table className="table-gestion cm-repartition">
          <thead><tr><th>Rubrique</th><th className="n">HT</th><th className="n">TVA</th><th></th></tr></thead>
          <tbody>{lignes.map((l, i) => (
            <tr key={l.cle}>
              <td><ChoixRubrique rubriques={rubriques} valeur={l.categorie} onChange={(categorie) => changer(l.cle, { categorie })} label={`Rubrique ${i + 1}`} /></td>
              <td className="n"><input name="montantHT" placeholder="HT" inputMode="decimal" required value={l.ht} onChange={(e) => changer(l.cle, { ht: e.target.value })} aria-label={`Montant HT ${i + 1}`} /></td>
              <td className="n"><select name="tauxTva" value={l.tva} onChange={(e) => changer(l.cle, { tva: e.target.value })} aria-label={`TVA ${i + 1}`}>{(tva.includes(Number(l.tva)) ? tva : [...tva, Number(l.tva)]).map((t) => <option key={t} value={t}>{t.toLocaleString("fr-FR")} %</option>)}</select></td>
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
