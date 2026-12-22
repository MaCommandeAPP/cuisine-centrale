import Link from "next/link";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import Icone from "@/components/Icone";
import BadgesModules from "@/components/BadgesModules";
import Accueil from "@/components/Accueil";
import VueConsolidee from "@/components/gestion/VueConsolidee";
import { espaceAdministration } from "@/lib/espaces";
import { moisValide } from "@/lib/gestion";

export const dynamic = "force-dynamic";

// Accueil de l'administrateur : ses apps, l'analyse consolidée de tous les sites, référentiel commun et accès en un clic aux modules de chaque site
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string; code?: string }> }) {
  const u = await exigerRole("ADMIN");
  const sp = await searchParams;
  const [etabs, sites, recettes, incompletes, produitsSansPrix, brouillonsIA] = await Promise.all([
    db.etablissement.count({ where: { actif: true } }),
    db.siteGestion.findMany({ orderBy: [{ actif: "desc" }, { code: "asc" }], include: { utilisateur: { select: { derniereConnexion: true } } } }),
    db.recette.count({ where: { actif: true } }),
    db.recette.count({ where: { actif: true, ingredients: { none: {} } } }),
    db.produit.count({ where: { actif: true, prixCond: 0 } }),
    db.brouillonRecetteIA.count(),
  ]);
  const actifs = sites.filter((s) => s.actif);
  const cartes = [
    { t: "Établissements clients", v: etabs, l: "/admin/etablissements", i: "etablissements" },
    { t: "Codes de gestion actifs", v: actifs.length, l: "/admin/gestion", i: "cle" },
    { t: "Fiches recettes", v: recettes, l: "/admin/recettes", i: "recettes" },
  ];
  return (
    <>
      <h2>Bonjour {u.nom.split(" ")[0]}</h2>
      <p className="sous">Vos apps, l&apos;analyse consolidée de tous les sites et l&apos;accès à chacun.</p>

      <Accueil espace={await espaceAdministration(u)}>
      <VueConsolidee sites={actifs} mois={moisValide(sp.mois)} cumul={sp.cumul === "1"} base="/admin" lienCodes="/admin/gestion" code={Number(sp.code) || undefined} />

      {(incompletes > 0 || produitsSansPrix > 0 || brouillonsIA > 0) && (
        <div className="alerte"><div><strong>À compléter</strong><ul>
          {incompletes > 0 && <li><Link href="/admin/recettes">{incompletes} fiche(s) recette sans ingrédient</Link> : vous pouvez les remplir avec l&apos;IA.</li>}
          {produitsSansPrix > 0 && <li><Link href="/admin/produits">{produitsSansPrix} produit(s) du catalogue sans prix</Link> : le coût des fiches sera incomplet.</li>}
          {brouillonsIA > 0 && <li><Link href="/admin/recettes/ia">{brouillonsIA} fiche(s) rédigée(s) par l&apos;IA en attente de relecture</Link></li>}
        </ul></div></div>
      )}

      <h3>Ouvrir un site</h3>
      <div className="grille-sites">
        {actifs.map((s) => (
          <div key={s.id} className="carte carte-site">
            <div>
              <strong>{s.nom}</strong> <code className="petit">{s.code}</code>
              <div className="muted">{s.type}{s.responsable ? ` · ${s.responsable}` : ""}</div>
              <BadgesModules site={s} />
            </div>
            <div className="ligne">
              {s.modules.length > 0 && <Link className="bouton" href={`/gestion/${s.id}`}>Ouvrir la gestion</Link>}
              {s.accesCuisineCentrale && <Link className="bouton second" href="/">Cuisine centrale</Link>}
              {s.modules.includes("haccp") && <Link className="bouton second" href={`/haccp/${s.id}`}>HACCP</Link>}
              <Link className="bouton second" href={`/gestion/${s.id}/reglages`}>Modules</Link>
            </div>
          </div>
        ))}
        {actifs.length === 0 && <div className="carte"><span className="muted">Aucun code de gestion. </span><Link href="/admin/gestion">Créer un code de gestion</Link></div>}
      </div>

      <h3>Clients et fiches</h3>
      <div className="cartes-kpi">
        {cartes.map((c) => (
          <Link key={c.t} href={c.l} className="carte kpi-lien"><Icone nom={c.i} /><div><div className="kpi-valeur">{c.v}</div><div className="muted">{c.t}</div></div></Link>
        ))}
      </div>

      <h3>Raccourcis</h3>
      <div className="ligne">
        <Link className="bouton second" href="/admin/recettes/ia">✨ Créer une fiche recette avec l&apos;IA</Link>
        <Link className="bouton second" href="/admin/etablissements">Établissements</Link>
        <Link className="bouton second" href="/admin/gestion">Nouveau code de gestion</Link>
        <Link className="bouton second" href="/gestion/donnees">Données des gestions</Link>
      </div>
      </Accueil>
    </>
  );
}
