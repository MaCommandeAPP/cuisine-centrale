import Link from "next/link";
import LogoSociete from "@/components/LogoSociete";
import { redirect } from "next/navigation";
import OublierGestion from "@/components/OublierGestion";
import { aDroitCuisine, libelleFonction } from "@/lib/droits";
import MenuCuisine from "@/components/MenuCuisine";
import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { deconnexion } from "@/lib/actions-auth";
import { moisValide } from "@/lib/gestion";
import VueConsolidee from "@/components/gestion/VueConsolidee";

export const dynamic = "force-dynamic";

// Vue consolidée de l'administrateur : tous les codes de gestion côte à côte
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string; code?: string }> }) {
  const u = await exigerRole("ADMIN", "GESTION", "DIRECTEUR", "CUISINE");
  if (u.role === "DIRECTEUR") redirect("/direction");
  if (u.role === "CUISINE") {
    // Profil d'un membre de l'équipe : ses modules autorisés (menu de gauche) et la synthèse de ses codes de gestion
    const mesSites = await sitesAttribues(u);
    if (!mesSites.length) redirect("/");
    const sp = await searchParams;
    const details = await db.siteGestion.findMany({ where: { id: { in: mesSites.map((x) => x.id) } }, orderBy: { code: "asc" } });
    return (
      <div className="app" data-contexte={`${u.nom} · Mon profil`}>
        <OublierGestion />
        <MenuCuisine u={u} profil />
        <main>
          <div className="entete-page">
            <div><h2>Mon profil · {u.nom}</h2><p className="sous">{libelleFonction(u.fonction) ?? "Équipe"} · modules autorisés dans le menu de gauche. Choisissez un code de gestion pour l&apos;ouvrir, ou suivez-les ensemble ci-dessous.</p></div>
          </div>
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
          <VueConsolidee sites={details} mois={moisValide(sp.mois)} cumul={sp.cumul === "1"} base="/gestion" lienCodes="/gestion" code={Number(sp.code) || undefined} />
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
        <div className="marque"><LogoSociete repli="€" className="logo gs-logo" /><div><strong>Espace gestion</strong><span>Vue consolidée · administrateur</span></div></div>
        <div className="ligne" style={{ margin: 0 }}>
          <Link href="/admin">⌂ Administration</Link>
          <Link href="/admin/gestion">Codes de gestion</Link>
          <Link href="/admin/gestion/parametres">Taux de charges et TVA</Link>
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </header>
      <main className="gs-contenu">
        <VueConsolidee sites={sites} mois={mois} cumul={cumul} base="/gestion" lienCodes="/admin/gestion" code={Number(sp.code) || undefined} />
      </main>
    </div>
  );
}
