// Bloc « Comment rentrer dans les limites » : solutions concrètes, applicables en un clic (plan de livraison et assistant)
import Link from "next/link";
import { solutionsTournees } from "@/lib/solutions-tournees";
import { appliquerSolution } from "@/lib/actions-livraisons";
import type { planLivraisons } from "@/lib/livraisons";

type Plan = Awaited<ReturnType<typeof planLivraisons>>;

export default async function BlocSolutions({ date, dateISO, plan, tourneeJourId, retour, intro }: { date: Date; dateISO: string; plan?: Plan; tourneeJourId?: number | null; retour: string; intro?: string }) {
  let c: Awaited<ReturnType<typeof solutionsTournees>>;
  try { c = await solutionsTournees(date, plan); }
  catch (e) { console.error("Solutions de tournées :", e); c = { problemes: [], solutions: [], sansGps: false, libres: [], bloquees: ["Le calcul automatique des solutions a échoué : déplacez des arrêts à la main dans le plan de livraison."] }; }
  // En mode « une tournée », on garde les solutions qui la concernent
  const liste = c.solutions.map((s, i) => ({ s, i })).filter(({ s }) => !tourneeJourId || s.tourneeJourIds?.includes(tourneeJourId));
  const problemes = tourneeJourId ? c.problemes.filter((p) => plan?.tournees.some((t) => t.id === tourneeJourId && p.includes(`« ${t.tournee.nom} »`)) ?? true) : c.problemes;
  if (!problemes.length && !c.bloquees.length && !liste.length) {
    if (!plan || plan.conflits.length === 0) return null;
  }
  return (
    <section className="carte solutions" id="solutions">
      <h3>Comment rentrer dans les limites</h3>
      <p className="muted">{intro ?? "L'assistant a testé les réorganisations possibles"} (ordre de passage, déplacement d&apos;arrêts vers une autre tournée, changement de camion, heure de départ) en respectant la durée maximale, les horaires de réception et la capacité des camions. Les solutions qui règlent tout sont en premier.</p>
      {problemes.length > 0 && <ul className="problemes">{problemes.map((p) => <li key={p}>{p}</li>)}</ul>}
      {c.bloquees.length > 0 && <ul className="texte-alerte">{c.bloquees.map((b) => <li key={b}>{b}</li>)}</ul>}
      {liste.length > 0 ? (
        <ol>
          {liste.map(({ s, i }, k) => (
            <li key={s.titre} className={s.resout ? "" : "partielle"}>
              <div>
                <strong>{s.titre}</strong>
                {s.resout ? <span className="badge vert">règle le problème</span> : <span className="badge orange">{s.ordres.length || s.vehicules?.length ? "amélioration partielle" : "à faire à la main"}</span>}
                <div className="muted">{s.detail}</div>
              </div>
              {(s.ordres.length > 0 || s.departs.length > 0 || (s.vehicules?.length ?? 0) > 0) && (
                <form action={appliquerSolution}>
                  <input type="hidden" name="date" value={dateISO} /><input type="hidden" name="index" value={i} /><input type="hidden" name="titre" value={s.titre} /><input type="hidden" name="retour" value={retour} />
                  <button className={k === 0 ? "" : "second"}>Appliquer</button>
                </form>
              )}
            </li>
          ))}
        </ol>
      ) : problemes.length > 0 ? <p>Aucune réorganisation ne suffit avec les tournées et les camions actuels.</p> : null}
      {problemes.length > 0 && !liste.some(({ s }) => s.resout) && <p><strong>Il faut une tournée de plus :</strong> lancez l&apos;<Link href={`/livraisons/assistant?date=${dateISO}`}>assistant sur toutes les tournées</Link>, il créera la tournée manquante{c.libres.length ? <> ; véhicule(s) libre(s) ce jour-là : {c.libres.join(", ")}</> : " (aucun véhicule libre ce jour-là : ajoutez-en un dans Administration > Véhicules)"}.</p>}
    </section>
  );
}
