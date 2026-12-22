"use client";

import { useActionState, useState } from "react";
import { importerJournalPaie, lireJournalPaie, type JournalLu } from "@/lib/actions-personnel";
import { CHAMPS_PAIE, lignesPaie, rapprocherSalaries, type ChampPaie, type ColonnesPaie } from "@/lib/paie-calcul";

const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const HORS = "hors", SANS = "sans"; // ne pas compter ; compter sans rattacher à un salarié

/** Import du journal de paie : 1. fichier  2. colonnes reconnues  3. vérification par salarié, face au calcul de l'application. */
export default function ImportPaie({ siteId, mois, nomMois, salaries }: { siteId: number; mois: string; nomMois: string; salaries: { id: number; nom: string; brut: number | null }[] }) {
  const [lu, lire, enLecture] = useActionState(lireJournalPaie, {} as JournalLu);
  const [vu, setVu] = useState<JournalLu>(lu);
  const [colonnes, setColonnes] = useState<ColonnesPaie>({});
  const [choix, setChoix] = useState<Record<string, string>>({});
  // Nouveau fichier : on repart des colonnes reconnues
  if (lu !== vu) { setVu(lu); setColonnes(lu.colonnes ?? {}); setChoix({}); }

  const { lignes, erreurs } = lu.lignes ? lignesPaie(lu.lignes, colonnes) : { lignes: [], erreurs: [] };
  const reconnus = rapprocherSalaries(lignes.map((l) => l.nom), salaries);
  const valeur = (i: number) => choix[lignes[i].nom] ?? (reconnus[i] === null ? HORS : String(reconnus[i]));
  const comptees = lignes.map((l, i) => ({ ...l, v: valeur(i) })).filter((l) => l.v !== HORS);
  const inconnus = lignes.filter((l, i) => reconnus[i] === null && !(l.nom in choix)).length;
  const absents = salaries.filter((s) => s.brut !== null && !comptees.some((l) => l.v === String(s.id)));
  const total = (cle: "brut" | "charges") => comptees.reduce((t, l) => t + l[cle], 0);

  return (
    <details className="carte" id="import-paie" open={!!lu.lignes || undefined}>
      <summary>Importer le journal de paie de {nomMois}</summary>
      <form action={lire}>
        <input type="hidden" name="siteId" value={siteId} />
        <p className="muted">Fichier Excel (.xlsx) ou CSV de votre logiciel de paie, avec une ligne par salarié : nom, brut, charges patronales et, si possible, heures. <a href={`/gestion/${siteId}/personnel/modele-paie?mois=${mois}`}>Télécharger un modèle</a></p>
        <div className="ligne" style={{ margin: 0 }}><input type="file" name="fichier" accept=".xlsx,.csv" required aria-label="Journal de paie" /><button className="second" disabled={enLecture}>{enLecture ? "Lecture…" : "Lire le fichier"}</button></div>
      </form>
      {lu.erreur && <div className="erreur" role="alert">{lu.erreur}</div>}
      {lu.entetes && lu.lignes && (
        <>
          <div className="cm-champs cm-colonnes-paie">
            {CHAMPS_PAIE.map((c) => (
              <label key={c.cle} className="champ">{c.libelle}
                <select value={colonnes[c.cle] ?? ""} onChange={(e) => { const n = { ...colonnes }; if (e.target.value === "") delete n[c.cle as ChampPaie]; else n[c.cle] = Number(e.target.value); setColonnes(n); }}>
                  <option value="">(aucune colonne)</option>
                  {lu.entetes!.map((e, i) => <option key={i} value={i}>{e}{lu.lignes![0]?.[i] ? ` · ex. ${lu.lignes![0][i].slice(0, 20)}` : ""}</option>)}
                </select>
              </label>
            ))}
          </div>
          {erreurs.length > 0 && <div className="erreur" role="alert"><div>{erreurs.slice(0, 5).map((e) => <div key={e}>{e}</div>)}</div></div>}
          {lignes.length > 0 && (
            <form action={importerJournalPaie}>
              <input type="hidden" name="siteId" value={siteId} /><input type="hidden" name="mois" value={mois} />
              <input type="hidden" name="lignes" value={JSON.stringify(comptees.map((l) => ({ salarieId: l.v === SANS ? null : Number(l.v), brut: l.brut, charges: l.charges, heures: l.heures })))} />
              {inconnus > 0 && <div className="alerte"><span>{inconnus > 1 ? `${inconnus} personnes du fichier n'ont pas été reconnues et ne sont pas comptées` : "Une personne du fichier n'a pas été reconnue et n'est pas comptée"}. Si elle fait partie de ce site, choisissez-la dans la colonne « Salarié du site ».</span></div>}
              {absents.length > 0 && <div className="alerte"><span>Présent{absents.length > 1 ? "s" : ""} ce mois-ci mais pas dans le total : {absents.map((s) => s.nom).join(", ")}.</span></div>}
              <div className="tableau"><table className="table-gestion cm-import-paie">
                <thead><tr><th>Dans le fichier</th><th>Salarié du site</th><th className="n">Heures</th><th className="n">Brut</th><th className="n">Écart de brut</th><th className="n">Charges</th></tr></thead>
                <tbody>{lignes.map((l, i) => {
                  const v = valeur(i), prevu = salaries.find((s) => String(s.id) === v)?.brut ?? null, ecart = prevu === null ? null : l.brut - prevu;
                  return (
                    <tr key={l.nom} className={v === HORS ? "inactif" : ""}><td><strong>{l.nom}</strong></td>
                      <td><select value={v} onChange={(e) => setChoix((c) => ({ ...c, [l.nom]: e.target.value }))} aria-label={`Salarié du site pour ${l.nom}`}>
                        <option value={HORS}>Ne pas compter</option><option value={SANS}>Compter sans le rattacher</option>{salaries.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}
                      </select></td>
                      <td className="n">{l.heures === null ? "—" : l.heures.toLocaleString("fr-FR")}</td><td className="n">{euros(l.brut)}</td>
                      <td className="n">{ecart === null ? "—" : Math.abs(ecart) < 0.01 ? "aucun" : <span className="depasse">{ecart > 0 ? "+" : ""}{euros(ecart)}</span>}</td><td className="n">{euros(l.charges)}</td></tr>
                  );
                })}</tbody>
                <tfoot><tr><td colSpan={3}>{comptees.length} salarié{comptees.length > 1 ? "s" : ""} compté{comptees.length > 1 ? "s" : ""} sur {lignes.length}</td><td className="n">{euros(total("brut"))}</td><td></td><td className="n">{euros(total("charges"))}</td></tr></tfoot>
              </table></div>
              <p className="muted">L&apos;écart compare le brut du fichier au brut prévu dans l&apos;application, primes comprises. Seuls les totaux et les heures sont enregistrés ; ils remplacent ceux déjà saisis pour {nomMois}. L&apos;intérim n&apos;en fait pas partie.</p>
              <button disabled={!comptees.length || erreurs.length > 0}>Enregistrer la paie : {euros(total("brut") + total("charges"))}</button>
            </form>
          )}
        </>
      )}
    </details>
  );
}
