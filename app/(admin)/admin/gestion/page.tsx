import { modulesVendus } from "@/lib/modules-vendus";
import Link from "next/link";
import BadgesModules from "@/components/BadgesModules";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { basculerSiteGestion } from "@/lib/actions-gestion";
import { TYPES_SITE, SERVICES_GESTION, referentielsGestion } from "@/lib/gestion";
import { formatDateHeure } from "@/lib/dates";
import { FormNouveauCode, FormReinitialiser } from "@/components/FormCodeGestion";

export const dynamic = "force-dynamic";

export default async function Page() {
  await exigerRole("ADMIN");
  const { convives } = await referentielsGestion();
  const vendus = await modulesVendus();
  const directeurs = await db.utilisateur.findMany({ where: { role: "DIRECTEUR", actif: true }, select: { id: true, nom: true, secteur: true }, orderBy: { nom: "asc" } });
  const sites = await db.siteGestion.findMany({ include: { utilisateur: true, directeur: true, _count: { select: { salaries: true } } }, orderBy: [{ actif: "desc" }, { code: "asc" }] });
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Codes de gestion</h2>
          <p className="sous">Chaque site en autogestion se connecte à l'espace gestion avec son code et son mot de passe. Vous seul les créez. Pour des raisons de sécurité, un mot de passe n'est affiché qu'une fois : en cas d'oubli, générez-en un nouveau.</p>
        </div>
        <div className="ligne"><Link className="bouton second" href="/admin/gestion/parametres">Taux de charges et TVA</Link><Link className="bouton" href="/gestion" target="_blank">Analyse consolidée</Link></div>
      </div>
      <FormNouveauCode types={TYPES_SITE} convives={convives} services={SERVICES_GESTION} directeurs={directeurs} autorises={vendus ?? undefined} />
      <div className="tableau"><table>
        <thead><tr><th>Code</th><th>Site</th><th>Directeur</th><th>Type</th><th>Modules ouverts</th><th>Convives et services</th><th>Salariés</th><th>Dernière connexion</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          {sites.map((s) => (
            <tr key={s.id} className={s.actif ? "" : "inactif"}>
              <td><code>{s.code}</code></td>
              <td><strong>{s.nom}</strong></td><td>{s.directeur ? s.directeur.nom : <span className="muted">siège</span>}</td><td>{s.type}</td><td><BadgesModules site={s} /><div className="petit"><Link href={`/gestion/${s.id}/reglages`}>Modifier les modules</Link></div></td><td className="petit">{s.convives.join(", ")}<div className="muted">{s.services.join(", ")}</div></td><td>{s._count.salaries}</td>
              <td className="muted">{s.utilisateur.derniereConnexion ? formatDateHeure(s.utilisateur.derniereConnexion) : "jamais"}</td>
              <td>{s.actif ? <span className="badge vert">Actif</span> : <span className="badge gris">Suspendu</span>}</td>
              <td>
                <div className="ligne" style={{ margin: 0, flexWrap: "nowrap" }}>
                  <Link href={`/gestion/${s.id}`}>Ouvrir</Link>
                  <FormReinitialiser id={s.id} />
                  <form action={basculerSiteGestion}><input type="hidden" name="id" value={s.id} /><button className="lien-bouton">{s.actif ? "Suspendre" : "Réactiver"}</button></form>
                </div>
              </td>
            </tr>
          ))}
          {!sites.length && <tr><td colSpan={10} className="muted">Aucun site en gestion pour l'instant.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
