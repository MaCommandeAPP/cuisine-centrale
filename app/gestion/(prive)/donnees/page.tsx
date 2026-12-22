import Link from "next/link";
import { redirect } from "next/navigation";
import { exigerRole, sitesAttribues } from "@/lib/auth";
import { db } from "@/lib/db";
import { rubriquesFrais } from "@/lib/compte";
import { provisionActive } from "@/lib/compte-calcul";
import { analyseSite, debutMois, depensesDesMois, listeMois, moisSuivant, moisValide, libelleMois, euros, pct } from "@/lib/gestion";
import { LIBELLE_STATUT_FACTURE, LIBELLE_TYPE_FACTURE, COULEUR_STATUT_FACTURE, totauxFacture } from "@/lib/factures";
import { estLimite, modulesOuverts } from "@/lib/droits";
import { formatDate } from "@/lib/dates";
import MenuCuisine from "@/components/MenuCuisine";
import MenuAdmin from "@/components/MenuAdmin";
import MenuDirection from "@/components/MenuDirection";
import OublierGestion from "@/components/OublierGestion";
import SelecteurMois from "@/components/gestion/SelecteurMois";

export const dynamic = "force-dynamic";

const ONGLETS = [
  { cle: "effectifs", titre: "Effectifs" }, { cle: "achats", titre: "Achats" }, { cle: "frais", titre: "Frais généraux" },
  { cle: "ventes", titre: "Ventes" }, { cle: "factures", titre: "Factures" }, { cle: "personnel", titre: "Personnel" }, { cle: "stocks", titre: "Stocks" }, { cle: "haccp", titre: "HACCP" },
] as const;
const n0 = (n: number) => n.toLocaleString("fr-FR");
type Somme = Map<string, Map<number, number>>; // ligne -> site -> valeur

