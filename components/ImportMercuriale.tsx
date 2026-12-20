"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { lireMercuriale, importerMercuriale, type FichierLu, type ResultatImport } from "@/lib/actions-mercuriale";
import { CHAMPS_IMPORT, type ChampImport, type Correspondance } from "@/lib/champs-mercuriale";

const euros = (n?: number | null) => (n === null || n === undefined ? "—" : n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" }));
const LIBELLE = { MAJ: "Prix mis à jour", IDENTIQUE: "Prix inchangé", NOUVEAU: "Nouveau produit", IGNOREE: "Ignorée" };
const BADGE = { MAJ: "orange", IDENTIQUE: "gris", NOUVEAU: "vert", IGNOREE: "rouge" };

// Import d'une mercuriale : 1. fichier  2. colonnes  3. aperçu  4. import
export default function ImportMercuriale({ fournisseurs }: { fournisseurs: { id: number; nom: string }[] }) {
  const [lu, lire, lecture] = useActionState(lireMercuriale, {} as FichierLu);
  const [corr, setCorr] = useState<Correspondance | null>(null);
  const [fournisseurId, setFournisseurId] = useState<number | null>(null);
  const [creerProduits, setCreerProduits] = useState(true);
  const [creerFournisseurs, setCreerFournisseurs] = useState(true);
  const [res, setRes] = useState<ResultatImport | null>(null);
  const [enCours, demarrer] = useTransition();
  const [fichierVu, setFichierVu] = useState<string | undefined>();
  const [filtre, setFiltre] = useState<string>("");

  // Nouveau fichier lu : on repart de la correspondance détectée
  if (lu.nom && lu.nom + (lu.lignes?.length ?? 0) !== fichierVu) { setFichierVu(lu.nom + (lu.lignes?.length ?? 0)); setCorr(lu.correspondance ?? {}); setRes(null); }
  const c = corr ?? {};
  const lancer = (appliquer: boolean) => demarrer(async () => {
    setRes(await importerMercuriale({ lignes: lu.lignes ?? [], correspondance: c, fournisseurId, creerProduits, creerFournisseurs, appliquer }));
  });
  const changer = (cle: ChampImport, v: string) => { const n = { ...c }; if (v === "") delete n[cle]; else n[cle] = Number(v); setCorr(n); setRes(null); };
  const lignesVues = res?.lignes.filter((l) => !filtre || l.statut === filtre) ?? [];

  return (
    <div className="import-mercuriale">
      <form action={lire} className="carte import-etape">
        <h3><span className="pastille">1</span> Fichier du fournisseur</h3>
        <p className="muted">Excel (.xlsx) ou CSV, avec une ligne d&apos;en-tête : désignation ou référence, prix HT et, si possible, conditionnement. <a href="/commandes-fournisseurs/mercuriale/export">Télécharger le modèle (catalogue actuel)</a></p>
        <div className="ligne">
          <input type="file" name="fichier" accept=".xlsx,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required />
          <button disabled={lecture}>{lecture ? "Lecture…" : "Lire le fichier"}</button>
        </div>
        {lu.erreur && <div className="erreur">{lu.erreur}</div>}
      </form>

      {lu.entetes && lu.lignes && (
        <div className="carte import-etape">
          <h3><span className="pastille">2</span> Colonnes et options <span className="muted petit-texte">{lu.nom} · {lu.lignes.length} ligne(s)</span></h3>
          <div className="grille-correspondance">
            {CHAMPS_IMPORT.map((ch) => (
              <label key={ch.cle} className="champ">{ch.libelle}
                <select value={c[ch.cle] ?? ""} onChange={(e) => changer(ch.cle, e.target.value)} data-champ={ch.cle}>
                  <option value="">(aucune colonne)</option>
                  {lu.entetes!.map((e, i) => <option key={i} value={i}>{e}{lu.lignes![0]?.[i] ? ` · ex. ${lu.lignes![0][i].slice(0, 24)}` : ""}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="ligne options-import">
            <label className="champ">Fournisseur du fichier
              <select name="fournisseurId" value={fournisseurId ?? ""} onChange={(e) => { setFournisseurId(Number(e.target.value) || null); setRes(null); }}>
                <option value="">{c.fournisseur !== undefined ? "(d'après la colonne Fournisseur)" : "(non précisé)"}</option>
                {fournisseurs.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
              </select>
            </label>
            <label className="coche"><input type="checkbox" checked={creerProduits} onChange={(e) => { setCreerProduits(e.target.checked); setRes(null); }} /> Créer les produits absents du catalogue</label>
            {c.fournisseur !== undefined && <label className="coche"><input type="checkbox" checked={creerFournisseurs} onChange={(e) => { setCreerFournisseurs(e.target.checked); setRes(null); }} /> Créer les fournisseurs inconnus</label>}
          </div>
          <button type="button" className="second" disabled={enCours} onClick={() => lancer(false)}>{enCours && !res ? "Analyse…" : "Voir l'aperçu"}</button>
        </div>
      )}

      {res && (
        <div className="carte import-etape">
          <h3><span className="pastille">{res.applique ? "✓" : "3"}</span> {res.applique ? "Import terminé" : "Aperçu avant import"}</h3>
          {res.erreur ? <div className="erreur">{res.erreur}</div> : (
            <>
              {res.applique && <div className="ok">Catalogue mis à jour : {res.resume!.MAJ} prix modifié(s), {res.resume!.NOUVEAU} produit(s) créé(s). L&apos;évolution des prix est visible dans la <Link href="/commandes-fournisseurs/mercuriale">mercuriale</Link>.</div>}
              <div className="ligne resume-import">
                {(["MAJ", "NOUVEAU", "IDENTIQUE", "IGNOREE"] as const).map((s) => (
                  <button key={s} type="button" className={`puce ${filtre === s ? "active" : ""}`} onClick={() => setFiltre(filtre === s ? "" : s)}>
                    <span className={`badge ${BADGE[s]}`}>{res.resume![s]}</span> {LIBELLE[s]}
                  </button>
                ))}
              </div>
              <div className="tableau-defile">
                <table className="table-import">
                  <thead><tr><th>Ligne</th><th>Produit</th><th>Fournisseur</th><th>Conditionnement</th><th style={{ textAlign: "right" }}>Ancien prix</th><th style={{ textAlign: "right" }}>Nouveau prix</th><th>Résultat</th></tr></thead>
                  <tbody>
                    {lignesVues.slice(0, 500).map((l) => {
                      const v = l.ancien && l.prix ? ((l.prix - l.ancien) / l.ancien) * 100 : null;
                      return (
                        <tr key={l.n} className={l.statut === "IGNOREE" ? "ligne-ignoree" : ""}>
                          <td className="muted">{l.n}</td>
                          <td>{l.produitId ? <Link href={`/admin/produits/${l.produitId}`}>{l.nom}</Link> : l.nom || "—"}{l.reference && <span className="muted"> · {l.reference}</span>}</td>
                          <td>{l.fournisseur ?? "—"}</td>
                          <td>{l.conditionnement ?? ""}</td>
                          <td style={{ textAlign: "right" }}>{euros(l.ancien)}</td>
                          <td style={{ textAlign: "right" }}>{euros(l.prix)}{v !== null && Math.abs(v) >= 0.05 && <> <span className={`badge ${v > 0 ? "rouge" : "vert"}`}>{v > 0 ? "+" : ""}{v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %</span></>}</td>
                          <td><span className={`badge ${BADGE[l.statut]}`}>{LIBELLE[l.statut]}</span>{l.motif && <span className="muted"> · {l.motif}</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {lignesVues.length > 500 && <p className="muted">500 premières lignes affichées sur {lignesVues.length}.</p>}
              {!res.applique && (
                <button type="button" disabled={enCours || res.resume!.MAJ + res.resume!.NOUVEAU === 0} onClick={() => lancer(true)}>
                  {enCours ? "Import…" : `Importer : ${res.resume!.MAJ} prix et ${res.resume!.NOUVEAU} nouveau(x) produit(s)`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
