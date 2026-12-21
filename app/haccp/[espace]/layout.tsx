import { exigerModuleVendu } from "@/lib/modules-vendus";
import LogoSociete from "@/components/LogoSociete";
import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import { exigerEspaceHaccp } from "@/lib/haccp";
import { deconnexion } from "@/lib/actions-auth";
import { db } from "@/lib/db";
import MenuGestion from "@/components/MenuGestion";
import { gestionActive } from "@/lib/contexte";
import MenuCuisine from "@/components/MenuCuisine";

export const dynamic = "force-dynamic";

// Module HACCP : menu propre, pour la cuisine centrale ou pour un site en gestion
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ espace: string }> }) {
  const { espace } = await params;
  await exigerModuleVendu("haccp");
  const ctx = await exigerEspaceHaccp(espace);
  const b = `/haccp/${ctx.espace}`;
  const nc = await db.haccpNonConformite.count({ where: { espace: ctx.espace, statut: "OUVERTE" } });
  const ouverte = await gestionActive(ctx.u);
  // Gestion ouverte dont c'est le HACCP (celui de la cuisine pour un site cuisine centrale)
  const site = ouverte && ctx.espace === String(ouverte.id) ? ouverte : null;
  // Code de gestion : le HACCP s'affiche dans le menu de son espace
  if (site) return <div className="app gs-app"><MenuGestion u={ctx.u} site={site} /><main>{children}</main></div>;
  // HACCP de la cuisine centrale : intégré au menu de la cuisine (ou du profil), sans changer d'écran
  if (ctx.cuisine && ctx.u.role !== "GESTION") return <div className="app"><MenuCuisine u={ctx.u} profil /><main>{children}</main></div>;
  return (
    <div className="app">
      <nav className="menu menu-haccp" data-contexte={`${ctx.u.nom} · HACCP ${ctx.nom}`}>
        <div className="marque"><LogoSociete repli="H" className="logo logo-haccp" /><div><strong>HACCP</strong><span>{ctx.nom}</span></div></div>
        <a href="/profil" className="retour-admin">⌂ Mon profil</a>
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
