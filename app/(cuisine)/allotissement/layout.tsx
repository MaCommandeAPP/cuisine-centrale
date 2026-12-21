import { exigerDroit } from "@/lib/auth";
import { cuisinesAllot } from "@/lib/allotissement";
import { choisirCuisineAllot } from "@/lib/actions-allotissement";

// Chaque cuisine centrale a son local d'allotissement : choix de la cuisine quand on en voit plusieurs
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerDroit("allotissement");
  const { liste, choisie } = await cuisinesAllot(u);
  const c = liste.find((x) => x.id === choisie);
  return (
    <>
      {liste.length > 1 && (
        <form action={choisirCuisineAllot} className="carte ligne no-print">
          <input type="hidden" name="retour" value="/allotissement" />
          <label className="champ">Allotissement de la cuisine centrale
            <select name="cuisineId" defaultValue={choisie ?? undefined}>{liste.map((x) => <option key={x.id} value={x.id}>{x.code} · {x.nom}</option>)}</select>
          </label>
          <button>Afficher</button>
        </form>
      )}
      {liste.length === 1 && c && <p className="muted no-print">Allotissement de la cuisine centrale <strong>{c.code} · {c.nom}</strong></p>}
      {children}
    </>
  );
}
