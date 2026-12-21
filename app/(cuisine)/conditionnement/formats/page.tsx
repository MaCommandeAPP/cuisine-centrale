import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { lireFormats } from "@/lib/conditionnement";
import { contenance } from "@/lib/conditionnement-calcul";
import { enregistrerFormats } from "@/lib/actions-conditionnement";

export const dynamic = "force-dynamic";

const PROFONDEURS = [20, 40, 65, 100, 150, 200];
const litres = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

// Formats gastronormes : ceux que la cuisine utilise et leurs profondeurs
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerDroit("production");
  const sp = await searchParams;
  const formats = await lireFormats();
  const usages = await db.gnRegle.groupBy({ by: ["formatId"], _count: true });
  const nbRegles = new Map(usages.map((u) => [u.formatId, u._count]));

  return (
    <>
      <Link href="/conditionnement" className="ec-retour">← Générer les conditionnements</Link>
      <h2>Formats GN</h2>
      <p className="sous">Tous les bacs gastronormes (norme EN 631). Cochez ceux que la cuisine utilise et leurs profondeurs : ils sont proposés dans les règles par grammage. La contenance est une estimation du volume utile.</p>
      {sp.ok && <div className="ok">Formats enregistrés.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerFormats}>
        <div className="tableau">
          <table>
            <thead><tr><th>Utilisé</th><th>Format</th><th className="n">Dimensions (mm)</th><th>Profondeurs (mm) et contenance</th><th className="n">Règles</th></tr></thead>
            <tbody>
              {formats.map((f) => {
                const toutes = [...new Set([...PROFONDEURS, ...f.profondeurs])].sort((a, b) => a - b);
                return (
                  <tr key={f.id}>
                    <td><input type="checkbox" name={`actif_${f.id}`} defaultChecked={f.actif} /></td>
                    <td><strong>GN {f.code}</strong></td>
                    <td className="n">{f.longueur} × {f.largeur}</td>
                    <td>
                      <div className="ligne" style={{ gap: 10, flexWrap: "wrap" }}>
                        {toutes.map((p) => (
                          <label key={p} style={{ display: "inline-flex", gap: 4, alignItems: "center", whiteSpace: "nowrap" }}>
                            <input type="checkbox" name={`p_${f.id}`} value={p} defaultChecked={f.profondeurs.includes(p)} />{p} <span className="muted">≈ {litres(contenance(f.longueur, f.largeur, p))} L</span>
                          </label>
                        ))}
                        <input name={`autre_${f.id}`} type="number" min={10} max={300} placeholder="autre" title="Autre profondeur (mm)" style={{ width: 80 }} />
                      </div>
                    </td>
                    <td className="n">{nbRegles.get(f.id) ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="barre-actions"><button>Enregistrer</button> <Link href="/conditionnement/regles">Règles par grammage →</Link></div>
      </form>
    </>
  );
}
