import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { gestionsDevis } from "@/lib/acces-devis";
import { ouvrirModuleDevis } from "@/lib/actions-devis";
import MenuAdmin from "@/components/MenuAdmin";
import MenuCuisine from "@/components/MenuCuisine";
import MenuDirection from "@/components/MenuDirection";

export const dynamic = "force-dynamic";

// App Devis depuis le profil : choix de la gestion qui fait le devis (ouverte directement s'il n'y en a qu'une)
export default async function Page() {
  const u = await exigerRole("ADMIN", "DIRECTEUR", "CUISINE");
  const { visible, ouvertes, fermees } = await gestionsDevis(u);
  if (!visible) redirect("/profil");
  const admin = u.role === "ADMIN";
  if (ouvertes.length === 1 && !(admin && fermees.length)) redirect(`/gestion/${ouvertes[0].id}/devis`);
  const attente = await db.devis.groupBy({ by: ["siteId"], where: { siteId: { in: ouvertes.map((s) => s.id) }, statut: "ENVOYE" }, _count: true });
  const nb = (id: number) => attente.find((a) => a.siteId === id)?._count ?? 0;
  return (
    <div className="app">
      {admin ? <MenuAdmin u={u} /> : u.role === "DIRECTEUR" ? <MenuDirection u={u} /> : <MenuCuisine u={u} profil />}
      <main>
        <h2>Devis</h2>
        {ouvertes.length > 0 ? <>
          <p className="sous">Choisissez la gestion qui fait le devis : ses clients, ses tarifs et ses coordonnées y seront repris.</p>
          <div className="grille-sites">
            {ouvertes.map((s) => (
              <Link key={s.id} href={`/gestion/${s.id}/devis`} className="carte carte-site">
                <span className="code-gestion grand">{s.code}</span><strong>{s.nom}</strong>
                <span className="muted">{nb(s.id) ? `${nb(s.id)} devis en attente de réponse` : "Aucun devis en attente"}</span>
                <span className="lien-ouvrir">Ouvrir les devis →</span>
              </Link>
            ))}
          </div>
        </> : !admin && <div className="alerte">{fermees.length
          ? "Votre compte peut faire des devis, mais le module Devis n'est ouvert sur aucun de vos codes de gestion. Demandez à l'administrateur de l'ouvrir."
          : "Votre compte peut faire des devis, mais aucun code de gestion ne lui est attribué. Demandez à l'administrateur de lui en attribuer un dans Réglages › Utilisateurs."}</div>}
        {admin && fermees.length > 0 && (
          <section className="carte">
            <h3 style={{ marginTop: 0 }}>{ouvertes.length ? "Ouvrir les devis sur un autre code" : "Ouvrir les devis sur un code de gestion"}</h3>
            <form action={ouvrirModuleDevis} className="ligne" style={{ margin: 0 }}>
              <label className="champ">Code de gestion<select name="siteId">{fermees.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}</select></label>
              <button>Ouvrir le module Devis</button>
            </form>
          </section>
        )}
        {admin && !ouvertes.length && !fermees.length && <p className="carte muted">Aucun code de gestion pour l&apos;instant. <Link href="/admin/gestion">Créer un code de gestion</Link></p>}
      </main>
    </div>
  );
}
