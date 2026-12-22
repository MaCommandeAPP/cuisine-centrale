import type { EspaceApps } from "@/lib/apps";
import GrilleApps from "./GrilleApps";

// Page d'accueil avec des chiffres : les apps en petit à gauche, le tableau de bord à droite.
// Un compte sans tableau de bord garde les grandes tuiles (GrilleApps seul).
export default function Accueil({ espace, children }: { espace: EspaceApps; children: React.ReactNode }) {
  return (
    <div className="accueil">
      <GrilleApps espace={espace} />
      <div className="accueil-corps">{children}</div>
    </div>
  );
}
