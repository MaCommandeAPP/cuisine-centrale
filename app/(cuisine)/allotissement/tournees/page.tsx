import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { lireLocal, cuisineAllot, tourneesAllot, etatAllot, clientsAllot } from "@/lib/allotissement";
import { enregistrerHeuresChargement } from "@/lib/actions-allotissement";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const u = await exigerDroit("allotissement");
  const sp = await searchParams;
  const l = await lireLocal(await cuisineAllot(u));
  const [tournees, etat, clients] = await Promise.all([tourneesAllot(l.cuisineId), etatAllot(l.cuisineId), clientsAllot(l)]);
  const ordre = [...tournees].sort((a, b) => (a.heureArrivee ?? "").localeCompare(b.heureArrivee ?? "") || a.nom.localeCompare(b.nom));
  const dPorte = new Map(etat.etageres.map((e) => [e.numero, e.dPorte]));

  return (
    <>
      <Link href="/allotissement" className="ec-retour">← Plan d&apos;allotissement</Link>
      <h2>Tournées et arrivée des chauffeurs</h2>
      <p className="sous">Heure à laquelle le chauffeur arrive à l&apos;allotissement pour charger (par défaut 30 min avant le départ de la tournée). {l.parTournee ? "Chaque tournée a son bloc d'étagères : celles dont le chauffeur arrive le plus tôt sont au plus près de la porte sectionnelle." : <>L&apos;option « une place par tournée » est désactivée : activez-la dans <Link href="/allotissement/local">le paramétrage du local</Link>.</>}</p>
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerHeuresChargement}>
          <div className="tableau">
            <table>
              <thead><tr><th>Ordre</th><th>Tournée</th><th className="n">Départ</th><th>Arrivée du chauffeur</th><th className="n">Clients</th><th className="n">Caisses</th><th>Bloc d&apos;étagères</th><th className="n">Distance au quai</th></tr></thead>
              <tbody>
                {ordre.map((t, i) => {
                  const siens = clients.filter((c) => c.etab.tourneeId === t.id);
                  const bloc = etat.zones.get(t.id) ?? [];
                  const d = bloc.length ? Math.min(...bloc.map((n) => dPorte.get(n) ?? 999)) : null;
                  return (
                    <tr key={t.id}>
                      <td>{i + 1}</td>
                      <td><span className="badge" style={{ background: t.couleur + "22", color: t.couleur }}>{t.nom}</span></td>
                      <td className="n">{t.heureDepart}</td>
                      <td><input type="time" name={`heure_${t.id}`} defaultValue={t.saisie ? t.heureArrivee ?? "" : ""} placeholder={t.heureArrivee ?? ""} /> {!t.saisie && <span className="muted">{t.heureArrivee} (par défaut)</span>}</td>
                      <td className="n">{siens.length}</td>
                      <td className="n">{siens.reduce((s, c) => s + c.allot.caisses, 0)}</td>
                      <td>{bloc.length ? bloc.map((n) => `E${n}`).join(", ") : <span className="muted">—</span>}</td>
                      <td className="n">{d !== null && d < 999 ? `${d.toLocaleString("fr-FR")} m` : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {(
            <div className="barre-actions">
              <div className="coches" style={{ marginRight: "auto" }}><label><input type="checkbox" name="recalculer" defaultChecked={l.parTournee} /> Recalculer la répartition (les blocs et les numéros changent)</label></div>
              <button>Enregistrer</button>
            </div>
          )}
      </form>
    </>
  );
}
