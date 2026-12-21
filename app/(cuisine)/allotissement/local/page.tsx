import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { lireLocal, cuisineAllot, ouverturesDe } from "@/lib/allotissement";
import { OUVERTURES, MURS } from "@/lib/allotissement-calcul";
import { enregistrerLocal } from "@/lib/actions-allotissement";

export const dynamic = "force-dynamic";

const LIGNES_OUVERTURES = 8;

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const u = await exigerDroit("allotissement");
  const sp = await searchParams;
  const l = await lireLocal(await cuisineAllot(u));
  const ouv = ouverturesDe(l);
  const lignes = Array.from({ length: Math.max(LIGNES_OUVERTURES, ouv.length + 2) }, (_, i) => ouv[i] ?? null);
  const v = (n: number) => String(n).replace(".", ",");

  return (
    <>
      <Link href="/allotissement" className="ec-retour">← Plan d&apos;allotissement</Link>
      <h2>Local d&apos;allotissement</h2>
      <p className="sous">Décrivez le local : l&apos;application place les étagères (rangées le long des murs, îlots dos à dos au centre, allées libres), garde un dégagement devant chaque porte et une allée principale de la porte sectionnelle à la production. Les étagères proches de la plonge sont utilisées en dernier.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok && <div className="ok">Enregistré.</div>}

      <form action={enregistrerLocal}>
          <div className="carte">
            <h3>Organisation</h3>
            <div className="ligne">
              <label className="champ">Type d&apos;allotissement
                <select name="mode" defaultValue={l.mode}>
                  <option value="NUMERO">Au numéro : place fixe et numéro par client</option>
                  <option value="NORMAL">Normal : rangement par tournée</option>
                </select>
              </label>
            </div>
            <div className="coches" style={{ flexDirection: "column", alignItems: "flex-start" }}>
              <label><input type="checkbox" name="parTournee" defaultChecked={l.parTournee} /> Chaque tournée à une place précise de l&apos;allotissement, selon l&apos;heure d&apos;arrivée des chauffeurs (le plus tôt au plus près du quai)</label>
              <label><input type="checkbox" name="controleClients" defaultChecked={l.controleClients} /> Option « clients à recontrôler après allotissement »</label>
            </div>
            <div className="ligne" style={{ marginTop: 12 }}>
              <label className="champ">NC au chargement avant passage en rouge<input type="number" name="seuilNc" min={1} max={20} defaultValue={l.seuilNc} /></label>
              <label className="champ">Couverts (berceaux) par caisse<input type="number" name="couvertsParCaisse" min={1} max={500} defaultValue={l.couvertsParCaisse} /></label>
            </div>
          </div>

          <div className="carte">
            <h3>Dimensions du local (mètres)</h3>
            <p className="muted">Longueur : mur Ouest → mur Est. Largeur : mur Sud → mur Nord. Sur le plan, le Sud est en bas.</p>
            <div className="ligne">
              <label className="champ">Longueur<input name="longueur" inputMode="decimal" className="petit" defaultValue={v(l.longueur)} required /></label>
              <label className="champ">Largeur<input name="largeur" inputMode="decimal" className="petit" defaultValue={v(l.largeur)} required /></label>
              <label className="champ">Hauteur sous plafond<input name="hauteur" inputMode="decimal" className="petit" defaultValue={v(l.hauteur)} /></label>
              <label className="champ">Largeur des allées<input name="largeurAllee" inputMode="decimal" className="petit" defaultValue={v(l.largeurAllee)} /></label>
            </div>
          </div>

          <div className="carte">
            <h3>Portes et accès</h3>
            <p className="muted">Position : distance en mètres depuis le coin Ouest (murs Nord et Sud) ou depuis le coin Sud (murs Est et Ouest) jusqu&apos;au bord de la porte. Laissez le type vide pour supprimer une ligne.</p>
            <div className="tableau">
              <table className="allot-ouvertures">
                <thead><tr><th>Type</th><th>Mur</th><th>Position (m)</th><th>Largeur (m)</th><th>Dégagement laissé libre</th></tr></thead>
                <tbody>
                  {lignes.map((o, i) => (
                    <tr key={i}>
                      <td><select name={`o_type_${i}`} defaultValue={o?.type ?? ""}><option value="">—</option>{Object.entries(OUVERTURES).map(([k, x]) => <option key={k} value={k}>{x.libelle}</option>)}</select></td>
                      <td><select name={`o_mur_${i}`} defaultValue={o?.mur ?? "S"}>{Object.entries(MURS).map(([k, x]) => <option key={k} value={k}>{x}</option>)}</select></td>
                      <td><input name={`o_pos_${i}`} inputMode="decimal" className="petit" defaultValue={o ? v(o.position) : ""} /></td>
                      <td><input name={`o_larg_${i}`} inputMode="decimal" className="petit" defaultValue={o ? v(o.largeur) : ""} /></td>
                      <td className="muted">{o ? OUVERTURES[o.type].aide : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="carte">
            <h3>Étagères et caisses</h3>
            <div className="ligne">
              <label className="champ">Longueur d&apos;une étagère (m)<input name="etagereLongueur" inputMode="decimal" className="petit" defaultValue={v(l.etagereLongueur)} /></label>
              <label className="champ">Profondeur (m)<input name="etagereProfondeur" inputMode="decimal" className="petit" defaultValue={v(l.etagereProfondeur)} /></label>
              <label className="champ">Hauteur (m)<input name="etagereHauteur" inputMode="decimal" className="petit" defaultValue={v(l.etagereHauteur)} /></label>
              <label className="champ">Niveaux<input type="number" name="etagereNiveaux" min={1} max={12} defaultValue={l.etagereNiveaux} /></label>
              <label className="champ">Largeur d&apos;une caisse (m)<input name="caisseLongueur" inputMode="decimal" className="petit" defaultValue={v(l.caisseLongueur)} /></label>
            </div>
            <p className="muted">Soit {Math.max(1, Math.floor(l.etagereLongueur / l.caisseLongueur + 1e-6))} caisse(s) par niveau et {Math.max(1, Math.floor(l.etagereLongueur / l.caisseLongueur + 1e-6)) * l.etagereNiveaux} par étagère.</p>
          </div>

          <div className="barre-actions">
            <span className="muted" style={{ marginRight: "auto" }}>Si les dimensions, les portes ou les étagères changent, l&apos;implantation et la place de tous les clients sont recalculées.</span>
            <button>Enregistrer et calculer</button>
          </div>
      </form>
    </>
  );
}
