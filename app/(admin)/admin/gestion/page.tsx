import { modulesVendus } from "@/lib/modules-vendus";
import Link from "next/link";
import FiltreTableau from "@/components/FiltreTableau";
import Depliable from "@/components/siege/Depliable";
import BadgesModules from "@/components/BadgesModules";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { basculerSiteGestion } from "@/lib/actions-gestion";
import { TYPES_SITE, SERVICES_GESTION, referentielsGestion } from "@/lib/gestion";
import { formatDateHeure } from "@/lib/dates";
import { FormNouveauCode, FormReinitialiser } from "@/components/FormCodeGestion";

export const dynamic = "force-dynamic";
const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export default async function Page() {
  await exigerRole("ADMIN");
  const { convives } = await referentielsGestion();
  const vendus = await modulesVendus();
  const directeurs = await db.utilisateur.findMany({ where: { role: "DIRECTEUR", actif: true }, select: { id: true, nom: true, secteur: true }, orderBy: { nom: "asc" } });
  const sites = await db.siteGestion.findMany({ include: { utilisateur: true, directeur: true, _count: { select: { salaries: true } } }, orderBy: [{ actif: "desc" }, { code: "asc" }] });
  return (
    <>
      <h2>Codes de gestion</h2>
      <p className="sous">Chaque site se connecte à sa gestion avec son code et son mot de passe. Le mot de passe n&apos;est affiché qu&apos;une fois : en cas d&apos;oubli, donnez-en un nouveau.</p>
      <Depliable id="nouveau" titre="+ Nouveau site en gestion" ouvert={!sites.length}><FormNouveauCode types={TYPES_SITE} convives={convives} services={SERVICES_GESTION} directeurs={directeurs} autorises={vendus ?? undefined} /></Depliable>
      <FiltreTableau cible="liste-codes" placeholder="Rechercher un site, un code, un directeur…" filtres={[{ valeur: "actif", libelle: "Actifs" }, { valeur: "suspendu", libelle: "Suspendus" }, { valeur: "cuisine", libelle: "Cuisines centrales" }, { valeur: "jamais", libelle: "Jamais connectés" }]} />
      <div className="liste-codes" id="liste-codes">
        {sites.map((s) => (
          <article key={s.id} className={`carte carte-code${s.actif ? "" : " inactif"}`} data-texte={norm(`${s.code} ${s.nom} ${s.type} ${s.responsable ?? ""} ${s.directeur?.nom ?? ""}`)}
            data-filtre={[s.actif ? "actif" : "suspendu", s.accesCuisineCentrale ? "cuisine" : "", s.utilisateur.derniereConnexion ? "" : "jamais"].filter(Boolean).join(" ")}>
            <div className="carte-code-tete">
              <div><strong>{s.nom}</strong> <code>{s.code}</code> {!s.actif && <span className="badge gris">Suspendu</span>}
                <div className="muted">{[s.type, s.responsable, s.directeur ? `directeur : ${s.directeur.nom}` : "suivi par le siège", `connexion : ${s.utilisateur.derniereConnexion ? formatDateHeure(s.utilisateur.derniereConnexion) : "jamais"}`].filter(Boolean).join(" · ")}</div></div>
              <div className="ligne">
                <Link className="bouton" href={`/gestion/${s.id}`}>Ouvrir</Link>
                <Link className="bouton second" href={`/gestion/${s.id}/reglages`}>Modules et réglages</Link>
              </div>
            </div>
            <details className="carte-code-plus"><summary>Modules, convives et accès</summary>
              <BadgesModules site={s} />
              <p className="muted">Convives : {s.convives.join(", ") || "aucun"}. Services : {s.services.join(", ") || "aucun"}. {s._count.salaries} salarié(s).</p>
              <div className="ligne"><FormReinitialiser id={s.id} /><form action={basculerSiteGestion}><input type="hidden" name="id" value={s.id} /><button className="second petit-bouton">{s.actif ? "Suspendre l'accès" : "Réactiver l'accès"}</button></form></div>
            </details>
          </article>
        ))}
        {!sites.length && <p className="muted">Aucun site en gestion pour l&apos;instant.</p>}
      </div>
    </>
  );
}
