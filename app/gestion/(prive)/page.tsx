import Link from "next/link";
import { redirect } from "next/navigation";
import OublierGestion from "@/components/OublierGestion";
import { libelleFonction, voitResultats } from "@/lib/droits";
import Accueil from "@/components/Accueil";
import MenuCuisine from "@/components/MenuCuisine";
import { espaceEquipe } from "@/lib/espaces";
import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { moisValide } from "@/lib/gestion";
import VueConsolidee from "@/components/gestion/VueConsolidee";

export const dynamic = "force-dynamic";

// Profil d'un membre de l'équipe avec ses codes de gestion ; les autres comptes sont envoyés sur leur accueil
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
        {voitResultats(u.droits) && <VueConsolidee sites={details} mois={moisValide(sp.mois)} cumul={sp.cumul === "1"} base="/gestion" lienCodes="/gestion" code={Number(sp.code) || undefined} />}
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
    const sous = `${libelleFonction(u.fonction) ?? "Équipe"} · vos codes de gestion, ensemble ou un par un.`;
    return (
      <div className="app">
        <OublierGestion />
        <MenuCuisine u={u} profil />
        <main>
          {espace.accueil === "/gestion" ? <Accueil espace={espace} titre={`Bonjour ${u.nom.split(" ")[0]}`} sous={sous}>{tableau}</Accueil> : <>
            <div className="entete-page"><div><h2>Mon profil · {u.nom}</h2><p className="sous">{sous}</p></div></div>
            {tableau}
          </>}
        </main>
      </div>
    );
  }
  if (u.role === "GESTION") {
    const s = await db.siteGestion.findUnique({ where: { utilisateurId: u.id } });
    redirect(s ? `/gestion/${s.id}` : "/gestion/connexion");
  }
  // Administrateur : l'analyse consolidée est sur son accueil (anciens liens et favoris)
  const q = new URLSearchParams(Object.entries(await searchParams).filter((x): x is [string, string] => typeof x[1] === "string")).toString();
  redirect(`/admin${q ? `?${q}` : ""}`);
}
