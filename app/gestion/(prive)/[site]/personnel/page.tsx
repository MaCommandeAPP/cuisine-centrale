import Link from "next/link";
import { db } from "@/lib/db";
import { exigerSiteGestion, referentielsGestion, moisSuivant, moisValide, listeMois, analyseSite, tauxPatronal, euros, pct, libelleMois, COULEUR_ENVOI, CONTRATS, CONTRAT_INTERIM } from "@/lib/gestion";
import { enregistrerSalarie, supprimerSalarie, ajouterVariablePaie, supprimerVariablePaie } from "@/lib/actions-gestion";
import { accepterEcart, enregistrerHeures, enregistrerMission, enregistrerPaieReelle, supprimerMission } from "@/lib/actions-personnel";
import { compteDuMois } from "@/lib/compte";
import { ecartATraiter, ecartMission, heuresMission, HEURES_TEMPS_PLEIN, montantMission } from "@/lib/compte-calcul";
import { estVendu } from "@/lib/modules-vendus";
import { aujourdhuiISO, versISO } from "@/lib/dates";
import Verrou from "@/components/gestion/Verrou";
import ListeCessions from "@/components/gestion/ListeCessions";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import Kpi from "@/components/gestion/Kpi";
import PanneauCompte from "@/components/gestion/PanneauCompte";
import ImportPaie from "@/components/gestion/ImportPaie";
import DetailFrais from "@/components/gestion/DetailFrais";

