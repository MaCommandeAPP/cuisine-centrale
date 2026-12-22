import Link from "next/link";
import { redirect } from "next/navigation";
import OublierGestion from "@/components/OublierGestion";
import { aDroitCuisine, libelleFonction } from "@/lib/droits";
import Accueil from "@/components/Accueil";
import MenuAdmin from "@/components/MenuAdmin";
import MenuCuisine from "@/components/MenuCuisine";
import { espaceEquipe } from "@/lib/espaces";
import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { moisValide } from "@/lib/gestion";
import VueConsolidee from "@/components/gestion/VueConsolidee";

export const dynamic = "force-dynamic";

// Vue consolidée de l'administrateur : tous les codes de gestion côte à côte
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string; code?: string }> }) {
  const u = await exigerRole("ADMIN", "GESTION", "DIRECTEUR", "CUISINE");
  if (u.role === "DIRECTEUR") redirect("/direction");
  if (u.role === "CUISINE") {
    // Profil d'un membre de l'équipe : ses apps (si c'est sa page d'accueil) et la synthèse de ses codes de gestion
    const mesSites = await sitesAttribues(u);
    if (!mesSites.length) redirect("/");
    const sp = await searchParams;
    const details = await db.siteGestion.findMany({ where: { id: { in: mesSites.map((x) => x.id) } }, orderBy: { code: "asc" } });
    const espace = await espaceEquipe(u);
    const tableau = (
      <>
        <VueConsolidee sites={details} mois={moisValide(sp.mois)} cumul={sp.cumul === "1"} base="/gestion" lienCodes="/gestion" code={Number(sp.code) || undefined} />
        <h3>Mes codes de gestion</h3>
        <div className="grille-sites">
          {details.map((x) => (
            <Link key={x.id} href={`/gestion/${x.id}`} className="carte carte-site">
              <span className="code-gestion grand">{x.code}</span>
              <strong>{x.nom}</strong>
              <span className="muted">{x.type}{x.responsable ? ` · ${x.responsable}` : ""}</span>
              <span className="lien-ouvrir">Ouvrir la gestion →</span>
            </Link>
          ))}
        </div>
      </>
    );
    return (
      <div className="app">
        <OublierGestion />
        <MenuCuisine u={u} profil />
        <main>
          <div className="entete-page">
            <div><h2>Mon profil · {u.nom}</h2><p className="sous">{libelleFonction(u.fonction) ?? "Équipe"} · vos codes de gestion, ensemble ou un par un.</p></div>
          </div>
          {espace.accueil === "/gestion" ? <Accueil espace={espace}>{tableau}</Accueil> : tableau}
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
    <div className="app gs-app">
      <MenuAdmin u={u} />
      <main>
        <VueConsolidee sites={sites} mois={mois} cumul={cumul} base="/gestion" lienCodes="/admin/gestion" code={Number(sp.code) || undefined} />
      </main>
    </div>
  );
}
