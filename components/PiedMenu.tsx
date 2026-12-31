import Link from "next/link";
import { deconnexion } from "@/lib/actions-auth";

// Menu du compte, en haut à droite (et dans le panneau du téléphone) : la personne connectée, son compte et la déconnexion
export default function PiedMenu({ nom, role, compte, sortie = deconnexion }: { nom: string; role: string; compte?: string; sortie?: () => Promise<void> }) {
  return (
    <div className="pied">
      <div className="nom">{nom}</div>
      <div className="role">{role}</div>
      <div className="actions">
        {compte && <Link href={compte}>Mon compte</Link>}
        <form action={sortie}><button className="lien-bouton">Se déconnecter</button></form>
      </div>
    </div>
  );
}
