import Link from "next/link";
import { exigerSiteGestion, analysesMensuelles, serieMensuelle, alertes, rappelFactureRepas, decadesAEnvoyer, moisValide, moisCourant, euros, pct, libelleMois, OBJECTIFS_EGALIM } from "@/lib/gestion";
import { axesDuSite } from "@/lib/axes";
import { db } from "@/lib/db";
import { versISO } from "@/lib/dates";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import AxesAmelioration from "@/components/gestion/AxesAmelioration";
import Kpi from "@/components/gestion/Kpi";
import ChoixSite from "@/components/ChoixSite";
import Accueil from "@/components/Accueil";
import GrilleApps from "@/components/GrilleApps";
import { voitResultats } from "@/lib/droits";
import { espaceGestion } from "@/lib/espaces";
import GraphiqueCout from "@/components/gestion/GraphiqueCout";

export const dynamic = "force-dynamic";

const e2 = (n: number | null) => (n === null ? "—" : euros(n, 2));

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; module?: string }> }) {
  const { site: id } = await params;
  const { u, site } = await exigerSiteGestion(Number(id) || 0);
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const espace = await espaceGestion(u, site);
  const choix = u.role !== "GESTION" && <div className="choix-site no-print"><ChoixSite u={u} site={site} />{u.role === "ADMIN" && <Link href="/admin">Vue consolidée de tous les sites</Link>}</div>;
  // Code sans module de gestion (cuisine centrale seule) : ou compte qui ne voit pas les résultats : ses apps, sans indicateurs
  if (site.modules.length === 0 || !voitResultats(u.role === "CUISINE" ? u.droits : [])) return <><h2>{site.nom}</h2><p className="sous">{site.type}</p>{sp.module === "ferme" && <div className="alerte">Votre compte n&apos;ouvre pas ce module.</div>}{choix}<GrilleApps espace={espace} /></>;
  const analyses = await analysesMensuelles(site.id, mois), a = analyses.at(-1)!, serie = serieMensuelle(analyses);
  const al = alertes(a, site);
  const [rappel, aEnvoyer, axes] = await Promise.all([rappelFactureRepas(site), decadesAEnvoyer(site.id), axesDuSite(site, analyses)]);
  // Mois fini, date limite fixée, et le site n'a pas encore terminé
  const compteOuvert = site.modules.includes("frais") || site.modules.includes("pilotage");
  const limites = compteOuvert ? await db.dateCloture.findMany({ where: { mois: { lt: moisCourant() } }, orderBy: { mois: "desc" }, take: 3 }) : [];
  const termines = limites.length ? await db.clotureMois.findMany({ where: { siteId: site.id, mois: { in: limites.map((l) => l.mois) }, statut: { not: "A_CORRIGER" } }, select: { mois: true } }) : [];
  const aTerminer = limites.filter((l) => l.mois >= site.creeLe.toISOString().slice(0, 7) && !termines.some((t) => t.mois === l.mois)).reverse();
  const b = `/gestion/${site.id}`;
  const postes = [
    { nom: "Denrées consommées", v: a.denrees, budget: a.budget.DENREES, lien: `${b}/achats?mois=${mois}` },
    { nom: "Personnel (intérim compris)", v: a.personnel, budget: a.budget.PERSONNEL, lien: `${b}/personnel?mois=${mois}` },
    { nom: "Frais (provisions comprises)", v: a.fraisHT, budget: a.budget.FRAIS, lien: `${b}/compte?mois=${mois}` },
  ];
  return (
    <>
      <div className="entete-page">
        <div><h2>Tableau de bord</h2><p className="sous">{site.nom} · {libelleMois(mois)}</p></div>
        <Link className="bouton second" href={`${b}/rapport?debut=${mois.slice(0, 4)}-01&fin=${mois}`}>Rapport depuis janvier</Link>
      </div>
      {sp.module === "ferme" && <div className="alerte">Ce module n&apos;est pas ouvert pour votre code de gestion. Adressez-vous à l&apos;administrateur.</div>}
      {choix}
      <Accueil espace={espace}>
      <SelecteurMois mois={mois} base={b} />
      <div className="gs-kpis">
        <Kpi titre="Repas servis" valeur={a.repas.toLocaleString("fr-FR")} detail={a.moyenneJour !== null ? `${Math.round(a.moyenneJour).toLocaleString("fr-FR")} par jour sur ${a.jours} jour(s)` : "aucune saisie"} />
        <Kpi titre="Coût de revient par repas" valeur={e2(a.coutRepas)} detail={a.prixMoyen !== null ? `prix moyen de vente ${euros(a.prixMoyen, 2)} HT` : undefined} ton={a.coutRepas !== null && a.prixMoyen !== null ? (a.coutRepas > a.prixMoyen ? "alerte" : "bon") : undefined} />
        <Kpi titre="Coût denrées par repas" valeur={e2(a.denreeRepas)} detail={site.coutDenreeCible ? `objectif ${euros(site.coutDenreeCible, 2)}` : a.stockComplet ? "avec variation de stock" : "sans inventaire complet"} ton={site.coutDenreeCible && a.denreeRepas ? (a.denreeRepas > site.coutDenreeCible ? "alerte" : "bon") : undefined} />
        <Kpi titre="Masse salariale chargée" valeur={euros(a.personnel)} detail={`${pct(a.ratioMasseSalariale)} du CA · ${a.etp.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ETP`} />
        <Kpi titre="Chiffre d'affaires HT" valeur={euros(a.ventesHT)} detail={[a.facturesHT ? `dont factures ${euros(a.facturesHT)}${a.madHT ? ` (MAD ${euros(a.madHT)})` : ""}` : "", a.budget.VENTES !== null ? `budget ${euros(a.budget.VENTES)}` : ""].filter(Boolean).join(" · ") || undefined} />
        <Kpi titre="Résultat" valeur={euros(a.resultat)} detail={a.margeRepas !== null ? `${euros(a.margeRepas, 2)} par repas` : undefined} ton={a.repas ? (a.resultat < 0 ? "alerte" : "bon") : undefined} />
        <Kpi titre="Seuil de rentabilité" valeur={a.seuil !== null ? `${a.seuil.toLocaleString("fr-FR")} repas` : "—"} detail={a.seuil !== null ? (a.repas >= a.seuil ? "atteint ce mois-ci" : `il manque ${(a.seuil - a.repas).toLocaleString("fr-FR")} repas`) : "prix moyen inférieur au coût denrées"} />
        <Kpi titre="EGalim (achats du mois)" valeur={pct(a.egalim.partDurable)} detail={`dont bio ${pct(a.egalim.partBio)} · objectifs ${OBJECTIFS_EGALIM.durable} % et ${OBJECTIFS_EGALIM.bio} %`} ton={a.egalim.partDurable === null ? undefined : a.egalim.partDurable >= OBJECTIFS_EGALIM.durable && (a.egalim.partBio ?? 0) >= OBJECTIFS_EGALIM.bio ? "bon" : "alerte"} />
      </div>
      {aEnvoyer.length > 0 && <div className="alerte"><strong>Factures fournisseurs à envoyer au siège</strong><ul>{aEnvoyer.map((x) => <li key={x.mois + x.decade}><Link href={`${b}/achats?mois=${x.mois}`}>{x.decade === 1 ? "1re" : `${x.decade}e`} décade de {libelleMois(x.mois).toLowerCase()}</Link>{x.aCorriger ? " : renvoyée par le siège pour correction" : ""}</li>)}</ul></div>}
      {aTerminer.length > 0 && <div className="alerte"><strong>Mois à terminer</strong><ul>{aTerminer.map((l) => <li key={l.mois}><Link href={`${b}/compte?mois=${l.mois}`}>{libelleMois(l.mois)}</Link>, avant le {versISO(l.date).split("-").reverse().join("/")}</li>)}</ul></div>}
      {rappel && <div className="alerte"><strong>{rappel.clients ? "Factures des clients livrés" : "Facture des repas"} de {libelleMois(rappel.mois).toLowerCase()} à faire</strong> ({rappel.clients ? `${rappel.clients} client${rappel.clients > 1 ? "s" : ""}, ` : ""}{euros(rappel.totalHT, 2)} HT d&apos;après les {rappel.clients ? "commandes" : "effectifs"}). <Link href={rappel.brouillon ? `${b}/factures/${rappel.brouillon}` : `${b}/factures?mois=${rappel.mois}`}>{rappel.brouillon ? "Ouvrir le brouillon" : rappel.clients ? "Préparer les factures" : "Préparer la facture"}</Link></div>}

      <div className="deux-colonnes">
        <section className="carte">
          <h3 style={{ marginTop: 0 }}>Coût de revient par repas, 12 derniers mois</h3>
          <GraphiqueCout points={serie} />
        </section>
        <section className="carte">
          <h3 style={{ marginTop: 0 }}>Structure du coût · {libelleMois(mois)}</h3>
          <table className="table-gestion">
            <thead><tr><th>Poste</th><th className="n">Montant HT</th><th className="n">Par repas</th><th className="n">Part</th><th className="n">Budget</th></tr></thead>
            <tbody>
              {postes.map((p) => (
                <tr key={p.nom}><td><Link href={p.lien}>{p.nom}</Link></td><td className="n">{euros(p.v)}</td><td className="n">{a.repas ? euros(p.v / a.repas, 2) : "—"}</td><td className="n">{pct(a.coutTotal ? (p.v / a.coutTotal) * 100 : null)}</td>
                  <td className={`n${p.budget !== null && p.v > p.budget ? " depasse" : ""}`}>{p.budget !== null ? euros(p.budget) : "—"}</td></tr>
              ))}
            </tbody>
            <tfoot><tr><td>Coût de revient total</td><td className="n">{euros(a.coutTotal)}</td><td className="n">{e2(a.coutRepas)}</td><td className="n">100 %</td><td></td></tr>
              <tr><td>Chiffre d&apos;affaires HT</td><td className="n">{euros(a.ventesHT)}</td><td className="n">{e2(a.prixMoyen)}</td><td></td><td className="n">{a.budget.VENTES !== null ? euros(a.budget.VENTES) : "—"}</td></tr></tfoot>
          </table>
          <h4>TVA du mois (indicatif)</h4>
          <div className="ligne-entre"><span>Collectée sur les ventes</span><strong>{euros(a.tvaCollectee, 2)}</strong></div>
          <div className="ligne-entre"><span>Déductible sur les achats et frais</span><strong>{euros(a.tvaDeductible, 2)}</strong></div>
          <div className="ligne-entre total"><span>{a.tvaAReverser >= 0 ? "À reverser" : "Crédit de TVA"}</span><strong>{euros(Math.abs(a.tvaAReverser), 2)}</strong></div>
        </section>
      </div>

      <AxesAmelioration siteId={site.id} analyse={axes} modules={site.modules} clients={site.accesCuisineCentrale} />

      <details className="carte">
        <summary><strong>Tableau des 12 derniers mois</strong></summary>
        <table className="table-gestion">
          <thead><tr><th>Mois</th><th className="n">Repas</th><th className="n">Denrées / repas</th><th className="n">Personnel / repas</th><th className="n">Frais / repas</th><th className="n">Coût / repas</th><th className="n">Ventes HT</th><th className="n">Résultat</th></tr></thead>
          <tbody>{serie.map((p) => (
            <tr key={p.mois}><td><Link href={`${b}?mois=${p.mois}`}>{libelleMois(p.mois)}</Link></td><td className="n">{p.repas.toLocaleString("fr-FR")}</td><td className="n">{e2(p.denreeRepas)}</td><td className="n">{e2(p.personnelRepas)}</td><td className="n">{e2(p.fraisRepas)}</td><td className="n"><strong>{e2(p.coutRepas)}</strong></td><td className="n">{euros(p.ventesHT)}</td><td className={`n${p.resultat < 0 ? " negatif" : ""}`}>{euros(p.resultat)}</td></tr>
          ))}</tbody>
        </table>
      </details>
      {al.length > 0 && <div className="alerte"><strong>Points d'attention</strong><ul>{al.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      </Accueil>
    </>
  );
}
