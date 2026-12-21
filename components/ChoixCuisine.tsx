import { db } from "@/lib/db";
import { cuisinesVisibles } from "@/lib/contexte";
import type { UtilisateurConnecte } from "@/lib/auth";

// Choix de la cuisine centrale d'un nouvel élément (tournée, véhicule, chauffeur), quand la personne en voit plusieurs
export default async function ChoixCuisine({ u }: { u: UtilisateurConnecte }) {
  const ids = await cuisinesVisibles(u);
  const cuisines = await db.siteGestion.findMany({ where: { accesCuisineCentrale: true, actif: true, ...(ids ? { id: { in: ids } } : {}) }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } });
  if (cuisines.length < 2) return null;
  return (
    <label className="champ">Cuisine centrale<select name="cuisineId" defaultValue={cuisines[0].id}>{cuisines.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.nom}</option>)}</select></label>
  );
}
