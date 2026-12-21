import { modulesVendus, estVendu } from "@/lib/modules-vendus";
import Link from "next/link";
import BadgesModules from "@/components/BadgesModules";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { basculerSiteGestion } from "@/lib/actions-gestion";
import { TYPES_SITE, SERVICES_GESTION, referentielsGestion } from "@/lib/gestion";
import { formatDateHeure } from "@/lib/dates";
import { FormNouveauCode, FormReinitialiser } from "@/components/FormCodeGestion";
import { MODULE_CUISINE, MODULES_GESTION } from "@/lib/modules";

export const dynamic = "force-dynamic";

// Le directeur crée et règle les codes de gestion de son secteur, dans la limite des modules que l'administrateur lui a ouverts
export default async function Page() {
  const u = await exigerRole("DIRECTEUR");
  const [{ convives }, moi, sites] = await Promise.all([
    referentielsGestion(),
    db.utilisateur.findUnique({ where: { id: u.id } }),
    db.siteGestion.findMany({ where: { directeurId: u.id }, include: { utilisateur: true }, orderBy: [{ actif: "desc" }, { code: "asc" }] }),
  ]);
  const vendus = await modulesVendus();
  const autorises = (moi?.modulesAutorises ?? []).filter((m) => estVendu(vendus, m));
  const libelles = [MODULE_CUISINE, ...MODULES_GESTION].filter((m) => autorises.includes(m.cle)).map((m) => m.libelle);
  return (
    <>
      <h2>Codes de gestion du secteur</h2>
      <p className="sous">Créez un code pour chaque site que vous ouvrez. Le responsable du site se connecte avec ce code et son mot de passe sur la page « Espace gestion ». Modules que vous pouvez ouvrir : {libelles.length ? libelles.join(", ") : "aucun (demandez à l'administrateur)"}.</p>
      {autorises.length > 0 && <FormNouveauCode types={TYPES_SITE} convives={convives} services={SERVICES_GESTION} autorises={autorises} />}
      <div className="tableau"><table>
        <thead><tr><th>Code</th><th>Site</th><th>Type</th><th>Modules ouverts</th><th>Dernière connexion</th><th>Statut</th><th></th></tr></thead>
        <tbody>
          {sites.map((s) => (
            <tr key={s.id} className={s.actif ? "" : "inactif"}>
              <td><code>{s.code}</code></td><td><strong>{s.nom}</strong></td><td>{s.type}</td>
              <td><BadgesModules site={s} /><div className="petit"><Link href={`/gestion/${s.id}/reglages`}>Modifier les modules</Link></div></td>
              <td className="muted">{s.utilisateur.derniereConnexion ? formatDateHeure(s.utilisateur.derniereConnexion) : "jamais"}</td>
              <td>{s.actif ? <span className="badge vert">Actif</span> : <span className="badge gris">Suspendu</span>}</td>
              <td><div className="ligne" style={{ margin: 0, flexWrap: "nowrap" }}>
                <Link href={`/gestion/${s.id}`}>Ouvrir</Link>
                <FormReinitialiser id={s.id} />
                <form action={basculerSiteGestion}><input type="hidden" name="id" value={s.id} /><button className="lien-bouton">{s.actif ? "Suspendre" : "Réactiver"}</button></form>
              </div></td>
            </tr>
          ))}
          {!sites.length && <tr><td colSpan={7} className="muted">Aucun code de gestion dans votre secteur pour l&apos;instant.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
