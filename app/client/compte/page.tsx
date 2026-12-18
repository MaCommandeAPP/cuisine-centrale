import { exigerRole, sitesAccessibles } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
import { renommerMoi } from "@/lib/actions-auth";
import FormCompte from "@/components/FormCompte";
import EnteteClient from "@/components/EnteteClient";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const u = await exigerRole("ADMIN", "CUISINE", "ETABLISSEMENT");
  const sp = await searchParams;
  const [sites, p] = await Promise.all([sitesAccessibles(u), lireParametres()]);
  return (
    <>
      <EnteteClient u={u} sites={sites} cuisine={p.nomCuisine} onglet="compte" />
      <main className="ec-contenu" style={{ maxWidth: 720 }}>
        {u.role === "ETABLISSEMENT" ? (
          <>
            <div className="ec-hero"><div><p className="ec-surtitre">Mon compte</p><h1>{u.nom}</h1><p>{u.email}</p></div></div>
            {sp.ok && <div className="ok">Nom enregistré.</div>}
            <form action={renommerMoi} className="carte ligne">
              <label className="champ" style={{ flex: 1 }}>Nom affiché<input name="nom" defaultValue={u.nom.includes("@") ? "" : u.nom} placeholder="Prénom Nom" style={{ width: "100%" }} required /></label>
              <button>Enregistrer</button>
            </form>
            <div className="carte">
              <h3 style={{ marginTop: 0 }}>Mes sites ({sites.length})</h3>
              {sites.map((s) => <div key={s.id} className="email-autorise" style={{ marginBottom: 6 }}><span>{s.nom} <span className="muted">· {s.type}</span></span><Link href={`/client/${s.id}`}>Ouvrir</Link></div>)}
              <p className="muted" style={{ marginBottom: 0 }}>Vous vous connectez par lien e-mail, sans mot de passe. Pour accéder à un autre site, demandez à la cuisine centrale d'y ajouter votre adresse.</p>
            </div>
          </>
        ) : <FormCompte u={u} {...sp} />}
      </main>
    </>
  );
}
