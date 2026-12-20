import Link from "next/link";
import { redirect } from "next/navigation";
import OublierGestion from "@/components/OublierGestion";
import { aDroitCuisine } from "@/lib/droits";
import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { deconnexion } from "@/lib/actions-auth";
import { moisValide } from "@/lib/gestion";
import VueConsolidee from "@/components/gestion/VueConsolidee";

export const dynamic = "force-dynamic";

// Vue consolidée de l'administrateur : tous les codes de gestion côte à côte
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string }> }) {
  const u = await exigerRole("ADMIN", "GESTION", "DIRECTEUR", "CUISINE");
  if (u.role === "DIRECTEUR") redirect("/direction");
  if (u.role === "CUISINE") {
    const mesSites = await sitesAttribues(u);
    if (mesSites.length <= 1) redirect(mesSites[0] ? `/gestion/${mesSites[0].id}` : "/");
    const details = await db.siteGestion.findMany({ where: { id: { in: mesSites.map((x) => x.id) } }, orderBy: { code: "asc" } });
    return (
      <div className="gs-consolide" data-contexte={`${u.nom} · Mes établissements`}>
        <OublierGestion />
        <header className="gs-barre">
          <div className="marque"><div className="logo gs-logo">€</div><div><strong>Mes établissements</strong><span>{u.nom}</span></div></div>
          <div className="ligne" style={{ margin: 0 }}>
            {aDroitCuisine(u.droits) && <Link href="/">Cuisine centrale</Link>}
            <Link href="/compte">Mon compte</Link>
            <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
          </div>
        </header>
        <main className="gs-contenu">
          <h2>Choisissez un établissement</h2>
          <div className="grille-sites">
            {details.map((x) => (
              <Link key={x.id} href={`/gestion/${x.id}`} className="carte carte-site">
                <span className="code-gestion grand">{x.code}</span>
                <strong>{x.nom}</strong>
                <span className="muted">{x.type}{x.responsable ? ` · ${x.responsable}` : ""}</span>
              </Link>
            ))}
          </div>
        </main>
      </div>
    );
  }
  if (u.role === "GESTION") {
    const s = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
    redirect(s ? `/gestion/${s.id}` : "/gestion/connexion");
  }
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const cumul = sp.cumul === "1";
  const sites = await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" } });
  return (
    <div className="gs-consolide">
      <OublierGestion />
      <header className="gs-barre">
        <div className="marque"><div className="logo gs-logo">€</div><div><strong>Espace gestion</strong><span>Vue consolidée · administrateur</span></div></div>
        <div className="ligne" style={{ margin: 0 }}>
          <Link href="/admin">⌂ Administration</Link>
          <Link href="/admin/gestion">Codes de gestion</Link>
          <Link href="/admin/gestion/parametres">Taux de charges et TVA</Link>
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </header>
      <main className="gs-contenu">
        <VueConsolidee sites={sites} mois={mois} cumul={cumul} base="/gestion" lienCodes="/admin/gestion" />
      </main>
    </div>
  );
}
