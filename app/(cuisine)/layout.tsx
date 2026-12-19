import Link from "next/link";
import LienMenu from "@/components/LienMenu";
import GroupeMenu from "@/components/GroupeMenu";
import { exigerRole } from "@/lib/auth";
import { deconnexion } from "@/lib/actions-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const LIBELLE_ROLE = { ADMIN: "Administrateur", CUISINE: "Équipe cuisine", ETABLISSEMENT: "Établissement", CHAUFFEUR: "Chauffeur", GESTION: "Code de gestion" };

// Module « Cuisine centrale » : commandes, production, menus et livraisons.
// Ouvert à l'administrateur, à l'équipe cuisine et aux codes de gestion qui ont ce module.
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await exigerRole("ADMIN", "CUISINE");
  const site = u.role === "GESTION" ? await db.siteGestion.findUnique({ where: { utilisateurId: u.id } }) : null;
  return (
    <div className="app">
      <nav className="menu">
        <div className="marque"><div className="logo">CC</div><div><strong>Cuisine centrale</strong><span>{site ? `Code ${site.code}` : "Commandes, production, livraisons"}</span></div></div>
        {u.role === "ADMIN" && <Link href="/admin" className="retour-admin">← Administration</Link>}
        {site && site.modules.length > 0 && <Link href={`/gestion/${site.id}`} className="retour-admin">← Espace gestion du site</Link>}
        <LienMenu href="/" icone="accueil" exact>Tableau de bord</LienMenu>
        <GroupeMenu id="production" titre="Production" ouvertParDefaut chemins={["/commandes", "/production", "/admin/menus"]}>
          <LienMenu href="/commandes" icone="commandes">Commandes reçues</LienMenu>
          <LienMenu href="/admin/menus" icone="menus">Menus</LienMenu>
          <LienMenu href="/production" icone="production">Plan de production</LienMenu>
          <LienMenu href="/production/historique" icone="historique">Plans enregistrés</LienMenu>
        </GroupeMenu>
        <GroupeMenu id="livraisons" titre="Livraisons" ouvertParDefaut chemins={["/livraisons", "/admin/tournees", "/admin/chauffeurs", "/admin/vehicules"]}>
          <LienMenu href="/livraisons" icone="livraison" exact>Plan de livraison</LienMenu>
          <LienMenu href="/livraisons/assistant" icone="analyse">Assistant de tournées</LienMenu>
          <LienMenu href="/admin/tournees" icone="tournees">Tournées</LienMenu>
          <LienMenu href="/admin/chauffeurs" icone="chauffeurs">Chauffeurs</LienMenu>
          <LienMenu href="/admin/vehicules" icone="livraison">Véhicules</LienMenu>
          <LienMenu href="/chauffeur" icone="telephone" nouvelOnglet>Espace chauffeur</LienMenu>
        </GroupeMenu>
        <div className="pied">
          <div className="nom">{site ? site.nom : u.nom}</div>
          <div className="role">{LIBELLE_ROLE[u.role]}{site ? "" : ` · ${u.email}`}</div>
          <div className="actions">
            {u.role !== "GESTION" && <Link href="/compte">Mon compte</Link>}
            <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
