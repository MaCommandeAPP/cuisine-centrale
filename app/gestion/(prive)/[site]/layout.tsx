import Link from "next/link";
import { exigerSiteGestion } from "@/lib/gestion";
import { db } from "@/lib/db";
import { deconnexion } from "@/lib/actions-auth";
import LienMenu from "@/components/LienMenu";

// Espace d'un site : menu latéral propre à la gestion
export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ site: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  const autres = u.role === "ADMIN" ? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }) : [];
  const b = `/gestion/${site.id}`;
  const m = (cle: string) => site.modules.includes(cle);
  const nbMenus = await db.carteMenu.count({ where: { siteId: site.id } });
  return (
    <div className="app gs-app">
      <nav className="menu gs-menu">
        <div className="marque"><div className="logo gs-logo">€</div><div><strong>Espace gestion</strong><span>{site.code}</span></div></div>
        <div className="gs-site"><strong>{site.nom}</strong><span>{site.type}</span></div>
        {u.role === "ADMIN" && (
          <details className="gs-changer">
            <summary>Changer de site</summary>
            <Link href="/admin">Retour à l&apos;administration</Link>
            <Link href="/gestion">Vue consolidée (tous les sites)</Link>
            {autres.filter((a) => a.id !== site.id).map((a) => <Link key={a.id} href={`/gestion/${a.id}`}>{a.code} · {a.nom}</Link>)}
          </details>
        )}
        <LienMenu href={b} icone="analyse" exact>Tableau de bord</LienMenu>
        {site.accesCuisineCentrale && (<><div className="groupe">Cuisine centrale</div><LienMenu href="/" icone="production">Commandes, production et livraisons</LienMenu></>)}
        {["effectifs", "achats", "frais", "personnel", "ventes", "factures"].some((m) => site.modules.includes(m)) && <div className="groupe">Saisies</div>}
        {m("effectifs") && <LienMenu href={`${b}/effectifs`} icone="convives">Effectifs</LienMenu>}
        {m("achats") && <LienMenu href={`${b}/achats`} icone="panier">Achats (factures)</LienMenu>}
        {m("achats") && <LienMenu href={`${b}/stocks`} icone="produits">Stocks et inventaire</LienMenu>}
        {m("frais") && <LienMenu href={`${b}/frais`} icone="euro">Frais généraux</LienMenu>}
        {m("personnel") && <LienMenu href={`${b}/personnel`} icone="utilisateurs">Personnel et paie</LienMenu>}
        {m("ventes") && <LienMenu href={`${b}/ventes`} icone="commandes">Ventes</LienMenu>}
        {m("factures") && <LienMenu href={`${b}/factures`} icone="recettes">Factures et MAD</LienMenu>}
        {nbMenus > 0 && !site.accesCuisineCentrale && <><div className="groupe">Menus</div><LienMenu href={`${b}/menus`} icone="menus">Menus du site</LienMenu></>}
        {m("haccp") && <><div className="groupe">Hygiène</div><LienMenu href={`/haccp/${site.id}`} icone="alerte">HACCP</LienMenu></>}
        {site.accesCuisineCentrale && m("haccp") && <LienMenu href="/haccp/cuisine" icone="alerte">HACCP cuisine centrale</LienMenu>}
        <div className="groupe">Pilotage</div>
        {m("pilotage") && <LienMenu href={`${b}/budget`} icone="budget">Budget</LienMenu>}
        {m("pilotage") && <LienMenu href={`${b}/rapport`} icone="recettes">Rapport et EGalim</LienMenu>}
        <LienMenu href={`${b}/reglages`} icone="parametres">Réglages du site</LienMenu>
        <div className="pied">
          <div className="nom">{u.role === "ADMIN" ? u.nom : site.responsable ?? site.nom}</div>
          <div className="role">{u.role === "ADMIN" ? "Administrateur" : `Code ${site.code}`}</div>
          <div className="actions">
            {u.role === "ADMIN" && <Link href="/admin">Administration</Link>}
            <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
