import Link from "next/link";
import { deconnexion } from "@/lib/actions-auth";

// Bas du menu de gauche : la personne connectée, son compte et la déconnexion
export default function PiedMenu({ nom, role, compte }: { nom: string; role: string; compte?: string }) {
  return (
    <div className="pied">
      <div className="nom">{nom}</div>
      <div className="role">{role}</div>
      <div className="actions">
        {compte && <Link href={compte}>Mon compte</Link>}
        <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
      </div>
    </div>
  );
}
