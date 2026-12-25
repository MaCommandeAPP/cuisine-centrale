import { exigerSiege } from "@/lib/auth";
import { db } from "@/lib/db";
import { euros, libelleMois, moisValide } from "@/lib/gestion";
import { COULEUR_CESSION, LIBELLE_CESSION, postesCession } from "@/lib/cessions";
import { creerCessionsSiege, retirerCession } from "@/lib/actions-cessions";
import EtapesMois from "@/components/siege/EtapesMois";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import ChoixPosteCession from "@/components/gestion/ChoixPosteCession";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const { u, sites: permis } = await exigerSiege("siege_cessions");
  const sp = await searchParams, mois = moisValide(sp.mois);
  const [postes, sites, cessions] = await Promise.all([
    postesCession(),
    db.siteGestion.findMany({ where: { actif: true, ...(permis ? { id: { in: permis } } : {}), modules: { isEmpty: false } }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }),
    db.cession.findMany({ where: { mois, ...(permis ? { OR: [{ deSiteId: { in: permis } }, { versSiteId: { in: permis } }] } : {}) }, include: { deSite: { select: { code: true } }, versSite: { select: { code: true } } }, orderBy: { id: "desc" } }),
  ]);
  return (
    <>
      <EtapesMois u={u} ici="cessions" mois={mois} />
      <h2>Cessions entre sites et frais du siège</h2>
      <p className="sous">Répartissez une charge du siège entre les sites, et suivez les cessions qu&apos;ils se font. Chaque site accepte ou refuse ce qu&apos;il reçoit.</p>
      <SelecteurMois mois={mois} base="/admin/gestion/cessions" />
      {sp.ok && <div className="ok">{Number(sp.ok) > 1 ? `${sp.ok} cessions envoyées.` : "Cession envoyée."}</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={creerCessionsSiege} className="carte" key={cessions.length}>
        <h3 style={{ marginTop: 0 }}>Répartir une charge du siège en {libelleMois(mois).toLowerCase()}</h3>
        <input type="hidden" name="mois" value={mois} />
        <div className="ligne">
          <label className="champ">Rubrique<ChoixPosteCession postes={postes} defaut="FRAIS|Télécoms et informatique" /></label>
          <label className="champ large">Description<input name="description" required placeholder="Licences logicielles, lignes mobiles…" /></label>
        </div>
        <div className="cm-repartir">{sites.map((s) => <label key={s.id}><span><strong>{s.code}</strong> {s.nom}</span><input name={`montant_${s.id}`} inputMode="decimal" placeholder="Montant HT" /></label>)}</div>
        <button>Envoyer aux sites</button>
      </form>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>De</th><th>Vers</th><th>Rubrique</th><th>Description</th><th className="n">HT</th><th>État</th><th></th></tr></thead>
        <tbody>
          {cessions.map((c) => (
            <tr key={c.id}><td><strong>{c.deSite?.code ?? "Siège"}</strong></td><td><strong>{c.versSite.code}</strong></td><td>{c.categorie}</td><td>{c.description}</td><td className="n">{euros(c.montantHT, 2)}</td>
              <td><span className={`badge ${COULEUR_CESSION[c.statut]}`}>{LIBELLE_CESSION[c.statut]}</span>{c.motif && <div className="muted">{c.motif}</div>}</td>
              <td>{c.deSiteId === null && c.statut !== "ACCEPTEE" && <form action={retirerCession}><input type="hidden" name="cessionId" value={c.id} /><button className="lien-bouton danger">Retirer</button></form>}</td></tr>
          ))}
          {!cessions.length && <tr><td colSpan={7} className="muted">Aucune cession en {libelleMois(mois).toLowerCase()}.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
