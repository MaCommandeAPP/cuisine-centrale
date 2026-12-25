import Link from "next/link";
import { cookies } from "next/headers";
import type { SiteGestion } from "@prisma/client";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import Icone from "@/components/Icone";
import Accueil from "@/components/Accueil";
import BarreAnalyse from "@/components/siege/BarreAnalyse";
import ChiffresCles from "@/components/siege/ChiffresCles";
import ChoixBlocs from "@/components/siege/ChoixBlocs";
import GraphiqueEvolution from "@/components/siege/GraphiqueEvolution";
import Menu from "@/components/siege/Menu";
import TableauSites from "@/components/siege/TableauSites";
import { espaceAdministration } from "@/lib/espaces";
import { alertes, libelleMois, listeMois, moisCourant, moisSuivant, moisValide, OBJECTIFS_EGALIM } from "@/lib/gestion";
import { estVendu } from "@/lib/modules-vendus";
import { analyserSites, tachesSiege } from "@/lib/siege";
import { blocsMasques, bornesPeriode, comparaisonValide, COOKIE_BLOCS, periodeValide, sitesDuFiltre, type BlocSiege } from "@/lib/siege-calcul";

export const dynamic = "force-dynamic";

// Accueil du siège : ce qui attend une décision, puis l'analyse de tous les sites sur une période au choix
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; periode?: string; comparer?: string; sites?: string }> }) {
  const u = await exigerRole("ADMIN");
  const sp = await searchParams, masques = blocsMasques((await cookies()).get(COOKIE_BLOCS)?.value), voir = (b: BlocSiege) => !masques.includes(b);
  const tous = await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, include: { directeur: { select: { nom: true } } } });
  // Par défaut le dernier mois fini : celui en cours n'a pas encore ses ventes ni ses charges
  const mois = sp.mois ? moisValide(sp.mois) : moisSuivant(moisCourant(), -1);
  const periode = periodeValide(sp.periode), comparer = comparaisonValide(sp.comparer), bornes = bornesPeriode(mois, periode);
  const sites = sitesDuFiltre(tous, sp.sites), filtre = sites.length < tous.length || tous.length === 1 ? sp.sites ?? "" : "";
  const cuisine = estVendu(u.vendus, "cuisine"), fiches = cuisine || estVendu(u.vendus, "referentiels");

  const recents = listeMois(moisSuivant(moisCourant(), -24), moisCourant()).reverse();
  const choixMois = (recents.includes(mois) ? recents : [mois, ...recents].sort().reverse()).map((m) => ({ valeur: m, libelle: `${libelleMois(m)}${m === moisCourant() ? " (en cours)" : ""}` }));
  const directeurs = [...new Map(tous.flatMap((s) => (s.directeur ? [[s.directeurId!, s.directeur.nom] as const] : []))).entries()];
  const types = [...new Set(tous.map((s) => s.type))].sort();
  const groupes = [
    ...(directeurs.length ? [{ titre: "Par directeur", options: [...directeurs.map(([id, nom]) => ({ valeur: `d:${id}`, libelle: nom })), ...(tous.some((s) => !s.directeurId) ? [{ valeur: "d:0", libelle: "Suivis par le siège" }] : [])] }] : []),
    ...(types.length > 1 ? [{ titre: "Par type", options: types.map((t) => ({ valeur: `t:${t}`, libelle: t })) }] : []),
    { titre: "Un seul site", options: tous.map((s) => ({ valeur: `s:${s.id}`, libelle: `${s.code} · ${s.nom}` })) },
  ];
  const analyseVisible = voir("chiffres") || voir("evolution") || voir("surveiller") || voir("sites");
  return (
    <>
      <div className="entete-page entete-siege">
        <div><h2>Bonjour {u.nom.split(" ")[0]}</h2><p className="sous">{tous.length} site{tous.length > 1 ? "s" : ""} en gestion</p></div>
        <div className="ligne no-print">
          <ChoixBlocs masques={masques} />
          <Menu titre="+ Créer" principal>
            <Link href="/admin/gestion#nouveau">Un code de gestion (site)</Link>
            <Link href="/admin/utilisateurs#nouveau">Un utilisateur</Link>
            {cuisine && <Link href="/admin/etablissements">Un client livré</Link>}
            {fiches && <Link href="/admin/recettes/ia">Une fiche recette avec l&apos;IA</Link>}
            <Link href="/admin/gestion/cessions">Une charge du siège à répartir</Link>
          </Menu>
        </div>
      </div>

      <Accueil espace={await espaceAdministration(u)}>
        {voir("taches") && <Taches sites={tous} vendus={u.vendus} />}
        {!tous.length ? <div className="carte"><strong>Aucun site en gestion.</strong> <Link href="/admin/gestion#nouveau">Créer un code de gestion</Link></div> : analyseVisible && (
          <>
            <h3>Analyse des sites</h3>
            <BarreAnalyse mois={mois} precedent={moisSuivant(mois, -1)} suivant={moisSuivant(mois)} choixMois={choixMois} periode={periode} comparer={comparer} filtre={filtre} groupes={groupes} />
            {mois >= moisCourant() && <p className="muted note-provisoire">Le mois en cours n&apos;est pas fini : ses chiffres et ses écarts sont provisoires.</p>}
            {voir("chiffres") && <ChiffresCles sites={sites} bornes={bornes} periode={periode} comparer={comparer} />}
            {(voir("evolution") || voir("surveiller")) && (
              <div className="colonnes-siege">
                {voir("evolution") && <section className="carte"><h3>Évolution sur 12 mois</h3><GraphiqueEvolution adresse={`/admin/evolution?${new URLSearchParams({ mois, sites: filtre })}`} /></section>}
                {voir("surveiller") && <section className="carte"><h3>Sites à surveiller</h3><Surveiller sites={sites} bornes={bornes} /></section>}
              </div>
            )}
            {voir("sites") && <><h3>Vos sites</h3><Sites sites={sites} bornes={bornes} exporter={`/admin/export?${new URLSearchParams({ mois, periode, sites: filtre })}`} /></>}
          </>
        )}
        {voir("referentiel") && <Referentiel cuisine={cuisine} fiches={fiches} />}
      </Accueil>
    </>
  );
}

