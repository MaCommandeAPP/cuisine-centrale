import type { Base } from "@/lib/previsionnel-calcul";

// Base de calcul (production, achats, conditionnement), à placer dans un formulaire de critères
export default function ChoixBase({ base }: { base: Base }) {
  return (
    <label className="champ">Calculer sur
      <select name="base" defaultValue={base}><option value="reel">Réel (commandes reçues)</option><option value="previ">Prévisionnel</option></select>
    </label>
  );
}
