import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole, sitesAccessibles } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
import EnteteClient from "@/components/EnteteClient";

export const dynamic = "force-dynamic";

// Choix du site : direct s'il n'y en a qu'un
export default async function Page() {
  const u = await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  const sites = await sitesAccessibles(u);
  if (u.role === "ETABLISSEMENT" && sites.length === 1) redirect(`/client/${sites[0].id}`);
  const p = await lireParametres();
  return (
    <>
      <EnteteClient u={u} sites={sites} cuisine={p.nomCuisine} />
      <main className="ec-contenu">
        <div className="ec-hero"><div><p className="ec-surtitre">Bonjour</p><h1>Choisissez un site</h1><p>{u.role === "ETABLISSEMENT" ? `Votre adresse a accès à ${sites.length} établissement(s).` : "Compte cuisine : vous pouvez commander pour n'importe quel établissement."}</p></div></div>
        {sites.length === 0 && <div className="alerte">Aucun établissement n'est associé à votre adresse. Contactez la cuisine centrale.</div>}
        <div className="ec-sites-grille">
          {sites.map((s) => (
            <Link key={s.id} href={`/client/${s.id}`} className="ec-site-carte">
              <span className="ec-site-type">{s.type}</span>
              <strong>{s.nom}</strong>
              <span className="ec-fleche">Accéder →</span>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
