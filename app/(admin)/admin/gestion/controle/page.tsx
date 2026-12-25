import Link from "next/link";
import type { SiteGestion } from "@prisma/client";
import { exigerSiege } from "@/lib/auth";
import { db } from "@/lib/db";
import { controlerCompte } from "@/lib/actions-cloture";
import { compteDuMois, mouvementsDuMois, rubriquesFrais } from "@/lib/compte";
import { ACTIVITE, cleControle, lignesAControler, POSTES_COMPTE, type LigneCompte } from "@/lib/compte-calcul";
import { euros, libelleMois, moisCourant, moisSuivant, moisValide } from "@/lib/gestion";
import EtapesMois from "@/components/siege/EtapesMois";
import SelecteurMois from "@/components/gestion/SelecteurMois";

export const dynamic = "force-dynamic";
const quand = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" });

/** Contrôle du siège : ce qui entre dans la colonne Compte, ligne par ligne. */
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; site?: string; ok?: string; erreur?: string }> }) {
  const { u, sites: permis } = await exigerSiege("siege_controle");
  const sp = await searchParams;
  const mois = sp.mois ? moisValide(sp.mois) : moisSuivant(moisCourant(), -1);
  const sites = await db.siteGestion.findMany({ where: { actif: true, ...(permis ? { id: { in: permis } } : {}), OR: [{ modules: { has: "frais" } }, { modules: { has: "pilotage" } }] }, orderBy: { code: "asc" } });
  const site = sites.find((s) => s.id === Number(sp.site)) ?? (sites.length === 1 ? sites[0] : null);
  const base = "/admin/gestion/controle";
  return (
    <>
      <EtapesMois u={u} ici="controle" mois={mois} />
      <h2>Contrôle des comptes{site ? ` · ${site.nom}` : ""}</h2>
      <p className="sous">Un montant entre dans la colonne Compte du site quand vous l&apos;avez contrôlé. S&apos;il change ensuite, il revient ici.</p>
      <SelecteurMois mois={mois} base={base} extra={site ? `&site=${site.id}` : ""} />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {site ? <Detail site={site} mois={mois} retour={sites.length > 1 ? `${base}?mois=${mois}` : null} /> : <Sites sites={sites} mois={mois} />}
    </>
  );
}

async function Sites({ sites, mois }: { sites: SiteGestion[]; mois: string }) {
  const lignes = await Promise.all(sites.map(async (s) => ({ s, c: await compteDuMois(s, mois) })));
  return (
    <div className="tableau"><table className="table-gestion">
      <thead><tr><th>Site</th><th>État</th><th className="n">Résultat FDM</th><th className="n">Résultat Compte</th><th></th></tr></thead>
      <tbody>
        {lignes.map(({ s, c }) => (
          <tr key={s.id}><td><strong>{s.nom}</strong><div className="muted">{s.code}</div></td>
            <td>{c.aControler ? <span className="badge orange">{c.aControler} ligne{c.aControler > 1 ? "s" : ""} à contrôler</span> : c.complet ? <span className="badge vert">Tout est contrôlé</span> : <span className="badge gris">Factures en attente</span>}</td>
            <td className="n">{euros(c.resultat.fdm)}</td><td className="n">{c.complet ? euros(c.resultat.compte ?? 0) : "partiel"}</td>
            <td><Link className="bouton second" href={`/admin/gestion/controle?mois=${mois}&site=${s.id}`}>Ouvrir</Link></td></tr>
        ))}
        {!lignes.length && <tr><td colSpan={5} className="muted">Aucun site avec un compte du mois.</td></tr>}
      </tbody>
    </table></div>
  );
}

