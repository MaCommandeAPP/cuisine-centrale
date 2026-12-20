import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { analyseSite, debutMois, moisSuivant, moisValide, libelleMois, euros, pct } from "@/lib/gestion";
import { LIBELLE_STATUT_FACTURE, LIBELLE_TYPE_FACTURE, COULEUR_STATUT_FACTURE, totauxFacture } from "@/lib/factures";
import { formatDate } from "@/lib/dates";
import MenuCuisine from "@/components/MenuCuisine";
import MenuAdmin from "@/components/MenuAdmin";
import MenuDirection from "@/components/MenuDirection";
import OublierGestion from "@/components/OublierGestion";
import SelecteurMois from "@/components/gestion/SelecteurMois";

export const dynamic = "force-dynamic";

const ONGLETS = [
  { cle: "effectifs", titre: "Effectifs" }, { cle: "achats", titre: "Achats" }, { cle: "frais", titre: "Frais généraux" },
  { cle: "ventes", titre: "Ventes" }, { cle: "factures", titre: "Factures" }, { cle: "personnel", titre: "Personnel" }, { cle: "stocks", titre: "Stocks" },
] as const;
const n0 = (n: number) => n.toLocaleString("fr-FR");
type Somme = Map<string, Map<number, number>>; // ligne -> site -> valeur

