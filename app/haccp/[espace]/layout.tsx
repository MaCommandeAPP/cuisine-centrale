import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import { exigerEspaceHaccp } from "@/lib/haccp";
import { deconnexion } from "@/lib/actions-auth";
import { db } from "@/lib/db";
import MenuGestion from "@/components/MenuGestion";

export const dynamic = "force-dynamic";

// Module HACCP : menu propre, pour la cuisine centrale ou pour un site en gestion
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ espace: string }> }) {
  const { espace } = await params;
  const ctx = await exigerEspaceHaccp(espace);
  const b = `/haccp/${ctx.espace}`;
  const nc = await db.haccpNonConformite.count({ where: { espace: ctx.espace, statut: "OUVERTE" } });
  const site = ctx.u.role === "GESTION" ? await db.siteGestion.findUnique({ where: { utilisateurId: ctx.u.id } }) : null;
  // Code de gestion : le HACCP s'affiche dans le menu de son espace
  if (site) return <div className="app gs-app"><MenuGestion u={ctx.u} site={site} /><main>{children}</main></div>;
  return (
    <div className="app">
      <nav className="menu menu-haccp">
        <div className="marque"><div className="logo logo-haccp">H</div><div><strong>HACCP</strong><span>{ctx.nom}</span></div></div>
        {ctx.u.role === "ADMIN" && <Link href="/admin" className="retour-admin">← Administration</Link>}
        {ctx.cuisine && <Link href="/" className="retour-admin">← Cuisine centrale</Link>}
        {!ctx.cuisine && <Link href={`/gestion/${ctx.siteId}`} className="retour-admin">← Gestion du site</Link>}
        <LienMenu href={b} icone="accueil" exact>Tableau de bord</LienMenu>
        <div className="groupe">Enregistrements du jour</div>
        <LienMenu href={`${b}/receptions`} icone="panier">Réception et lots</LienMenu>
        <LienMenu href={`${b}/temperatures`} icone="alerte">Températures</LienMenu>
        <LienMenu href={`${b}/cuissons`} icone="production">Cuissons et refroidissement</LienMenu>
        <LienMenu href={`${b}/plats-temoins`} icone="menus">Plats témoins</LienMenu>
        <LienMenu href={`${b}/nettoyage`} icone="historique">Nettoyage et désinfection</LienMenu>
        <div className="groupe">Suivi</div>
        <LienMenu href={`${b}/tracabilite`} icone="cle">Traçabilité</LienMenu>
        <LienMenu href={`${b}/non-conformites`} icone="alerte">Non-conformités{nc > 0 ? ` (${nc})` : ""}</LienMenu>
        <LienMenu href={`${b}/controles`} icone="analyse">Contrôles périodiques</LienMenu>
        {ctx.cuisine && <LienMenu href={`${b}/livraisons`} icone="livraison">Températures de livraison</LienMenu>}
        <LienMenu href={`${b}/registre`} icone="recettes">Registre imprimable</LienMenu>
        <LienMenu href={`${b}/parametres`} icone="parametres">Paramétrage</LienMenu>
        <div className="pied">
          <div className="nom">{ctx.u.nom}</div>
          <div className="role">{ctx.u.email}</div>
          <div className="actions"><form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form></div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
