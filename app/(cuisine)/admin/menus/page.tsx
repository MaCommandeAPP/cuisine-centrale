import { exigerRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { ajouterPlatMenu, retirerPlatMenu, publierMenu, dupliquerSemaine } from "@/lib/actions";
import { aujourdhuiISO, versDate, versISO, lundiDe, ajouterJours, formatDate } from "@/lib/dates";
import { COMPOSANTES } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ semaine?: string }> }) {
  await exigerRole("ADMIN", "CUISINE");
  const { semaine } = await searchParams;
  const lundi = lundiDe(versDate(semaine ?? aujourdhuiISO()));
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  const menus = await db.menu.findMany({
    where: { date: { gte: lundi, lt: ajouterJours(lundi, 7) } },
    include: { plats: { include: { recette: true } } },
  });
  const recettes = await db.recette.findMany({ where: { actif: true }, orderBy: [{ composante: "asc" }, { nom: "asc" }] });
  const ordre = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };

  return (
    <>
      <h2>Menus</h2>
      <p className="sous">Plusieurs plats par composante : les établissements choisissent parmi eux, dans la limite fixée pour chacun.</p>
      <div className="ligne">
        <Link className="bouton second" href={`/admin/menus?semaine=${versISO(ajouterJours(lundi, -7))}`}>← Semaine précédente</Link>
        <strong style={{ padding: "7px 4px" }}>Semaine du {formatDate(lundi).toLowerCase()}</strong>
        <Link className="bouton second" href={`/admin/menus?semaine=${versISO(ajouterJours(lundi, 7))}`}>Semaine suivante →</Link>
        <form action={dupliquerSemaine} style={{ margin: 0 }}><input type="hidden" name="lundi" value={versISO(lundi)} /><button className="second">Recopier sur la semaine suivante</button></form>
      </div>
      {(["MIDI", "SOIR"] as const).map((repas) => (
        <div key={repas}>
          <h3>{repas === "MIDI" ? "Midi" : "Soir"}</h3>
          <div className="semaine">
            {jours.map((d) => {
              const m = menus.find((x) => versISO(x.date) === versISO(d) && x.repas === repas);
              const plats = [...(m?.plats ?? [])].sort((a, b) => ordre(a.composante) - ordre(b.composante));
              return (
                <div key={versISO(d)} className="jour">
                  <div className="titre-jour"><span>{formatDate(d)}</span>
                  {m && plats.length > 0 && <span className={`badge ${m.publie ? "vert" : "orange"}`}>{m.publie ? "publié" : "brouillon"}</span>}</div>
                  {plats.map((p) => (
                    <form key={p.id} action={retirerPlatMenu} className="plat-menu">
                      <input type="hidden" name="platId" value={p.id} />
                      <span><span className="comp">{p.composante}</span>{p.recette.nom}</span>
                      <button className="danger" title="Retirer">×</button>
                    </form>
                  ))}
                  <form action={ajouterPlatMenu} style={{ marginTop: 6 }}>
                    <input type="hidden" name="date" value={versISO(d)} /><input type="hidden" name="repas" value={repas} />
                    <select name="recetteId" style={{ width: "100%", fontSize: 12.5, padding: "6px 8px" }} required>
                      <option value="">+ ajouter un plat</option>
                      {recettes.map((r) => <option key={r.id} value={r.id}>{r.composante} · {r.nom}</option>)}
                    </select>
                    <button className="second petit-bouton" style={{ marginTop: 6 }}>Ajouter</button>
                  </form>
                  {plats.length > 0 && (
                    <form action={publierMenu} style={{ marginTop: 6 }}>
                      <input type="hidden" name="date" value={versISO(d)} /><input type="hidden" name="repas" value={repas} />
                      <input type="hidden" name="publie" value={m?.publie ? "0" : "1"} />
                      <button className={`petit-bouton${m?.publie ? " second" : ""}`}>{m?.publie ? "Dépublier" : "Publier"}</button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