async function Detail({ site, mois, retour }: { site: SiteGestion; mois: string; retour: string | null }) {
  const [cloture, controles, { groupeDe }] = await Promise.all([
    db.clotureMois.findUnique({ where: { siteId_mois: { siteId: site.id, mois } } }), db.controleCompte.findMany({ where: { siteId: site.id, mois } }), rubriquesFrais(),
  ]);
  if (cloture?.statut === "CLOTURE") return <div className="alerte">{libelleMois(mois)} est clôturé : ses chiffres sont figés. <Link href={`/admin/gestion/cloture?mois=${mois}`}>Clôture des mois</Link></div>;
  const m = await mouvementsDuMois(site, mois, groupeDe), reste = lignesAControler(m);
  const parties = [{ code: ACTIVITE, libelle: "Activité", lignes: m.activite ?? [] }, ...POSTES_COMPTE.map((p) => ({ ...p, lignes: m.postes[p.code] }))]
    .map((p) => ({ ...p, lignes: p.lignes.filter((l) => l.fdm || l.compte) })).filter((p) => p.lignes.length);
  const affiche = (poste: string, v: number) => (poste === ACTIVITE ? v.toLocaleString("fr-FR", { maximumFractionDigits: 0 }) : euros(v, 2));
  const etat = (poste: string, l: LigneCompte) => {
    const c = controles.find((x) => cleControle(x.poste, x.libelle) === cleControle(poste, l.libelle));
    return (
      <>
        {l.controle && c && <span className="badge vert">Contrôlée le {quand.format(c.le)} par {c.par}</span>}
        {!!l.aControler && !l.controle && <><span className="badge orange">À contrôler</span>{c && <div className="muted">modifiée : {affiche(poste, c.montant)} lors du contrôle</div>}</>}
        {!!l.enAttente && <div><Link href={`/admin/gestion/envois?mois=${mois}`}>{euros(Math.abs(l.enAttente), 2)} de factures à contrôler par décade</Link></div>}
        {!l.aControler && !l.enAttente && <span className="badge vert">Factures contrôlées</span>}
      </>
    );
  };
  return (
    <form action={controlerCompte}>
      <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} />
      {reste.map((l) => <input key={cleControle(l.poste, l.libelle)} type="hidden" name="vu" value={`${l.poste}|${l.montant}|${l.libelle}`} />)}
      <div className="carte ligne">
        <strong>{reste.length ? `${reste.length} ligne${reste.length > 1 ? "s" : ""} à contrôler` : "Toutes les lignes sont contrôlées"}</strong>
        <span style={{ flex: 1 }} />
        {retour && <Link href={retour}>Tous les sites</Link>}
        <Link href={`/gestion/ouvrir?code=${encodeURIComponent(site.code)}&suite=${encodeURIComponent(`/gestion/${site.id}/compte?mois=${mois}`)}`}>Voir le compte du site</Link>
        {reste.length > 0 && <button name="decision" value="CONTROLER">Tout contrôler</button>}
      </div>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Ligne</th><th className="n">FDM</th><th className="n">Compte</th><th>Contrôle</th><th></th></tr></thead>
        {parties.map((p) => {
          const aFaire = reste.filter((l) => l.poste === p.code).length;
          return (
            <tbody key={p.code}>
              <tr className="fort"><td colSpan={4}>{p.libelle}</td><td>{aFaire > 1 && <button className="second" name="decision" value={`CONTROLER|${p.code}`}>Contrôler les {aFaire} lignes</button>}</td></tr>
              {p.lignes.map((l) => (
                <tr key={l.libelle}><td>{l.libelle}{l.note && <div className="muted">{l.note}</div>}</td><td className="n">{affiche(p.code, l.fdm)}</td><td className="n">{l.compte === null ? "—" : affiche(p.code, l.compte)}</td><td>{etat(p.code, l)}</td>
                  <td>{!!l.aControler && (l.controle ? <button className="second" name="decision" value={`ANNULER|${p.code}|${l.libelle}`}>Annuler</button> : <button name="decision" value={`CONTROLER|${p.code}|${l.libelle}`} aria-label={`Contrôler ${l.libelle}`}>Contrôler</button>)}</td></tr>
              ))}
            </tbody>
          );
        })}
      </table></div>
      {!parties.length && <p className="muted">Aucune saisie ce mois-ci.</p>}
    </form>
  );
}