// Tableau croisé dont l'ordre des lignes est imposé (indicateurs)
function CroiseOrdonne({ m, sites, parSite }: { m: Map<string, Map<number, number>>; sites: { id: number; code: string }[]; parSite: boolean }) {
  const t = (l: Map<number, number>) => [...l.values()].reduce((a, b) => a + b, 0);
  return (
    <div className="tableau"><table className="table-gestion">
      <thead><tr><th>Indicateur</th>{parSite && sites.map((s) => <th key={s.id} className="n">{s.code}</th>)}<th className="n">{parSite ? "Cumul" : "Total"}</th></tr></thead>
      <tbody>
        {[...m.entries()].map(([nom, l]) => <tr key={nom} className={nom.startsWith("dont") ? "sous-ligne" : ""}><td>{nom}</td>{parSite && sites.map((s) => <td key={s.id} className="n">{l.get(s.id) ?? 0}</td>)}<td className="n"><strong>{t(l)}</strong></td></tr>)}
        {!m.size && <tr><td colSpan={sites.length + 2} className="muted">Aucun enregistrement HACCP sur la période (total 0).</td></tr>}
      </tbody>
    </table></div>
  );
}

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
  const onglets = u.role === "CUISINE" ? ONGLETS.filter((o) => (o.cle === "haccp" ? !estLimite(u.droits) || u.droits.some((d) => d === "haccp" || d === "haccp_site") : modulesOuverts([o.cle], u.droits).includes(o.cle))) : [...ONGLETS];
  if (!onglets.length) redirect("/profil");
  const onglet = onglets.find((o) => o.cle === sp.onglet)?.cle ?? onglets[0].cle;
  const q = (x: Record<string, string | number | undefined>) => "?" + Object.entries({ onglet, mois, cumul: cumul ? 1 : undefined, code: choisi?.id, ...x }).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`).join("&");
  const listeDesMois = listeMois(debut, mois);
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
    const { groupeDe } = await rubriquesFrais();
    const deFrais = <T extends { categorie: string }>(l: T[]) => (onglet === "frais" ? l.filter((x) => groupeDe(x.categorie) !== "PERSONNEL") : l); // l'intérim et la formation sont dans l'onglet Personnel
    const [toutes, toutesProvisions] = await Promise.all([
      db.depense.findMany({ where: { siteId: { in: ids }, nature: onglet === "achats" ? "DENREES" : "FRAIS", ...depensesDesMois(listeDesMois) }, orderBy: [{ date: "desc" }, { id: "desc" }] }),
      onglet === "frais" ? db.provision.findMany({ where: { siteId: { in: ids }, moisDebut: { lte: mois } }, include: { soldes: { select: { mois: true } } } }) : [],
    ]);
    const d = deFrais(toutes), provisions = deFrais(toutesProvisions);
    const cat: Somme = new Map(), four: Somme = new Map(), eg: Somme = new Map();
    const LIB_EG: Record<string, string> = { BIO: "Bio", SIQO: "Label / signe de qualité", DURABLE: "Autre durable", NON: "Non EGalim" };
    for (const x of d) { ajouter(cat, x.categorie, x.siteId, x.montantHT); ajouter(four, x.fournisseur ?? "Sans fournisseur", x.siteId, x.montantHT); if (onglet === "achats") ajouter(eg, LIB_EG[x.egalim ?? "NON"] ?? "Non EGalim", x.siteId, x.montantHT); }
    for (const m of listeDesMois) for (const p of provisions) if (provisionActive(p, m)) { ajouter(cat, p.categorie, p.siteId, p.montantHT); ajouter(four, p.fournisseur ?? "Sans fournisseur", p.siteId, p.montantHT); }
    contenu = <>
      <h3>{onglet === "achats" ? "Achats de denrées par famille (HT)" : "Frais par rubrique, provisions comprises (HT)"}</h3><Croise m={cat} titre={onglet === "achats" ? "Famille" : "Poste"} format={(n) => euros(n)} />
      {onglet === "achats" && <><h3>EGalim</h3><Croise m={eg} titre="Catégorie EGalim" format={(n) => euros(n)} /></>}
      <h3>Par fournisseur</h3><Croise m={four} titre="Fournisseur" format={(n) => euros(n)} />
      <h3>Détail des factures ({d.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Fournisseur</th><th>{onglet === "achats" ? "Famille" : "Poste"}</th><th>N° facture</th><th className="n">HT</th></tr></thead>
        <tbody>{d.slice(0, 300).map((x) => <tr key={x.id}><td>{formatDate(x.date)}</td><td><code>{tous.find((s) => s.id === x.siteId)?.code}</code></td><td>{x.fournisseur ?? "—"}</td><td>{x.categorie}</td><td>{x.pieceId ? <a href={`/pieces/${x.pieceId}`} target="_blank" rel="noreferrer">{x.numeroFacture ?? "Ouvrir"}</a> : x.numeroFacture ?? "—"}</td><td className="n">{euros(x.montantHT, 2)}</td></tr>)}</tbody></table></div>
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
    for (const { s, a } of analyses) { ajouter(masse, "Salaires bruts", s.id, a.masseBrute); ajouter(masse, "Charges patronales", s.id, a.chargesPatronales); if (a.interim) ajouter(masse, "Intérim", s.id, a.interim); if (a.autresPersonnel) ajouter(masse, "Autres charges de personnel", s.id, a.autresPersonnel); ajouter(masse, "Masse salariale chargée", s.id, a.personnel); ajouter(masse, "ETP moyens", s.id, a.etp); }
    contenu = <>
      <h3>Masse salariale</h3><Croise m={masse} titre="Poste" format={(n) => (n < 100 ? n.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : euros(n))} />
      <h3>Salariés ({salaries.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Code</th><th>Nom</th><th>Poste</th><th>Contrat</th><th className="n">ETP</th><th className="n">Brut mensuel</th></tr></thead>
        <tbody>{salaries.map((x) => <tr key={x.id}><td><code>{tous.find((s) => s.id === x.siteId)?.code}</code></td><td>{x.nom}</td><td>{x.poste}</td><td>{x.contrat}</td><td className="n">{x.etp.toLocaleString("fr-FR")}</td><td className="n">{euros(x.salaireBrut)}</td></tr>)}
          {!salaries.length && <tr><td colSpan={6} className="muted">Aucun salarié.</td></tr>}</tbody></table></div>
    </>;
  } else if (onglet === "haccp") {
    // Espace HACCP de chaque code : le sien (une cuisine centrale a son propre HACCP)
    const espaceDe = new Map<string, number>();
    for (const s of sites) espaceDe.set(String(s.id), s.id);
    const espaces = [...espaceDe.keys()];
    const quand = { gte: debutMois(debut), lt: debutMois(moisSuivant(mois)) };
    const [releves, receptions, lots, cuissons, temoins, nettoyages, ncPeriode, ncOuvertes, controles] = await Promise.all([
      db.haccpReleve.findMany({ where: { le: quand, equipement: { espace: { in: espaces } } }, include: { equipement: true }, orderBy: { le: "desc" } }),
      db.haccpReception.findMany({ where: { espace: { in: espaces }, le: quand }, include: { lots: true }, orderBy: { le: "desc" } }),
      db.haccpLot.findMany({ where: { espace: { in: espaces }, creeLe: quand } }),
      db.haccpCuisson.findMany({ where: { espace: { in: espaces }, date: quand }, orderBy: { le: "desc" } }),
      db.haccpPlatTemoin.findMany({ where: { espace: { in: espaces }, date: quand } }),
      db.haccpNettoyage.findMany({ where: { date: quand, tache: { espace: { in: espaces } } }, include: { tache: true } }),
      db.haccpNonConformite.findMany({ where: { espace: { in: espaces }, le: quand }, orderBy: { le: "desc" } }),
      db.haccpNonConformite.findMany({ where: { espace: { in: espaces }, statut: "OUVERTE" }, orderBy: { le: "desc" } }),
      db.haccpControle.findMany({ where: { espace: { in: espaces }, date: quand }, orderBy: { date: "desc" } }),
    ]);
    const sid = (e: string) => espaceDe.get(e)!;
    const codeDe = (e: string) => tous.find((s) => s.id === sid(e))?.code ?? e;
    const ind: Somme = new Map(["1. Relevés de températures", "2. dont relevés hors limites", "3. Réceptions contrôlées", "4. dont réceptions non conformes", "5. Lots enregistrés (traçabilité)", "6. Cuissons et refroidissements", "7. dont cuissons non conformes", "8. Plats témoins", "9. Nettoyages réalisés", "10. Contrôles périodiques", "11. dont contrôles non conformes", "12. Non-conformités ouvertes sur la période", "13. Non-conformités encore ouvertes"].map((k) => [k, new Map<number, number>()]));
    const compte = (l: string, e: string) => ajouter(ind, l, sid(e), 1);
    for (const x of releves) { compte("1. Relevés de températures", x.equipement.espace); if (!x.conforme) compte("2. dont relevés hors limites", x.equipement.espace); }
    for (const x of receptions) { compte("3. Réceptions contrôlées", x.espace); if (!x.conforme) compte("4. dont réceptions non conformes", x.espace); }
    for (const x of lots) compte("5. Lots enregistrés (traçabilité)", x.espace);
    for (const x of cuissons) { compte("6. Cuissons et refroidissements", x.espace); if (!x.conforme) compte("7. dont cuissons non conformes", x.espace); }
    for (const x of temoins) compte("8. Plats témoins", x.espace);
    for (const x of nettoyages.filter((n) => n.fait)) compte("9. Nettoyages réalisés", x.tache.espace);
    for (const x of controles) { compte("10. Contrôles périodiques", x.espace); if (!x.conforme) compte("11. dont contrôles non conformes", x.espace); }
    for (const x of ncPeriode) compte("12. Non-conformités ouvertes sur la période", x.espace);
    for (const x of ncOuvertes) compte("13. Non-conformités encore ouvertes", x.espace);
    const tri: Somme = new Map([...ind.entries()].sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([k, v]) => [k.replace(/^\d+\.\s/, ""), v]));
    const hors = releves.filter((r) => !r.conforme);
    const lien = (e: string) => `/haccp/${e}`;
    contenu = <>
      <h3>Indicateurs HACCP</h3>
      <CroiseOrdonne m={tri} sites={sites} parSite={parSite} />
      <h3>Non-conformités encore ouvertes ({ncOuvertes.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Catégorie</th><th>Description</th><th>Action</th><th>Responsable</th><th>Statut</th></tr></thead>
        <tbody>{ncOuvertes.slice(0, 200).map((x) => <tr key={x.id}><td>{formatDate(x.le)}</td><td><code>{codeDe(x.espace)}</code></td><td>{x.categorie.toLowerCase().replace(/_/g, " ")}</td><td>{x.description}</td><td>{x.action ?? "—"}</td><td>{x.responsable ?? "—"}</td><td><span className={`badge ${x.statut === "OUVERTE" ? "rouge" : "orange"}`}>{x.statut.toLowerCase().replace(/_/g, " ")}</span></td></tr>)}
          {!ncOuvertes.length && <tr><td colSpan={7} className="muted">Aucune non-conformité ouverte.</td></tr>}</tbody></table></div>
      <h3>Températures hors limites ({hors.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Enceinte</th><th className="n">T°</th><th>Limites</th><th>Action</th><th>Par</th></tr></thead>
        <tbody>{hors.slice(0, 200).map((x) => <tr key={x.id}><td>{x.le.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" })}</td><td><code>{codeDe(x.equipement.espace)}</code></td><td>{x.equipement.nom}</td><td className="n">{x.valeur.toLocaleString("fr-FR")} °C</td><td>{x.equipement.tMin ?? "…"} à {x.equipement.tMax ?? "…"} °C</td><td>{x.action ?? "—"}</td><td>{x.auteur}</td></tr>)}
          {!hors.length && <tr><td colSpan={7} className="muted">Aucun relevé hors limites.</td></tr>}</tbody></table></div>
      <h3>Réceptions ({receptions.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Fournisseur</th><th>Bon de livraison</th><th className="n">T° camion</th><th className="n">Lots</th><th>Résultat</th></tr></thead>
        <tbody>{receptions.slice(0, 200).map((x) => <tr key={x.id}><td>{formatDate(x.le)}</td><td><code>{codeDe(x.espace)}</code></td><td>{x.fournisseur}</td><td>{x.bonLivraison ?? "—"}</td><td className="n">{x.tCamion === null ? "—" : `${x.tCamion.toLocaleString("fr-FR")} °C`}</td><td className="n">{x.lots.length}</td><td><span className={`badge ${x.conforme ? "vert" : "rouge"}`}>{x.conforme ? "conforme" : "non conforme"}</span>{x.commentaire ? <span className="muted"> · {x.commentaire}</span> : null}</td></tr>)}
          {!receptions.length && <tr><td colSpan={7} className="muted">Aucune réception sur la période.</td></tr>}</tbody></table></div>
      <h3>Cuissons et refroidissements ({cuissons.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Recette</th><th>Étape</th><th className="n">T° début</th><th className="n">T° fin</th><th>Résultat</th></tr></thead>
        <tbody>{cuissons.slice(0, 200).map((x) => <tr key={x.id}><td>{formatDate(x.date)}</td><td><code>{codeDe(x.espace)}</code></td><td>{x.recetteNom}</td><td>{x.etape.toLowerCase()}</td><td className="n">{x.tDebut ?? "—"}</td><td className="n">{x.tFin ?? "—"}</td><td><span className={`badge ${x.conforme ? "vert" : "rouge"}`}>{x.conforme ? "conforme" : "non conforme"}</span></td></tr>)}
          {!cuissons.length && <tr><td colSpan={7} className="muted">Aucun enregistrement sur la période.</td></tr>}</tbody></table></div>
      <h3>Contrôles périodiques ({controles.length})</h3>
      <div className="tableau"><table className="table-gestion"><thead><tr><th>Date</th><th>Code</th><th>Type</th><th>Libellé</th><th>Résultat</th><th>Prestataire</th><th>Prochain</th></tr></thead>
        <tbody>{controles.map((x) => <tr key={x.id}><td>{formatDate(x.date)}</td><td><code>{codeDe(x.espace)}</code></td><td>{x.type.toLowerCase().replace(/_/g, " ")}</td><td>{x.libelle ?? "—"}</td><td><span className={`badge ${x.conforme ? "vert" : "rouge"}`}>{x.resultat ?? (x.conforme ? "conforme" : "non conforme")}</span></td><td>{x.prestataire ?? "—"}</td><td>{x.prochain ? formatDate(x.prochain) : "—"}</td></tr>)}
          {!controles.length && <tr><td colSpan={7} className="muted">Aucun contrôle sur la période.</td></tr>}</tbody></table></div>
      <p className="muted">Pour enregistrer ou corriger : {espaces.map((e, i) => <span key={e}>{i ? ", " : ""}<Link href={sid(e) ? `/gestion/${sid(e)}` : lien(e)}>ouvrir {codeDe(e)}</Link></span>)}.{espaces.length < sites.length ? " Les codes cuisine centrale partagent le HACCP de la cuisine (compté une fois)." : ""}</p>
    </>;
  } else {
    const analyses = await Promise.all(sites.map(async (s) => ({ s, a: await analyseSite(s.id, debut, mois) })));
    const st: Somme = new Map();
    for (const { s, a } of analyses) { if (a.stockDebut !== null) ajouter(st, "Stock de début", s.id, a.stockDebut); ajouter(st, "Achats de denrées", s.id, a.achatsHT); if (a.cessionsDenrees) ajouter(st, "Cessions entre sites", s.id, a.cessionsDenrees); if (a.stockFin !== null) ajouter(st, `Stock fin ${libelleMois(mois).toLowerCase()}`, s.id, a.stockFin); ajouter(st, "Consommation de denrées", s.id, a.denrees); }
    contenu = <><h3>Stocks et consommation (HT)</h3><Croise m={st} titre="Poste" format={(n) => euros(n)} />
      <p className="muted">Consommation = stock de début + achats + cessions − stock de fin. Ratio denrées / CA : {pct(analyses.reduce((t, x) => t + x.a.ventesHT, 0) ? (analyses.reduce((t, x) => t + x.a.denrees, 0) / analyses.reduce((t, x) => t + x.a.ventesHT, 0)) * 100 : null)}.</p></>;
  }

  const menu = u.role === "ADMIN" ? <MenuAdmin u={u} /> : u.role === "DIRECTEUR" ? <MenuDirection u={u} /> : <MenuCuisine u={u} profil />;
  return (
    <div className="app">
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
          {onglets.map((o) => <Link key={o.cle} href={`/gestion/donnees${q({ onglet: o.cle })}`} className={`onglet${o.cle === onglet ? " actif" : ""}`}>{o.titre}</Link>)}
        </nav>
        <p className="muted">Période : {libPeriode}.</p>
        {contenu}
      </main>
    </div>
  );
}
