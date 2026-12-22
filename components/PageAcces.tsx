import { lireParametres } from "@/lib/parametres";
import LogoSociete from "@/components/LogoSociete";

// Mise en page des écrans d'accès client (lien dédié), distincte de la connexion cuisine
export default async function PageAcces({ titre, sousTitre, children }: { titre: string; sousTitre?: string; children: React.ReactNode }) {
  const p = await lireParametres();
  return (
    <div className="acces">
      <div className="acces-carte">
        <div className="acces-marque"><LogoSociete repli="logiciel" /><span>{p.nomCuisine}</span></div>
        <h1>{titre}</h1>
        {sousTitre && <p className="acces-sous">{sousTitre}</p>}
        {children}
      </div>
      <p className="acces-pied">Espace de commande des établissements · {p.nomCuisine}</p>
    </div>
  );
}
