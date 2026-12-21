import Link from "next/link";
import LogoSociete from "@/components/LogoSociete";
import LienMenu from "@/components/LienMenu";
import OublierGestion from "@/components/OublierGestion";
import GroupeMenu from "@/components/GroupeMenu";
import { deconnexion } from "@/lib/actions-auth";
import type { UtilisateurConnecte } from "@/lib/auth";
import { aDroitCuisine, libelleFonction } from "@/lib/droits";
import { estVendu } from "@/lib/modules-vendus";
import { db } from "@/lib/db";

// Menu de l'espace Direction : le directeur pilote les codes de gestion de son secteur
export default async function MenuDirection({ u }: { u: UtilisateurConnecte }) {
  const [moi, sites, aViser] = await Promise.all([
    db.utilisateur.findUnique({ where: { id: u.id } }),
    db.siteGestion.findMany({ where: { OR: [{ directeurId: u.id }, { equipe: { some: { id: u.id } } }] }, orderBy: [{ actif: "desc" }, { code: "asc" }], select: { id: true, code: true, nom: true, actif: true } }),
    db.envoiDecade.count({ where: { statut: "ENVOYE", site: { directeurId: u.id } } }),
  ]);
  return (
    <nav className="menu menu-direction" data-contexte={`${u.nom} · Direction`}>
      <OublierGestion />
      <div className="marque"><LogoSociete repli="D" className="logo logo-direction" /><div><strong>Direction</strong><span>{moi?.secteur ?? "Mon secteur"}</span></div></div>
      <LienMenu href="/direction" icone="analyse" exact>Tableau de bord du secteur</LienMenu>
      <LienMenu href="/gestion/donnees" icone="budget">Données de mes gestions</LienMenu>
      <GroupeMenu id="d-codes" titre="Codes de gestion" ouvertParDefaut chemins={["/direction/codes", "/direction/envois"]}>
        <LienMenu href="/direction/codes" icone="cle">Codes et modules</LienMenu>
        <LienMenu href="/direction/envois" icone="fournisseurs">Factures des sites{aViser ? ` (${aViser})` : ""}</LienMenu>
      </GroupeMenu>
      {aDroitCuisine(u.droits) && <LienMenu href="/" icone="production" exact>Cuisine centrale</LienMenu>}
      {u.droits.includes("menus") && estVendu(u.vendus, "menus") && <LienMenu href="/admin/menus" icone="menus">Menus par convive</LienMenu>}
      <GroupeMenu id="d-sites" titre={`Mes sites (${sites.length})`} ouvertParDefaut chemins={sites.map((s) => `/gestion/${s.id}`)}>
        {sites.map((s) => <LienMenu key={s.id} href={`/gestion/${s.id}`} icone="etablissements"><span className="code-gestion">{s.code}</span> {s.nom}{s.actif ? "" : " (suspendu)"}</LienMenu>)}
        {!sites.length && <span className="muted" style={{ padding: "4px 10px", display: "block" }}>Aucun site pour l&apos;instant</span>}
      </GroupeMenu>
      <div className="pied">
        <div className="nom">{u.nom}</div>
        <div className="role">{libelleFonction(u.fonction) ?? "Directeur"} · {u.email}</div>
        <div className="actions">
          <Link href="/direction/compte">Mon compte</Link>
          <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
        </div>
      </div>
    </nav>
  );
}
