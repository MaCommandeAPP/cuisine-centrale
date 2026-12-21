import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { COMPOSANTES } from "@/lib/constantes";
import { initialiserContenants, ATELIERS, atelierDe } from "@/lib/conditionnements";
import { enregistrerAttributions } from "@/lib/actions-conditionnements";
import OngletsCondi from "@/components/OngletsCondi";

export const dynamic = "force-dynamic";
const PAR_PAGE = 150;

// Attribution condi. : le modèle de conditionnement et l'atelier de chaque fiche recette
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; composante?: string; modele?: string; q?: string; page?: string }> }) {
  await exigerDroit("production");
  await initialiserContenants();
  const sp = await searchParams;
  const composante = sp.composante && COMPOSANTES.includes(sp.composante) ? sp.composante : "";
  const modele = sp.modele === "sans" ? "sans" : Number(sp.modele) || 0;
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.RecetteWhereInput = {
    actif: true,
    ...(composante ? { composante } : {}),
    ...(modele === "sans" ? { modeleCondiId: null } : modele ? { modeleCondiId: modele } : {}),
    ...(sp.q ? { nom: { contains: sp.q, mode: "insensitive" } } : {}),
  };
  const [modeles, recettes, total, sans] = await Promise.all([
    db.modeleCondi.findMany({ where: { actif: true }, orderBy: [{ dossier: "asc" }, { nom: "asc" }], include: { _count: { select: { recettes: true } } } }),
    db.recette.findMany({ where, orderBy: [{ composante: "asc" }, { nom: "asc" }], skip: (page - 1) * PAR_PAGE, take: PAR_PAGE, select: { id: true, nom: true, composante: true, modeleCondiId: true, atelier: true } }),
    db.recette.count({ where }),
    db.recette.count({ where: { actif: true, modeleCondiId: null } }),
  ]);
  const dossiers = [...new Set(modeles.map((m) => m.dossier))].sort((a, b) => COMPOSANTES.indexOf(a) - COMPOSANTES.indexOf(b));
  const filtres = new URLSearchParams(Object.entries({ composante, modele: modele ? String(modele) : "", q: sp.q ?? "" }).filter(([, v]) => v));
  const lien = (q: Record<string, string>) => `/conditionnement/attribution?${new URLSearchParams({ ...Object.fromEntries(filtres), ...q })}`;
  const pages = Math.ceil(total / PAR_PAGE);

  return (
    <>
      <h2>Conditionnement</h2>
      <OngletsCondi actif="/conditionnement/attribution" />
      {sp.ok && <div className="ok">{sp.ok} fiche(s) enregistrée(s).</div>}
      <div className="attribution">
        <aside className="carte attribution-modeles">
          <Link href="/conditionnement/attribution" className={!modele ? "actif" : ""}>Toutes les fiches</Link>
          <Link href="/conditionnement/attribution?modele=sans" className={modele === "sans" ? "actif" : ""}>Sans modèle ({sans})</Link>
          {dossiers.map((d) => (
            <div key={d}>
              <div className="attribution-dossier">{d}</div>
              {modeles.filter((m) => m.dossier === d).map((m) => (
                <Link key={m.id} href={`/conditionnement/attribution?modele=${m.id}`} className={modele === m.id ? "actif" : ""}>{m.nom} <span className="muted">({m._count.recettes})</span></Link>
              ))}
            </div>
          ))}
        </aside>
        <div>
          <form className="ligne no-print">
            {modele ? <input type="hidden" name="modele" value={String(modele)} /> : null}
            <label className="champ">Composante<select name="composante" defaultValue={composante}><option value="">Toutes</option>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="champ">Recherche<input name="q" defaultValue={sp.q ?? ""} placeholder="nom de la fiche" /></label>
            <button className="second">Filtrer</button>
          </form>
          <form action={enregistrerAttributions}>
            <input type="hidden" name="retour" value={filtres.toString() ? `&${filtres}` : ""} />
            <div className="tableau tableau-condi">
              <table>
                <thead><tr><th>Composante</th><th>Désignation</th><th>Modèle de conditionnement</th><th>Atelier</th></tr></thead>
                <tbody>
                  {recettes.map((r) => (
                    <tr key={r.id}>
                      <td>{r.composante}<input type="hidden" name="ids" value={r.id} /></td>
                      <td><Link href={`/admin/recettes/${r.id}`}>{r.nom}</Link></td>
                      <td>
                        <select name={`m_${r.id}`} defaultValue={r.modeleCondiId ?? ""}>
                          <option value="">— règles par grammage —</option>
                          {dossiers.map((d) => <optgroup key={d} label={d}>{modeles.filter((m) => m.dossier === d).map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}</optgroup>)}
                        </select>
                      </td>
                      <td>
                        <select name={`a_${r.id}`} defaultValue={r.atelier ?? ""}>
                          <option value="">{atelierDe({ atelier: null, composante: r.composante })} (par défaut)</option>
                          {[...new Set([...ATELIERS, ...(r.atelier ? [r.atelier] : [])])].map((a) => <option key={a}>{a}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                  {recettes.length === 0 && <tr><td colSpan={4} className="muted">Aucune fiche.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="barre-actions">
              {recettes.length > 0 && <button>Enregistrer les {recettes.length} fiche(s) affichée(s)</button>}
              {pages > 1 && <span className="muted"> Page {page} / {pages} · {page > 1 && <Link href={lien({ page: String(page - 1) })}>← précédente</Link>} {page < pages && <Link href={lien({ page: String(page + 1) })}>suivante →</Link>}</span>}
            </div>
          </form>
        </div>
      </div>
    </>
  );
}