export const dynamic = "force-dynamic";
const nb = (n: number, dec = 2) => n.toLocaleString("fr-FR", { maximumFractionDigits: dec });
const saisie = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));
const jour = (d: Date) => versISO(d).slice(5).split("-").reverse().join("/");
const NATURES: Record<string, string> = { PRIME: "Prime", HEURES: "Heures supplémentaires", AUTRE: "Autre" };
const OK: Record<string, string> = { "1": "Enregistré.", facture: "Facture enregistrée.", provision: "Provision enregistrée." };
type Recherche = { mois?: string; onglet?: string; ok?: string; erreur?: string; modifier?: string; mission?: string };

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<Recherche> }) {
  const { u, site } = await exigerSiteGestion(Number((await params).site) || 0, "personnel");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const avecCompte = ["frais", "pilotage"].some((m) => site.modules.includes(m) && estVendu(u.vendus, m));
  const [{ profils }, salaries, variables, heures, missions, a, compte] = await Promise.all([
    referentielsGestion(),
    db.salarie.findMany({ where: { siteId: site.id }, include: { profil: { include: { lignes: true } } }, orderBy: [{ sortieLe: "desc" }, { nom: "asc" }] }),
    db.variablePaie.findMany({ where: { siteId: site.id, mois }, include: { salarie: true }, orderBy: { id: "asc" } }),
    db.heuresSalarie.findMany({ where: { siteId: site.id, mois } }),
    db.missionInterim.findMany({ where: { siteId: site.id, mois }, include: { depense: { include: { envoi: { select: { statut: true } } } } }, orderBy: [{ debut: "asc" }, { id: "asc" }] }),
    analyseSite(site.id, mois, mois),
    avecCompte ? compteDuMois(site, mois) : null,
  ]);
  const paie = a.paies[0], nomMois = libelleMois(mois).toLowerCase();
  const b = `/gestion/${site.id}`, page = `${b}/personnel?mois=${mois}`;
  const anciennes = variables.filter((v) => v.interim), elements = variables.filter((v) => !v.interim);
  const presents = salaries.filter((s) => paie.lignes.some((l) => l.id === s.id));
  const ONGLETS = [
    { cle: "salaries", titre: "Salariés", nombre: presents.length }, { cle: "interim", titre: "Intérimaires", nombre: missions.length },
    { cle: "variables", titre: "Primes", nombre: elements.length }, { cle: "factures", titre: "Factures" }, { cle: "cessions", titre: "Cessions" }, { cle: "etp", titre: "ETP" },
  ];
  const onglet = ONGLETS.find((o) => o.cle === sp.onglet)?.cle ?? "salaries";
  const Caches = ({ id }: { id?: number }) => <><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} />{id !== undefined && <input type="hidden" name="id" value={id} />}</>;
  const ventes = compte?.postes[0].fdm ?? a.ventesHT;
  const interimN1 = compte?.postes.find((p) => p.code === "PERSONNEL")?.lignes.find((l) => l.libelle === "Intérim")?.n1 ?? null;

  const contenu = (
    <>
      <div className="gs-kpis cm-kpis">
        <Kpi titre="Masse salariale" valeur={euros(paie.cout)} detail={ventes ? `${pct((paie.cout / ventes) * 100)} des ventes` : undefined} />
        <Kpi titre="dont intérim" valeur={euros(paie.interim)} detail={interimN1 === null ? `${pct(paie.cout ? (paie.interim / paie.cout) * 100 : null)} du personnel` : `N-1 : ${euros(-interimN1)}`} />
        <Kpi titre="ETP" valeur={nb(paie.etp + paie.etpInterim, 1)} detail={`${nb(paie.etp)} salariés + ${nb(paie.etpInterim)} intérim`} />
        <Kpi titre="Repas par ETP" valeur={a.repasParEtp === null ? "—" : nb(a.repasParEtp, 0)} detail="sur le mois" />
      </div>
      <nav className="onglets" aria-label="Personnel">
        {ONGLETS.map((o) => <Link key={o.cle} href={`${page}&onglet=${o.cle}`} className={`onglet${o.cle === onglet ? " actif" : ""}`} aria-current={o.cle === onglet ? "page" : undefined}>{o.titre}{o.nombre !== undefined && <span className="compte">{o.nombre}</span>}</Link>)}
      </nav>
      {onglet === "salaries" && <Salaries />}
      {onglet === "interim" && <Interim />}
      {onglet === "variables" && <Variables />}
      {onglet === "factures" && <DetailFrais siteId={site.id} mois={mois} groupe="PERSONNEL" modifiable />}
      {onglet === "cessions" && <><ListeCessions siteId={site.id} mois={mois} poste="PERSONNEL" ouvert={(m) => m === "personnel"} /><p><Link className="bouton second" href={`${b}/cessions?mois=${mois}&poste=PERSONNEL`}>Envoyer une cession</Link></p></>}
      {onglet === "etp" && <Etp />}
    </>
  );
  return (
    <div className="cm">
      <div className="entete-page">
        <div><h2>Personnel et masse salariale</h2><p className="sous">{site.nom} · {libelleMois(mois)}</p></div>
        <div className="ligne no-print" style={{ margin: 0 }}>
          {onglet === "factures" && <Link className="bouton second" href={`${b}/compte/provision?mois=${mois}&poste=PERSONNEL`}>Ajouter une provision</Link>}
          {(onglet === "interim" || onglet === "factures") && <Link className="bouton" href={`${b}/compte/facture?mois=${mois}&poste=PERSONNEL`}>{onglet === "interim" ? "Ajouter une facture d'intérim" : "Ajouter une facture"}</Link>}
        </div>
      </div>
      {sp.ok && OK[sp.ok] && <div className="ok">{OK[sp.ok]}</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {compte ? (
        <div className="cm-colonnes"><PanneauCompte siteId={site.id} c={compte} mois={mois} poste="PERSONNEL" base={`${b}/compte`} /><section className="cm-detail"><Verrou siteId={site.id} mois={mois}>{contenu}</Verrou></section></div>
      ) : <><SelecteurMois mois={mois} base={`${b}/personnel`} /><section className="cm-detail"><Verrou siteId={site.id} mois={mois}>{contenu}</Verrou></section></>}
    </div>
  );

  function Salaries() {
    const enModif = salaries.find((s) => s.id === Number(sp.modifier));
    const lignes = salaries.map((s) => ({ s, l: paie.lignes.find((x) => x.id === s.id), h: heures.find((x) => x.salarieId === s.id)?.heures ?? null }));
    const prevues = (l: { etpMois: number }) => l.etpMois * HEURES_TEMPS_PLEIN;
    const salaires = paie.brut + paie.charges - paie.primes - paie.autresVariables;
    const parts = [["Salaires chargés", salaires], ["Primes chargées", paie.primes], ["Heures sup. et variables", paie.autresVariables], ["Intérim", paie.interim], ...paie.autres].filter(([, v]) => (v as number) > 0) as [string, number][];
    return (
      <>
        {/* Formulaire hors du tableau : les lignes ont leur propre bouton « Supprimer » */}
        <form id="heures" action={enregistrerHeures}><Caches /></form>
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Salarié</th><th className="n">ETP</th><th className="n">H. prévues</th><th className="n">H. réelles</th><th className="n">Brut</th><th className="n">Coût chargé</th><th></th></tr></thead>
          <tbody>
            {lignes.map(({ s, l, h }) => {
              const ecart = l && h !== null ? h - prevues(l) : 0;
              return (
                <tr key={s.id} className={l ? "" : "inactif"}>
                  <td><strong>{s.nom}</strong><small>{s.poste}{s.sortieLe && ` · sorti le ${versISO(s.sortieLe).split("-").reverse().join("/")}`}</small><small>{s.contrat} · {s.contrat === CONTRAT_INTERIM ? "sans charges" : s.profil.nom.toLowerCase()}</small></td>
                  <td className="n">{nb(s.etp)}{l && l.presence < 1 && <small>{Math.round(l.presence * 100)} % du mois</small>}</td>
                  <td className="n">{l ? nb(prevues(l)) : "—"}</td>
                  <td className="n">{l ? <><input form="heures" name={`heures_${s.id}`} inputMode="decimal" className="cm-saisie" defaultValue={saisie(h)} key={h} aria-label={`Heures réelles de ${s.nom}`} />{Math.abs(ecart) >= 0.01 && <small className="depasse">{ecart > 0 ? "+" : ""}{nb(ecart)} h</small>}</> : "—"}</td>
                  <td className="n">{l ? euros(l.brut, 2) : "—"}</td><td className="n"><strong>{l ? euros(l.cout, 2) : "—"}</strong></td>
                  <td><div className="cm-actions"><Link href={`${page}&modifier=${s.id}#salarie`}>Modifier</Link><form action={supprimerSalarie}><Caches id={s.id} /><button className="lien-bouton danger">Supprimer</button></form></div></td>
                </tr>
              );
            })}
            {!salaries.length && <tr><td colSpan={7} className="muted">Aucun salarié enregistré.</td></tr>}
          </tbody>
          {salaries.length > 0 && <tfoot><tr><td>Total</td><td className="n">{nb(paie.etp)}</td><td className="n">{nb(paie.lignes.reduce((t, l) => t + prevues(l), 0))}</td><td className="n">{heures.length ? nb(heures.reduce((t, h) => t + h.heures, 0)) : ""}</td><td className="n">{euros(paie.lignes.reduce((t, l) => t + l.brut, 0), 2)}</td><td className="n">{euros(paie.lignes.reduce((t, l) => t + l.cout, 0), 2)}</td><td></td></tr></tfoot>}
        </table></div>
        {presents.length > 0 && <div className="ligne"><button form="heures" className="second">Enregistrer les heures</button><span className="muted">Elles servent au suivi et ne changent pas le salaire. Des heures supplémentaires payées se saisissent dans l&apos;onglet Primes.</span></div>}
        <FormSalarie s={enModif} />
        {parts.length > 0 && (
          <div className="carte">
            <h3>D&apos;où vient la masse salariale</h3>
            <div className="cm-pile" aria-hidden="true">{parts.map(([nom, v], i) => <i key={nom} className={`cm-part-${i}`} style={{ flexGrow: v }} />)}</div>
            <div className="cm-parts">{parts.map(([nom, v], i) => <span key={nom}><i className={`cm-part-${i}`} />{nom} <strong>{euros(v)}</strong></span>)}</div>
          </div>
        )}
        <ImportPaie key={`import-${mois}-${sp.ok ?? ""}`} siteId={site.id} mois={mois} nomMois={nomMois} salaries={salaries.filter((s) => s.contrat !== CONTRAT_INTERIM).map((s) => ({ id: s.id, nom: s.nom, brut: paie.lignes.find((l) => l.id === s.id)?.brut ?? null }))} />
        <form action={enregistrerPaieReelle} className="carte" key={`${mois}-${paie.reelle?.brut}-${paie.reelle?.charges}`}>
          <h3>Total du journal de paie de {nomMois}</h3>
          <Caches />
          <p className="muted">{paie.reelle ? "Ces totaux remplacent le calcul de l'application et remplissent la colonne Compte. Videz les deux cases pour revenir au calcul." : "Une fois la paie faite, importez le journal ou reportez ses totaux : ils remplacent le calcul de l'application et remplissent la colonne Compte."} L&apos;intérim n&apos;en fait pas partie.</p>
          <div className="ligne" style={{ margin: 0 }}>
            <label className="champ">Total brut<input name="brut" inputMode="decimal" className="moyen" defaultValue={saisie(paie.reelle?.brut)} /></label>
            <label className="champ">Charges patronales<input name="charges" inputMode="decimal" className="moyen" defaultValue={saisie(paie.reelle?.charges)} /></label>
            <button className="second">Enregistrer</button>
          </div>
        </form>
      </>
    );
  }

  function FormSalarie({ s }: { s?: (typeof salaries)[number] }) {
    return (
      <details className="carte" id="salarie" open={!!s || !salaries.length} key={s?.id ?? 0}>
        <summary>{s ? `Modifier ${s.nom}` : "Ajouter un salarié"}</summary>
        <form action={enregistrerSalarie}>
          <Caches /><input type="hidden" name="id" value={s?.id ?? ""} />
          <div className="ligne">
            <label className="champ">Nom<input name="nom" defaultValue={s?.nom} required /></label>
            <label className="champ">Poste<input name="poste" defaultValue={s?.poste ?? ""} placeholder="Cuisinier, agent de restauration…" /></label>
            <label className="champ">Contrat<select name="contrat" defaultValue={s?.contrat ?? "CDI"}>{[...CONTRATS, ...(s?.contrat === CONTRAT_INTERIM ? [CONTRAT_INTERIM] : [])].map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="champ">Profil de charges<select name="profilId" defaultValue={s?.profilId ?? profils[0]?.id}>{profils.map((p) => <option key={p.id} value={p.id}>{p.nom} ({pct(tauxPatronal(p))})</option>)}</select></label>
          </div>
          <div className="ligne">
            <label className="champ">Temps de travail (ETP)<input name="etp" inputMode="decimal" defaultValue={saisie(s?.etp ?? 1)} className="petit" /></label>
            <label className="champ">Salaire brut mensuel (€)<input name="salaireBrut" inputMode="decimal" defaultValue={saisie(s?.salaireBrut)} required className="moyen" /></label>
            <label className="champ">Entrée<input type="date" name="entreeLe" defaultValue={s ? versISO(s.entreeLe) : ""} required /></label>
            <label className="champ">Sortie<input type="date" name="sortieLe" defaultValue={s?.sortieLe ? versISO(s.sortieLe) : ""} /></label>
            <button>{s ? "Enregistrer" : "Ajouter"}</button>
          </div>
          <p className="muted">Le salaire brut est le salaire mensuel réellement versé (déjà proratisé si temps partiel). Les entrées et sorties en cours de mois sont proratisées.</p>
        </form>
      </details>
    );
  }

  function Interim() {
    const enModif = missions.find((m) => m.id === Number(sp.mission) && m.depenseId === null);
    const ecarts = missions.filter((m) => m.depenseId !== null && ecartATraiter(m));
    const sansFacture = missions.filter((m) => m.depenseId === null), h = missions.reduce((t, m) => t + heuresMission(m), 0), total = missions.reduce((t, m) => t + montantMission(m), 0);
    const etat = (m: (typeof missions)[number]) => {
      if (m.depenseId === null) return versISO(m.fin) < aujourdhuiISO() ? ["En attente", "orange"] : ["Provision", "violet"];
      if (ecartATraiter(m)) return ["Écart à traiter", "orange"];
      const statut = m.depense?.envoi?.statut;
      return statut === "CONTROLE" ? ["Contrôlée", COULEUR_ENVOI[statut]] : ["Facturée", "bleu"];
    };
    return (
      <>
        <div className="gs-kpis cm-kpis">
          <Kpi titre="Facturé" valeur={euros(paie.interimFacture, 2)} />
          <Kpi titre="En provision" valeur={euros(paie.interimProvision, 2)} detail={sansFacture.length ? `${sansFacture.length} mission${sansFacture.length > 1 ? "s" : ""} sans facture` : undefined} />
          <Kpi titre="Coût horaire moyen" valeur={h ? euros(total / h, 2) : "—"} detail={h ? `${nb(h)} heures` : undefined} />
        </div>
        {ecarts.map((m) => {
          const e = ecartMission(m);
          return (
            <div key={m.id} className="alerte cm-ecart">
              <div><strong>{nb(Math.abs(e))} h facturée{Math.abs(e) >= 2 ? "s" : ""} en {e > 0 ? "plus" : "moins"} pour {m.nom}</strong><br />{m.agence} a compté {nb(heuresMission(m))} h, contre {nb(m.heuresPrevues)} h prévues : {euros(Math.abs(e) * m.tauxHT, 2)} d&apos;écart. Sinon, demandez un avoir à l&apos;agence et saisissez-le comme une facture au montant négatif.</div>
              <form action={accepterEcart}><Caches id={m.id} /><button className="second">Accepter l&apos;écart</button></form>
            </div>
          );
        })}
        <div className="tableau"><table className="table-gestion cm-interim">
          <thead><tr><th>Intérimaire</th><th>Agence</th><th>Dates</th><th className="n">Prévu</th><th className="n">Facturé</th><th className="n">Montant HT</th><th>État</th></tr></thead>
          <tbody>
            {missions.map((m) => {
              const [texte, couleur] = etat(m), e = ecartMission(m);
              return (
                <tr key={m.id}><td><strong>{m.nom}</strong>{m.poste && <small>{m.poste}</small>}</td><td>{m.agence}{m.motif && <small>{m.motif}</small>}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{jour(m.debut)}{versISO(m.debut) !== versISO(m.fin) && ` au ${jour(m.fin)}`}</td><td className="n">{nb(m.heuresPrevues)} h</td>
                  <td className="n">{m.depenseId === null ? "—" : <>{nb(heuresMission(m))} h{e !== 0 && <small className={m.ecartAccepte ? "" : "depasse"}>{e > 0 ? "+" : ""}{nb(e)} h</small>}</>}</td>
                  <td className="n"><strong>{euros(montantMission(m), 2)}</strong><small>{euros(m.tauxHT, 2)} / h</small></td>
                  <td><span className={`badge ${couleur}`}>{texte}</span>{m.depenseId === null ? <div className="cm-actions"><Link href={`${b}/compte/facture?mois=${mois}&mission=${m.id}`}>Facture reçue</Link><Link href={`${page}&onglet=interim&mission=${m.id}#mission`}>Modifier</Link><form action={supprimerMission}><Caches id={m.id} /><button className="lien-bouton danger">Supprimer</button></form></div>
                    : m.depense?.pieceId ? <a href={`/pieces/${m.depense.pieceId}`} target="_blank" rel="noreferrer">{m.depense.numeroFacture ?? "Ouvrir"}</a> : <small>{m.depense?.numeroFacture}</small>}</td></tr>
              );
            })}
            {anciennes.map((v) => <tr key={`v${v.id}`}><td>{v.libelle}</td><td colSpan={4} className="muted">Montant saisi sans mission</td><td className="n"><strong>{euros(v.montantBrut, 2)}</strong></td><td><div className="cm-actions"><form action={supprimerVariablePaie}><Caches id={v.id} /><button className="lien-bouton danger">Supprimer</button></form></div></td></tr>)}
            {!missions.length && !anciennes.length && <tr><td colSpan={7} className="muted">Aucune mission en {nomMois}.</td></tr>}
          </tbody>
          {missions.length > 0 && <tfoot><tr><td colSpan={3}>Total des missions</td><td className="n">{nb(missions.reduce((t, m) => t + m.heuresPrevues, 0))} h</td><td></td><td className="n">{euros(total, 2)}</td><td></td></tr></tfoot>}
        </table></div>
        <details className="carte" id="mission" open={!!enModif || !missions.length} key={`${enModif?.id ?? 0}-${missions.length}`}>
          <summary>{enModif ? `Modifier la mission de ${enModif.nom}` : "Ajouter une mission"}</summary>
          <form action={enregistrerMission}>
            <Caches /><input type="hidden" name="id" value={enModif?.id ?? ""} />
            <div className="ligne">
              <label className="champ">Intérimaire<input name="nom" required defaultValue={enModif?.nom} /></label>
              <label className="champ">Poste<input name="poste" defaultValue={enModif?.poste ?? ""} placeholder="Cuisinier, plongeur…" /></label>
              <label className="champ">Agence<input name="agence" required defaultValue={enModif?.agence} list="agences" /></label>
              <label className="champ">Motif<input name="motif" defaultValue={enModif?.motif ?? ""} list="motifs" /></label>
            </div>
            <datalist id="agences">{[...new Set(missions.map((m) => m.agence))].map((x) => <option key={x} value={x} />)}</datalist>
            <datalist id="motifs"><option value="Surcroît d'activité" /><option value="Remplacement d'un salarié absent" /><option value="Congés" /></datalist>
            <div className="ligne">
              <label className="champ">Du<input type="date" name="debut" required defaultValue={enModif ? versISO(enModif.debut) : ""} /></label>
              <label className="champ">Au<input type="date" name="fin" required defaultValue={enModif ? versISO(enModif.fin) : ""} /></label>
              <label className="champ">Heures prévues<input name="heuresPrevues" inputMode="decimal" required className="petit" defaultValue={saisie(enModif?.heuresPrevues)} /></label>
              <label className="champ">Taux horaire HT de l&apos;agence<input name="tauxHT" inputMode="decimal" required className="moyen" defaultValue={saisie(enModif?.tauxHT)} /></label>
              <button>{enModif ? "Enregistrer" : "Ajouter"}</button>
            </div>
            <p className="muted">La mission compte pour heures prévues × taux jusqu&apos;à la facture, sans charges patronales. À cheval sur deux mois, elle est partagée entre les deux.</p>
          </form>
        </details>
      </>
    );
  }

  function Variables() {
    return (
      <>
        <form action={ajouterVariablePaie} className="carte ligne">
          <Caches />
          <label className="champ">Type<select name="nature">{Object.entries(NATURES).map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></label>
          <label className="champ">Salarié<select name="salarieId"><option value="">Non rattaché (remplaçant…)</option>{presents.map((s) => <option key={s.id} value={s.id}>{s.nom}</option>)}</select></label>
          <label className="champ large">Libellé<input name="libelle" required placeholder="Prime de fin d'année, 6 h à 25 %…" /></label>
          <label className="champ">Montant brut (€)<input name="montantBrut" inputMode="decimal" required className="moyen" /></label>
          <button>Ajouter</button>
        </form>
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Type</th><th>Salarié</th><th>Libellé</th><th className="n">Montant brut</th><th></th></tr></thead>
          <tbody>{elements.map((v) => (
            <tr key={v.id}><td><span className={`badge ${v.nature === "PRIME" ? "violet" : "gris"}`}>{NATURES[v.nature] ?? NATURES.AUTRE}</span></td><td>{v.salarie?.nom ?? "Non rattaché"}</td><td>{v.libelle}</td><td className="n">{euros(v.montantBrut, 2)}</td>
              <td><div className="cm-actions"><form action={supprimerVariablePaie}><Caches id={v.id} /><button className="lien-bouton danger">Supprimer</button></form></div></td></tr>
          ))}{!elements.length && <tr><td colSpan={5} className="muted">Aucune prime ni variable en {nomMois}.</td></tr>}</tbody>
          {elements.length > 0 && <tfoot><tr><td colSpan={3}>Coût avec les charges patronales</td><td className="n">{euros(paie.primes + paie.autresVariables, 2)}</td><td></td></tr></tfoot>}
        </table></div>
      </>
    );
  }

  async function Etp() {
    const liste = listeMois(moisSuivant(mois, -11), mois);
    const [analyses, reelles] = await Promise.all([
      Promise.all(liste.map((m) => analyseSite(site.id, m, m))),
      db.heuresSalarie.groupBy({ by: ["mois"], where: { siteId: site.id, mois: { in: liste } }, _sum: { heures: true } }),
    ]);
    const lignes = analyses.map((x) => ({ m: x.mois[0], x, reelles: reelles.find((r) => r.mois === x.mois[0])?._sum.heures ?? null })).filter(({ x, reelles: h }) => x.repas || x.etpInterim || h !== null).reverse();
    return (
      <>
        <div className="tableau"><table className="table-gestion">
          <thead><tr><th>Mois</th><th className="n">Salariés</th><th className="n">Intérim</th><th className="n">ETP</th><th className="n">H. réelles</th><th className="n">Repas</th><th className="n">Repas / ETP</th><th className="n">Coût / repas</th></tr></thead>
          <tbody>
            {lignes.map(({ m, x, reelles }) => <tr key={m}><td><Link href={`${b}/personnel?mois=${m}&onglet=etp`}>{libelleMois(m)}</Link></td><td className="n">{nb(x.etp - x.etpInterim)}</td><td className="n">{nb(x.etpInterim)}</td><td className="n"><strong>{nb(x.etp)}</strong></td><td className="n">{reelles === null ? "—" : nb(reelles)}</td><td className="n">{nb(x.repas, 0)}</td><td className="n">{x.repasParEtp === null ? "—" : nb(x.repasParEtp, 0)}</td><td className="n">{x.personnelRepas === null ? "—" : euros(x.personnelRepas, 2)}</td></tr>)}
            {!lignes.length && <tr><td colSpan={8} className="muted">Aucune donnée sur les douze derniers mois.</td></tr>}
          </tbody>
        </table></div>
        <p className="muted">Les heures réelles sont celles des salariés. Le coût par repas est celui du personnel. Un ETP intérim correspond à {nb(HEURES_TEMPS_PLEIN)} heures de mission dans le mois, soit 35 h par semaine.</p>
      </>
    );
  }
}
