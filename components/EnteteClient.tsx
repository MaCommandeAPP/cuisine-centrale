import Link from "next/link";
import LogoSociete from "@/components/LogoSociete";
import { deconnexion } from "@/lib/actions-auth";
import type { UtilisateurConnecte } from "@/lib/auth";

type Site = { id: number; nom: string; type: string };

// En-tête du site client : marque, choix du site (multi-sites), navigation, compte
export default function EnteteClient({ u, sites, actif, cuisine, onglet }: { u: UtilisateurConnecte; sites: Site[]; actif?: Site; cuisine: string; onglet?: "commandes" | "menus" | "compte" }) {
  const initiales = (u.nom.includes("@") ? u.nom.split("@")[0] : u.nom).split(/[\s._-]+/).map((x) => x[0]).join("").slice(0, 2).toUpperCase();
  return (
    <header className="ec-entete no-print">
      <div className="ec-barre">
        <Link href="/client" className="ec-marque"><LogoSociete repli="logiciel" /><div><strong>{cuisine}</strong><span>Espace commandes</span></div></Link>
        {actif && (
          sites.length > 1 ? (
            <details className="ec-sites">
              <summary><span className="ec-site-type">{actif.type}</span><strong>{actif.nom}</strong><span className="chevron">▾</span></summary>
              <div className="ec-sites-liste">
                <div className="muted" style={{ padding: "6px 12px" }}>Changer de site ({sites.length})</div>
                {sites.map((s) => <Link key={s.id} href={`/client/${s.id}`} className={s.id === actif.id ? "actif" : ""}><strong>{s.nom}</strong><span>{s.type}</span></Link>)}
              </div>
            </details>
          ) : <div className="ec-site-unique"><span className="ec-site-type">{actif.type}</span><strong>{actif.nom}</strong></div>
        )}
        <div className="ec-droite">
          {u.role !== "ETABLISSEMENT" && <Link href="/" className="ec-lien-discret">Espace cuisine</Link>}
          <details className="ec-compte">
            <summary><span className="ec-avatar">{initiales}</span></summary>
            <div className="ec-compte-menu">
              <div style={{ padding: "8px 12px" }}><strong>{u.nom}</strong><br /><span className="muted">{u.email}</span></div>
              <Link href="/client/compte">Mon compte</Link>
              <form action={deconnexion}><button className="lien-bouton">Se déconnecter</button></form>
            </div>
          </details>
        </div>
      </div>
      {actif && (
        <nav className="ec-nav">
          <Link href={`/client/${actif.id}`} className={onglet === "commandes" ? "actif" : ""}>Commandes</Link>
          <Link href={`/client/${actif.id}/menus`} className={onglet === "menus" ? "actif" : ""}>Menus à imprimer</Link>
        </nav>
      )}
    </header>
  );
}
