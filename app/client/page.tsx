import Icone from "@/components/Icone";
import { redirect } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// En attendant l'authentification : choix de l'établissement pour simuler la connexion
export default async function Page() {
  const u = await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  if (u.role === "ETABLISSEMENT") redirect(`/client/${u.etablissementId}`);
  const etabs = await db.etablissement.findMany({ where: { actif: true }, orderBy: { nom: "asc" } });
  return (
    <>
      <h2>Site de commande des établissements</h2>
      <p className="sous">Vous êtes connecté avec un compte cuisine : choisissez l'établissement pour lequel commander. Les comptes établissement arrivent directement sur leurs commandes.</p>
      {etabs.length === 0 && <div className="alerte">Aucun établissement n'est encore créé. Côté cuisine, ajoutez-en un dans Administration &gt; Établissements (ou chargez les données d'exemple avec <code>npm run db:seed</code>).</div>}
      <div className="grille">
        {etabs.map((e) => <Link key={e.id} href={`/client/${e.id}`} className="carte"><div className="tuile-icone"><Icone nom="etablissements" /></div><strong>{e.nom}</strong><br /><span className="muted">{e.type}</span></Link>)}
      </div>
    </>
  );
}