type Site = SiteGestion & { directeur: { nom: string } | null };
type Bornes = { debut: string; fin: string };

async function Taches({ sites, vendus }: { sites: Site[]; vendus: string[] | null | undefined }) {
  const taches = await tachesSiege(sites, vendus);
  return (
    <section aria-label="À traiter">
      <h3>À traiter</h3>
      {taches.length ? <ul className="taches-siege">{taches.map((t) => <li key={t.cle} className={t.ton}><Link href={t.lien}><strong>{t.nombre.toLocaleString("fr-FR")}</strong><span>{t.titre}<small>{t.detail}</small></span></Link></li>)}</ul>
        : <div className="ok">Rien n&apos;attend votre décision.</div>}
    </section>
  );
}

async function Surveiller({ sites, bornes }: { sites: Site[]; bornes: Bornes }) {
  const l = (await analyserSites(sites, bornes.debut, bornes.fin)).map(({ s, a }) => ({ s, a, al: alertes(a, s) })).filter((x) => x.al.length)
    .sort((x, y) => y.al.length - x.al.length || x.a.resultat - y.a.resultat);
  if (!l.length) return <div className="ok">Aucune alerte sur la période.</div>;
  return (
    <ul className="surveiller">
      {l.slice(0, 5).map(({ s, al }) => <li key={s.id}><Link href={`/gestion/${s.id}?mois=${bornes.fin}`}><strong>{s.nom}</strong></Link><ul>{al.slice(0, 3).map((x) => <li key={x}>{x}</li>)}</ul>{al.length > 3 && <span className="muted">et {al.length - 3} autre{al.length > 4 ? "s" : ""}</span>}</li>)}
      {l.length > 5 && <li className="muted">{l.length - 5} autre{l.length > 6 ? "s" : ""} site{l.length > 6 ? "s" : ""} avec alerte dans le tableau.</li>}
    </ul>
  );
}

async function Sites({ sites, bornes, exporter }: { sites: Site[]; bornes: Bornes; exporter: string }) {
  const lignes = await analyserSites(sites, bornes.debut, bornes.fin);
  return <TableauSites exporter={exporter} lignes={lignes.map(({ s, a }) => {
    const b = `/gestion/${s.id}`, q = `?mois=${bornes.fin}`;
    return {
      id: s.id, code: s.code, nom: s.nom, type: s.type, responsable: s.responsable, directeur: s.directeur?.nom ?? null, alertes: alertes(a, s),
      valeurs: { repas: a.repas, ca: a.ventesHT, resultat: a.resultat, coutRepas: a.coutRepas, denreesRepas: a.denreeRepas, personnelRepas: a.personnelRepas, fraisRepas: a.fraisRepas, partPersonnel: a.ratioMasseSalariale, egalim: a.egalim.partDurable, etp: a.etp },
      depasse: [...(s.coutDenreeCible && a.denreeRepas && a.denreeRepas > s.coutDenreeCible ? ["denreesRepas"] : []), ...(a.egalim.partDurable !== null && a.egalim.partDurable < OBJECTIFS_EGALIM.durable ? ["egalim"] : [])],
      liens: [
        { titre: "Gestion du site", href: `${b}${q}` },
        ...(s.modules.includes("frais") || s.modules.includes("pilotage") ? [{ titre: "Compte du mois", href: `${b}/compte${q}` }] : []),
        ...(s.accesCuisineCentrale ? [{ titre: "Cuisine centrale", href: "/" }] : []),
        ...(s.modules.includes("haccp") ? [{ titre: "HACCP", href: `/haccp/${s.id}` }] : []),
        { titre: "Modules et réglages", href: `${b}/reglages` },
      ],
    };
  })} />;
}

async function Referentiel({ cuisine, fiches }: { cuisine: boolean; fiches: boolean }) {
  const [clients, recettes, comptes] = await Promise.all([db.etablissement.count({ where: { actif: true } }), db.recette.count({ where: { actif: true } }), db.utilisateur.count({ where: { actif: true, role: { in: ["ADMIN", "DIRECTEUR", "CUISINE"] } } })]);
  const cartes = [
    ...(cuisine ? [{ t: "Clients livrés", v: clients, l: "/admin/etablissements", i: "etablissements" }] : []), ...(fiches ? [{ t: "Fiches recettes", v: recettes, l: "/admin/recettes", i: "recettes" }] : []), { t: "Utilisateurs", v: comptes, l: "/admin/utilisateurs", i: "utilisateurs" },
  ];
  return <><h3>Clients, fiches et comptes</h3><div className="cartes-kpi">{cartes.map((c) => <Link key={c.t} href={c.l} className="carte kpi-lien"><Icone nom={c.i} /><div><div className="kpi-valeur">{c.v}</div><div className="muted">{c.t}</div></div></Link>)}</div></>;
}
