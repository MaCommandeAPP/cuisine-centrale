import Link from "next/link";
import { redirect } from "next/navigation";
import { alertes, analyseSite, bornesDecade, COULEUR_ENVOI, DECADES, decadeTerminee, euros, libelleMois, LIBELLE_ENVOI, moisSuivant, moisValide, pct } from "@/lib/gestion";
import { compteDuMois, exigerCompte, pageDuGroupe, rubriquesFrais } from "@/lib/compte";
import { GROUPES_FRAIS, montantMission, POSTES_COMPTE, provisionActive, type PosteCompte } from "@/lib/compte-calcul";
import { db } from "@/lib/db";
import { modulesOuverts } from "@/lib/droits";
import { aujourdhuiISO } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";
import Kpi from "@/components/gestion/Kpi";
import PanneauCompte from "@/components/gestion/PanneauCompte";
import DetailFrais from "@/components/gestion/DetailFrais";
import DetailDenrees from "@/components/gestion/DetailDenrees";
import ListeCessions from "@/components/gestion/ListeCessions";
import CarteCloture from "@/components/gestion/CarteCloture";
import { moisVerrouille } from "@/lib/cloture";

export const dynamic = "force-dynamic";
const OK: Record<string, string> = { facture: "Facture enregistrée.", provision: "Provision enregistrée.", termine: "C'est noté : votre mois part en contrôle." };
// Pages de saisie des lignes qui ne se saisissent pas dans le compte
const SAISIES: Record<string, { module: string; page: string; titre: string }[]> = {
  VENTES: [{ module: "ventes", page: "ventes", titre: "Ventes" }, { module: "factures", page: "factures", titre: "Factures et MAD" }],
  DENREES: [], PERSONNEL: [],
};

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; poste?: string; onglet?: string; ok?: string; erreur?: string }> }) {
  const { u, site, ouvert, decades } = await exigerCompte(Number((await params).site) || 0);
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const poste = POSTES_COMPTE.find((p) => p.code === sp.poste)?.code ?? null;
  if (poste === "PERSONNEL" && ouvert("personnel")) redirect(`/gestion/${site.id}/personnel?mois=${mois}`);
  const [c, verrou] = await Promise.all([compteDuMois(site, mois), moisVerrouille(site.id, mois)]);
  const b = `/gestion/${site.id}`, q = `mois=${mois}`;
  // Boutons de saisie : pas pour un module ouvert en consultation seule
  const saisissables = modulesOuverts(site.modulesDuSite, u.role === "CUISINE" ? u.droits : null, true), saisie = (m: string) => ouvert(m) && saisissables.includes(m);
  const groupe = GROUPES_FRAIS.find((g) => g.code === poste);
  const titre = POSTES_COMPTE.find((p) => p.code === poste)?.libelle ?? "Compte du mois";
  return (
    <div className="cm">
      <div className="entete-page">
        <div><h2>{titre}</h2><p className="sous">{site.nom} · {libelleMois(mois)}</p></div>
        <div className="ligne no-print" style={{ margin: 0 }}>
          {(u.role === "ADMIN" || u.droits.includes("siege_controle")) && <Link className="bouton second" href={`/admin/gestion/controle?${q}&site=${site.id}`}>Contrôler ce compte</Link>}
          {!poste && <BoutonImprimer libelle="Imprimer / PDF" />}
          {!verrou && saisie("achats") && poste === "DENREES" && <>
            <Link className="bouton second" href={`${b}/cessions?${q}&poste=DENREES`}>Céder à un site</Link>
            {saisie("stocks") && <Link className="bouton second" href={`${b}/stocks?${q}`}>Saisir l&apos;inventaire</Link>}
            <Link className="bouton" href={`${b}/achats?${q}`}>Ajouter un achat</Link>
          </>}
          {!verrou && saisie("frais") && (groupe || !poste) && <>
            <Link className="bouton second" href={`${b}/compte/provision?${q}&poste=${poste ?? "GENERAUX"}`}>Ajouter une provision</Link>
            <Link className="bouton" href={`${b}/compte/facture?${q}&poste=${poste ?? "GENERAUX"}`}>Ajouter une facture</Link>
          </>}
        </div>
      </div>
      {sp.ok && OK[sp.ok] && <div className="ok">{OK[sp.ok]}</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {verrou && <div className="alerte">{verrou}</div>}
      <div className="cm-colonnes">
        <PanneauCompte siteId={site.id} c={c} mois={mois} poste={poste} base={`${b}/compte`} />
        <section className="cm-detail">
          {!poste ? <VueEnsemble />
            : groupe ? <><DetailFrais siteId={site.id} mois={mois} groupe={groupe.code} modifiable={saisie("frais") && !verrou} /><ListeCessions siteId={site.id} mois={mois} poste={groupe.code} ouvert={ouvert} masquerVide /></>
            : poste === "DENREES" && ouvert("achats") ? <DetailDenrees site={site} a={await analyseSite(site.id, mois, mois)} onglet={sp.onglet} ouvert={ouvert} modifiable={saisie("achats") && !verrou} />
            : <DetailSimple poste={poste} />}
        </section>
      </div>
    </div>
  );

  function DetailSimple({ poste }: { poste: PosteCompte }) {
    const p = c.postes.find((x) => x.code === poste)!;
    const lignes = p.lignes.filter((l) => l.fdm || l.n1 || l.compte);
    const liens = SAISIES[poste].filter((s) => ouvert(s.module));
    return (
      <>
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Détail</th><th className="n">N-1</th><th className="n">FDM</th><th className="n">Compte</th></tr></thead>
          <tbody>{lignes.map((l) => <tr key={l.libelle}><td>{l.libelle}</td><td className="n">{l.n1 === null ? "—" : euros(l.n1, 2)}</td><td className="n">{euros(l.fdm ?? 0, 2)}</td><td className="n">{l.compte === null ? "—" : euros(l.compte, 2)}</td></tr>)}
            {!lignes.length && <tr><td colSpan={4} className="muted">Aucune saisie ce mois-ci.</td></tr>}</tbody>
        </table></div>
        {poste === "PERSONNEL" && <p className="muted">Le détail par personne demande le module « Personnel et paie ».</p>}
        {liens.length > 0 && <div className="ligne">{liens.map((s) => <Link key={s.page} className="bouton second" href={`${b}/${s.page}?${q}`}>{s.titre}</Link>)}</div>}
      </>
    );
  }

  async function VueEnsemble() {
    const [a, provisions, envois, { groupeDe }] = await Promise.all([
      analyseSite(site.id, mois, mois),
      db.provision.findMany({ where: { siteId: site.id, moisDebut: { lte: mois } }, include: { soldes: { select: { mois: true } } } }),
      db.envoiDecade.findMany({ where: { siteId: site.id, mois } }), rubriquesFrais(),
    ]);
    const ventes = c.postes[0].fdm, repas = c.repas.fdm, repas1 = c.repas.n1;
    const coutRepas = repas ? -c.depenses.fdm / repas : null, coutRepas1 = repas1 && c.depenses.n1 !== null ? -c.depenses.n1 / repas1 : null;
    const ecarts = c.postes.slice(1).filter((p) => p.fdm || p.n1).map((p) => ({ code: p.code, libelle: p.libelle, fdm: repas ? -p.fdm / repas : 0, n1: repas1 && p.n1 !== null ? -p.n1 / repas1 : null }));
    const max = Math.max(0.01, ...ecarts.flatMap((e) => [e.fdm, e.n1 ?? 0]));
    // Missions terminées dont l'agence n'a pas envoyé la facture, regroupées par agence
    const agences = Map.groupBy(a.missions.filter((m) => m.depenseId === null && m.fin.toISOString().slice(0, 10) < aujourdhuiISO()), (m) => m.agence);
    const lienInterim = ouvert("personnel") ? `${b}/personnel?${q}&onglet=interim` : null;
    const attendues = provisions.filter((p) => p.moisFin === p.moisDebut && provisionActive(p, mois));
    const rappels = alertes(a, site).filter((x) => !x.startsWith("Résultat négatif") && !x.startsWith("EGalim"));
    return (
      <>
        <div className="gs-kpis cm-kpis">
          <Kpi titre="Résultat estimé" valeur={euros(c.resultat.fdm)} detail={c.resultat.n1 === null ? undefined : `N-1 : ${euros(c.resultat.n1)}`} ton={repas ? (c.resultat.fdm < 0 ? "alerte" : "bon") : undefined} />
          <Kpi titre="Coût par repas" valeur={coutRepas === null ? "—" : euros(coutRepas, 2)} detail={coutRepas1 === null ? undefined : `N-1 : ${euros(coutRepas1, 2)}`} ton={coutRepas === null || coutRepas1 === null ? undefined : coutRepas > coutRepas1 ? "alerte" : "bon"} />
          <Kpi titre="Masse salariale" valeur={pct(ventes ? (a.personnel / ventes) * 100 : null)} detail="du CA, intérim compris" />
          <Kpi titre="Encore en provision" valeur={euros(a.provisionsHT)} detail="factures pas encore reçues" />
        </div>
        {repas > 0 && ecarts.length > 0 && (
          <div className="carte">
            <h3>Coût par repas{repas1 ? `, comparé à ${libelleMois(moisSuivant(mois, -12)).toLowerCase()}` : ""}</h3>
            <table className="table-gestion cm-ecarts">
              <thead><tr><th>Poste</th><th>{repas1 ? "Ce mois-ci, avec le repère N-1" : "Ce mois-ci"}</th><th className="n">N-1</th><th className="n">FDM</th><th className="n">Écart</th></tr></thead>
              <tbody>{ecarts.map((e) => {
                const d = e.n1 === null ? null : Math.round((e.fdm - e.n1) * 100) / 100;
                return (
                  <tr key={e.code}><td><Link href={`${b}/compte?${q}&poste=${e.code}`}>{e.libelle}</Link></td>
                    <td className="cm-barre"><div><i className={`cm-fond-${e.code}`} style={{ width: `${Math.max(0, e.fdm / max) * 100}%` }} />{e.n1 !== null && <u style={{ left: `${Math.max(0, e.n1 / max) * 100}%` }} />}</div></td>
                    <td className="n">{e.n1 === null ? "—" : euros(e.n1, 2)}</td><td className="n"><strong>{euros(e.fdm, 2)}</strong></td>
                    <td className={`n${d ? (d > 0 ? " depasse" : " cm-mieux") : ""}`}>{d === null ? "—" : d === 0 ? "=" : `${d > 0 ? "+" : ""}${euros(d, 2)}`}</td></tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        <div className="cm-deux">
          <div className="carte">
            <h3>À compléter</h3>
            <ul className="cm-liste">
              {rappels.map((x) => <li key={x}>{x}</li>)}
              {attendues.map((p) => <li key={p.id}><Link href={pageDuGroupe(site.id, groupeDe(p.categorie), mois)}>Facture attendue : {p.fournisseur ?? p.categorie}</Link><small>provision de {euros(p.montantHT, 2)}</small></li>)}
              {[...agences].map(([agence, l]) => <li key={agence}>{lienInterim ? <Link href={lienInterim}>Facture d&apos;intérim attendue : {agence}</Link> : <span>Facture d&apos;intérim attendue : {agence}</span>}<small>{l.length} mission{l.length > 1 ? "s" : ""}, {euros(l.reduce((t, m) => t + montantMission(m), 0), 2)}</small></li>)}
              {a.ecartsInterim.length > 0 && <li>{lienInterim ? <Link href={lienInterim}>Heures d&apos;intérim différentes du prévu</Link> : <span>Heures d&apos;intérim différentes du prévu</span>}<small>{a.ecartsInterim.length} mission{a.ecartsInterim.length > 1 ? "s" : ""} à vérifier</small></li>}
              {!rappels.length && !attendues.length && !agences.size && !a.ecartsInterim.length && <li>Rien à signaler.</li>}
            </ul>
          </div>
          <CarteCloture site={site} mois={mois} achats={decades} aFacturer={c.postes[0].lignes.some((l) => l.libelle.startsWith("Repas à facturer") && !!l.fdm)} />
          <div className="carte">
            <h3>Factures envoyées au siège</h3>
            <ul className="cm-liste">{DECADES.map((d) => {
              const e = envois.find((x) => x.decade === d), lib = bornesDecade(mois, d).libelle;
              return <li key={d}><span>Décade {lib}</span>{e ? <span className={`badge ${COULEUR_ENVOI[e.statut]}`}>{LIBELLE_ENVOI[e.statut]}</span> : <small>{decadeTerminee(mois, d) ? "à envoyer" : "en cours ou à venir"}</small>}</li>;
            })}</ul>
            <p className="muted" style={{ marginBottom: 0 }}>Une facture entre dans la colonne Compte quand le siège a contrôlé sa décade ; les autres lignes, quand il les contrôle une à une.{saisie("achats") && <> <Link href={`${b}/achats?${q}`}>Envoyer une décade</Link></>}</p>
          </div>
        </div>
      </>
    );
  }
}
