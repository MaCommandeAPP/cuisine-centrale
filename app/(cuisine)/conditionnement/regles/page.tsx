import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { lireRegles } from "@/lib/conditionnement";
import { choisirGn, contenance, controlerTranches, libelleGn, portionsAuto, reglesPour, type Regle } from "@/lib/conditionnement-calcul";
import { enregistrerRegles, reinitialiserRegles } from "@/lib/actions-conditionnement";
import { COMPOSANTES } from "@/lib/constantes";

export const dynamic = "force-dynamic";

// Règles de conditionnement : tranches de poids (g) → format GN et profondeur, modifiables
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; grammage?: string; portions?: string; composante?: string }> }) {
  await exigerDroit("production");
  const sp = await searchParams;
  const regles = await lireRegles();
  const formats = await db.gnFormat.findMany({ orderBy: { ordre: "asc" } });
  const brutes = await db.gnRegle.findMany({ select: { id: true, formatId: true, commentaire: true } });
  const brute = new Map(brutes.map((b) => [b.id, b]));

  // Options de bac : formats actifs × leurs profondeurs (plus le choix actuel s'il n'est plus proposé)
  const options = formats.filter((f) => f.actif).flatMap((f) => f.profondeurs.map((p) => ({ v: `${f.id}|${p}`, l: `GN ${f.code} · ${p} mm (≈ ${contenance(f.longueur, f.largeur, p).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} L)` })));
  const valeur = (r: Regle) => { const b = brute.get(r.id); return b?.formatId ? `${b.formatId}|${r.profondeur ?? ""}` : ""; };
  const selectGn = (nom: string, v: string, r?: Regle) => {
    const manquante = v && r && !options.some((o) => o.v === v) ? [{ v, l: `${libelleGn(r.format, r.profondeur)} (format désactivé)` }] : [];
    return (
      <select name={nom} defaultValue={v}>
        {[...manquante, ...options].map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
        <option value="">Hors GN (conditionnement individuel)</option>
      </select>
    );
  };

  const groupes = [null, ...COMPOSANTES.filter((c) => regles.some((r) => r.composante === c))];
  const testPoids = sp.grammage ? Number(sp.grammage.replace(",", ".")) : null;
  const testPortions = Math.max(1, Math.round(Number(sp.portions) || 1));
  const testComp = sp.composante && COMPOSANTES.includes(sp.composante) ? sp.composante : COMPOSANTES[1];
  const test = testPoids !== null && Number.isFinite(testPoids) ? choisirGn(regles, testComp, testPoids, testPortions) : null;

  return (
    <>
      <Link href="/conditionnement" className="ec-retour">← Générer les conditionnements</Link>
      <h2>Règles de conditionnement par grammage</h2>
      <p className="sous">Le grammage d&apos;une portion, tel qu&apos;il est saisi dans la fiche recette pour chaque type de convive (maternelle, élémentaire, adulte…), donne le bac GN : par exemple de 0 à 80 g en GN 1/9. Le minimum est compris, le maximum exclu. Le nombre de bacs suit les portions commandées et les portions par bac ; laissées vides, elles sont calculées d&apos;après la contenance du bac (rempli à 90 %). Une composante qui a ses propres règles n&apos;utilise plus les règles générales.</p>
      {sp.ok === "1" && <div className="ok">Règles enregistrées.</div>}
      {sp.ok === "defaut" && <div className="ok">Règles de départ rétablies.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <form action={enregistrerRegles}>
        {groupes.map((g) => {
          const liste = reglesPour(regles, g ?? "").filter((r) => r.composante === g);
          const alertes = controlerTranches(liste);
          return (
            <div className="carte" key={g ?? "general"}>
              <h3 style={{ marginTop: 0 }}>{g ? `Règles propres : ${g}` : "Règles générales (toutes composantes)"}</h3>
              {alertes.length > 0 && <div className="alerte">À vérifier : {alertes.join(" ; ")}.</div>}
              <div className="tableau">
                <table>
                  <thead><tr><th>Composante</th><th className="n">Grammage portion de (g)</th><th className="n">à (g, exclu)</th><th>Conditionnement</th><th className="n">Portions par bac</th><th>Commentaire</th><th>Suppr.</th></tr></thead>
                  <tbody>
                    {liste.map((r) => (
                      <tr key={r.id}>
                        <td><input type="hidden" name="id" value={r.id} />
                          <select name={`composante_${r.id}`} defaultValue={r.composante ?? ""}><option value="">Toutes</option>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></td>
                        <td className="n"><input name={`min_${r.id}`} type="number" min={0} step={1} defaultValue={r.min} style={{ width: 90 }} /></td>
                        <td className="n"><input name={`max_${r.id}`} type="number" min={1} step={1} defaultValue={r.max ?? ""} placeholder="sans limite" style={{ width: 110 }} /></td>
                        <td>{selectGn(`gn_${r.id}`, valeur(r), r)}</td>
                        <td className="n"><input name={`ppb_${r.id}`} type="number" min={1} step={1} defaultValue={r.portionsParBac ?? ""} placeholder={r.format ? `auto ≈ ${portionsAuto(r.contenanceL, r.max ?? Math.max(r.min, 1)) ?? "?"}` : ""} title="Vide : calculé d'après la contenance du bac et le grammage" style={{ width: 110 }} /></td>
                        <td><input name={`commentaire_${r.id}`} defaultValue={brute.get(r.id)?.commentaire ?? ""} placeholder="facultatif" /></td>
                        <td><input type="checkbox" name={`suppr_${r.id}`} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Ajouter une tranche</h3>
          <div className="ligne" style={{ alignItems: "flex-end" }}>
            <label className="champ">Composante<select name="composante_n" defaultValue=""><option value="">Toutes (règle générale)</option>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="champ">Grammage portion de (g)<input name="min_n" type="number" min={0} step={1} style={{ width: 100 }} /></label>
            <label className="champ">À (g, exclu)<input name="max_n" type="number" min={1} step={1} placeholder="sans limite" style={{ width: 120 }} /></label>
            <label className="champ">Conditionnement{selectGn("gn_n", options[0]?.v ?? "")}</label>
            <label className="champ">Portions par bac<input name="ppb_n" type="number" min={1} step={1} placeholder="auto" style={{ width: 100 }} /></label>
            <label className="champ">Commentaire<input name="commentaire_n" placeholder="facultatif" /></label>
          </div>
          <p className="muted">Pour des règles propres à une composante (ex. sauces, potages), choisissez-la : elle n&apos;utilisera plus les règles générales.</p>
        </div>
        <div className="barre-actions"><button>Enregistrer les règles</button></div>
      </form>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Tester un grammage</h3>
        <form className="ligne" style={{ alignItems: "flex-end" }}>
          <label className="champ">Composante<select name="composante" defaultValue={testComp}>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Grammage d&apos;une portion (g)<input name="grammage" type="number" min={0} defaultValue={sp.grammage ?? ""} style={{ width: 140 }} /></label>
          <label className="champ">Portions commandées<input name="portions" type="number" min={1} defaultValue={sp.portions ?? "25"} style={{ width: 120 }} /></label>
          <button className="second">Tester</button>
        </form>
        {test && <p style={{ marginBottom: 0 }}>{testPortions} portion(s) de <strong>{testPoids} g</strong> ({testComp.toLowerCase()}) → {test.hors === "SANS_REGLE" ? <span className="badge rouge">aucune règle ne couvre ce grammage</span> : test.hors === "SANS_POIDS" ? <span className="badge rouge">grammage nul</span> : <strong>{test.bacs > 1 ? `${test.bacs} × ` : ""}{libelleGn(test.format, test.profondeur)}</strong>}{test.bacs > 0 && <> ({test.parBac} portion(s) par bac)</>}</p>}
      </div>

      <form action={reinitialiserRegles} className="no-print" style={{ marginTop: 12 }}>
        <button className="second">Rétablir les règles de départ</button> <span className="muted">Remplace toutes les règles ci-dessus par celles proposées à l&apos;installation.</span>
      </form>
    </>
  );
}