// Données des codes de gestion attribués : chaque module, cumulé sur tous les codes ou code par code
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string; code?: string; onglet?: string }> }) {
  const u = await exigerRole("ADMIN", "DIRECTEUR", "CUISINE");
  const sp = await searchParams;
  const tous = u.role === "ADMIN" ? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }) : await sitesAttribues(u);
  if (!tous.length) redirect("/profil");
  const mois = moisValide(sp.mois);
  const cumul = sp.cumul === "1";
  const debut = cumul ? `${mois.slice(0, 4)}-01` : mois;
  const choisi = tous.find((s) => s.id === Number(sp.code));
  const sites = choisi ? [choisi] : tous;
  const ids = sites.map((s) => s.id);
  const onglet = ONGLETS.find((o) => o.cle === sp.onglet)?.cle ?? "effectifs";
  const q = (x: Record<string, string | number | undefined>) => "?" + Object.entries({ onglet, mois, cumul: cumul ? 1 : undefined, code: choisi?.id, ...x }).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`).join("&");
  const periode = { gte: debutMois(debut), lt: debutMois(moisSuivant(mois)) };
  const libPeriode = cumul ? `janvier à ${libelleMois(mois).toLowerCase()}` : libelleMois(mois);
  const parSite = sites.length > 1;

  // Tableau croisé : lignes × codes de gestion, avec total
  const ajouter = (m: Somme, ligne: string, site: number, v: number) => { const l = m.get(ligne) ?? new Map(); l.set(site, (l.get(site) ?? 0) + v); m.set(ligne, l); };
  const Croise = ({ m, titre, format }: { m: Somme; titre: string; format: (n: number) => string }) => {
    const lignes = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const tot = (s?: number) => lignes.reduce((t, [, l]) => t + (s === undefined ? [...l.values()].reduce((a, b) => a + b, 0) : l.get(s) ?? 0), 0);
    return (
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>{titre}</th>{parSite && sites.map((s) => <th key={s.id} className="n">{s.code}</th>)}<th className="n">{parSite ? "Cumul" : "Total"}</th></tr></thead>
        <tbody>
          {lignes.map(([nom, l]) => <tr key={nom}><td>{nom}</td>{parSite && sites.map((s) => <td key={s.id} className="n">{l.get(s.id) ? format(l.get(s.id)!) : "—"}</td>)}<td className="n"><strong>{format([...l.values()].reduce((a, b) => a + b, 0))}</strong></td></tr>)}
          {!lignes.length && <tr><td colSpan={sites.length + 2} className="muted">Aucune saisie sur la période.</td></tr>}
        </tbody>
        {lignes.length > 0 && <tfoot><tr><th>Total</th>{parSite && sites.map((s) => <th key={s.id} className="n">{format(tot(s.id))}</th>)}<th className="n">{format(tot())}</th></tr></tfoot>}
      </table></div>
    );
  };

  let contenu: React.ReactNode = null;
  if (onglet === "effectifs") {
    const f = await db.frequentation.findMany({ where: { siteId: { in: ids }, date: periode } });
    const cat: Somme = new Map(), serv: Somme = new Map();
    for (const x of f) { ajouter(cat, x.categorie, x.siteId, x.nbRepas); ajouter(serv, x.service, x.siteId, x.nbRepas); }
    contenu = <><h3>Repas par type de convive</h3><Croise m={cat} titre="Convives" format={n0} /><h3>Repas par service</h3><Croise m={serv} titre="Service" format={n0} /></>;
  } else if (onglet === "achats" || onglet === "frais") {
    const d = await db.depense.findMany({ where: { siteId: { in: ids }, date: periode, nature: onglet === "achats" ? "DENREES" : "FRAIS" }, orderBy: [{ date: "desc" }, { id: "desc" }] });
    const cat: Somme = new Map(), four: Somme = new Map(), eg: Somme = new Map();
    const LIB_EG: Record<string, string> = { BIO: "Bio", SIQO: "Label / signe de qualité", DURABLE: "Autre durable", NON: "Non EGalim" };
    for (const x of d) { ajouter(cat, x.categorie, x.siteId, x.montantHT); ajouter(four, x.fournisseur ?? "Sans fournisseur", x.siteId, x.montantHT); if (onglet === "achats") ajouter(eg, LIB_EG[x.egalim ?? "NON"] ?? "Non EGalim", x.siteId, x.montantHT); }
    contenu = <>
      <h3>{onglet === "achats" ? "Achats de denrées par famille (HT)" : "Frais généraux par poste (HT)"}</h3><Croise m={cat} titre={onglet === "achats" ? "Famille" : "Poste"} format={(n) => euros(n)} />
      {onglet === "achats" && <><h3>EGalim</h3><Croise m={eg} titre="Catégorie EGalim" format={(n) => euros(n)} /></>}
      <h3>Par fournisseur</h3><Croise m={four} titre="Fournisseur" format={(n) => euros(n)} />
      <h3>Détail des factures ({d.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Fournisseur</th><th>{onglet === "achats" ? "Famille" : "Poste"}</th><th>N° facture</th><th className="n">HT</th></tr></thead>
        <tbody>{d.slice(0, 300).map((x) => <tr key={x.id}><td>{formatDate(x.date)}</td><td><code>{tous.find((s) => s.id === x.siteId)?.code}</code></td><td>{x.fournisseur ?? "—"}</td><td>{x.categorie}</td><td>{x.numeroFacture ?? "—"}</td><td className="n">{euros(x.montantHT, 2)}</td></tr>)}</tbody></table></div>
    </>;
  } else if (onglet === "ventes") {
    const v = await db.vente.findMany({ where: { siteId: { in: ids }, date: periode } });
    const cat: Somme = new Map(), rep: Somme = new Map();
    for (const x of v) { ajouter(cat, x.categorie, x.siteId, x.montantHT); if (x.nbRepas) ajouter(rep, x.categorie, x.siteId, x.nbRepas); }
    contenu = <><h3>Chiffre d&apos;affaires par catégorie (HT)</h3><Croise m={cat} titre="Catégorie" format={(n) => euros(n)} /><h3>Repas vendus</h3><Croise m={rep} titre="Catégorie" format={n0} /></>;
  } else if (onglet === "factures") {
    const fa = await db.facture.findMany({ where: { siteId: { in: ids }, date: periode }, include: { lignes: true }, orderBy: [{ date: "desc" }, { id: "desc" }] });
    const parStatut: Somme = new Map();
    for (const x of fa) ajouter(parStatut, LIBELLE_STATUT_FACTURE[x.statut] ?? x.statut, x.siteId, totauxFacture(x.lignes).ht);
    contenu = <>
      <h3>Montant HT par statut</h3><Croise m={parStatut} titre="Statut" format={(n) => euros(n)} />
      <h3>Factures ({fa.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>N°</th><th>Type</th><th>Client</th><th>Statut</th><th className="n">HT</th><th className="n">TTC</th></tr></thead>
        <tbody>{fa.map((x) => { const t = totauxFacture(x.lignes); return <tr key={x.id}><td>{formatDate(x.date)}</td><td><code>{tous.find((s) => s.id === x.siteId)?.code}</code></td><td>{x.numero ?? "brouillon"}</td><td>{LIBELLE_TYPE_FACTURE[x.type] ?? x.type}</td><td>{x.clientNom}</td><td><span className={`badge ${COULEUR_STATUT_FACTURE[x.statut] ?? "gris"}`}>{LIBELLE_STATUT_FACTURE[x.statut] ?? x.statut}</span></td><td className="n">{euros(t.ht, 2)}</td><td className="n">{euros(t.ttc, 2)}</td></tr>; })}
          {!fa.length && <tr><td colSpan={8} className="muted">Aucune facture sur la période.</td></tr>}</tbody></table></div>
    </>;
  } else if (onglet === "personnel") {
    const [salaries, analyses] = await Promise.all([
      db.salarie.findMany({ where: { siteId: { in: ids }, OR: [{ sortieLe: null }, { sortieLe: { gte: debutMois(debut) } }] }, orderBy: [{ siteId: "asc" }, { nom: "asc" }] }),
      Promise.all(sites.map(async (s) => ({ s, a: await analyseSite(s.id, debut, mois) }))),
    ]);
    const masse: Somme = new Map();
    for (const { s, a } of analyses) { ajouter(masse, "Salaires bruts", s.id, a.masseBrute); ajouter(masse, "Charges patronales", s.id, a.chargesPatronales); ajouter(masse, "Masse salariale chargée", s.id, a.personnel); ajouter(masse, "ETP moyens", s.id, a.etp); }
    contenu = <>
      <h3>Masse salariale</h3><Croise m={masse} titre="Poste" format={(n) => (n < 100 ? n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : euros(n))} />
      <h3>Salariés ({salaries.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Code</th><th>Nom</th><th>Poste</th><th>Contrat</th><th className="n">ETP</th><th className="n">Brut mensuel</th></tr></thead>
        <tbody>{salaries.map((x) => <tr key={x.id}><td><code>{tous.find((s) => s.id === x.siteId)?.code}</code></td><td>{x.nom}</td><td>{x.poste}</td><td>{x.contrat}</td><td className="n">{x.etp.toLocaleString("fr-FR")}</td><td className="n">{euros(x.salaireBrut)}</td></tr>)}
          {!salaries.length && <tr><td colSpan={6} className="muted">Aucun salarié.</td></tr>}</tbody></table></div>
    </>;
  } else {
    const analyses = await Promise.all(sites.map(async (s) => ({ s, a: await analyseSite(s.id, debut, mois) })));
    const st: Somme = new Map();
    for (const { s, a } of analyses) { if (a.stockDebut !== null) ajouter(st, "Stock de début", s.id, a.stockDebut); ajouter(st, "Achats de denrées", s.id, a.achatsHT); if (a.stockFin !== null) ajouter(st, `Stock fin ${libelleMois(mois).toLowerCase()}`, s.id, a.stockFin); ajouter(st, "Consommation de denrées", s.id, a.denrees); }
    contenu = <><h3>Stocks et consommation (HT)</h3><Croise m={st} titre="Poste" format={(n) => euros(n)} />
      <p className="muted">Consommation = stock de début + achats − stock de fin. Ratio denrées / CA : {pct(analyses.reduce((t, x) => t + x.a.ventesHT, 0) ? (analyses.reduce((t, x) => t + x.a.denrees, 0) / analyses.reduce((t, x) => t + x.a.ventesHT, 0)) * 100 : null)}.</p></>;
  }

  const menu = u.role === "ADMIN" ? <MenuAdmin u={u} /> : u.role === "DIRECTEUR" ? <MenuDirection u={u} /> : <MenuCuisine u={u} profil />;
  return (
    <div className="app" data-contexte={`${u.nom} · Données de mes gestions`}>
      <OublierGestion />
      {menu}
      <main>
        <h2>Données de mes gestions · {choisi ? `${choisi.code} · ${choisi.nom}` : `${tous.length} code(s) cumulés`}</h2>
        <p className="sous">Consultation de toutes les saisies de vos codes de gestion, cumulées ou code par code. Pour saisir, ouvrez le code de gestion.</p>
        <div className="puces choix-codes">
          <Link className={`bouton ${choisi ? "second" : ""}`} href={`/gestion/donnees${q({ code: undefined })}`}>Tous mes codes (cumulé)</Link>
          {tous.map((s) => <Link key={s.id} className={`bouton ${choisi?.id === s.id ? "" : "second"}`} href={`/gestion/donnees${q({ code: s.id })}`} title={s.nom}>{s.code}</Link>)}
          {choisi && <Link className="bouton second" href={`/gestion/${choisi.id}`}>Ouvrir {choisi.code} →</Link>}
        </div>
        <div className="ligne">
          <SelecteurMois mois={mois} base="/gestion/donnees" extra={`&onglet=${onglet}${cumul ? "&cumul=1" : ""}${choisi ? `&code=${choisi.id}` : ""}`} />
          <div className="puces"><Link className={`bouton ${cumul ? "second" : ""}`} href={`/gestion/donnees${q({ cumul: undefined })}`}>Mois</Link><Link className={`bouton ${cumul ? "" : "second"}`} href={`/gestion/donnees${q({ cumul: 1 })}`}>Cumul depuis janvier</Link></div>
        </div>
        <nav className="onglets onglets-donnees" aria-label="Modules">
          {ONGLETS.map((o) => <Link key={o.cle} href={`/gestion/donnees${q({ onglet: o.cle })}`} className={`onglet${o.cle === onglet ? " actif" : ""}`}>{o.titre}</Link>)}
        </nav>
        <p className="muted">Période : {libPeriode}.</p>
        {contenu}
      </main>
    </div>
  );
}
