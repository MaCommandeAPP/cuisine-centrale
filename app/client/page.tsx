import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// En attendant l'authentification : choix de l'établissement pour simuler la connexion
export default async function Page() {
  const etabs = await db.etablissement.findMany({ where: { actif: true }, orderBy: { nom: "asc" } });
  return (
    <>
      <h2>Site de commande des établissements</h2>
      <p className="sous">Version de démonstration : choisissez l'établissement pour lequel vous voulez commander. Chaque établissement aura ensuite son propre compte.</p>
      {etabs.length === 0 && <div className="alerte">Aucun établissement n'est encore créé. Côté cuisine, ajoutez-en un dans Administration &gt; Établissements (ou chargez les données d'exemple avec <code>npm run db:seed</code>).</div>}
      <div className="grille">
        {etabs.map((e) => <Link key={e.id} href={`/client/${e.id}`} className="carte"><strong>{e.nom}</strong><br /><span className="muted">{e.type}</span></Link>)}
      </div>
    </>
  );
}
