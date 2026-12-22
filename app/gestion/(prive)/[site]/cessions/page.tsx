import Link from "next/link";
import { db } from "@/lib/db";
import { libelleMois, moisValide } from "@/lib/gestion";
import { exigerCession, postesCession } from "@/lib/cessions";
import { creerCession } from "@/lib/actions-cessions";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import ChoixPosteCession from "@/components/gestion/ChoixPosteCession";
import ListeCessions from "@/components/gestion/ListeCessions";
import Verrou from "@/components/gestion/Verrou";

export const dynamic = "force-dynamic";
const OK: Record<string, string> = {
  envoyee: "Cession envoyée. Elle comptera dans les deux comptes quand l'autre site l'aura acceptée.",
  acceptee: "Cession acceptée : les deux comptes sont à jour.", refusee: "Cession refusée : elle ne compte dans aucun compte.",
};

export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string; poste?: string; ok?: string; erreur?: string }> }) {
  const { site, ouvert } = await exigerCession(Number((await params).site) || 0);
  const sp = await searchParams;
  const mois = moisValide(sp.mois), b = `/gestion/${site.id}/cessions`;
  const [tous, sites, autresMois] = await Promise.all([
    postesCession(),
    db.siteGestion.findMany({ where: { actif: true, id: { not: site.id } }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }),
    db.cession.groupBy({ by: ["mois"], where: { versSiteId: site.id, statut: "PROPOSEE", mois: { not: mois } }, _count: true, orderBy: { mois: "asc" } }),
  ]);
  const postes = tous.filter((p) => ouvert(p.module));
  return (
    <div className="cm">
      <h2>Cessions entre sites</h2>
      <p className="sous">Marchandise, personnel ou frais transmis à un autre site, au prix coûtant. La charge baisse chez celui qui envoie et augmente chez celui qui reçoit, du même montant.</p>
      <SelecteurMois mois={mois} base={b} />
      {sp.ok && OK[sp.ok] && <div className="ok">{OK[sp.ok]}</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {autresMois.length > 0 && <div className="alerte"><span>Aussi à accepter ou à refuser : {autresMois.map((x, i) => <span key={x.mois}>{i > 0 && ", "}<Link href={`${b}?mois=${x.mois}`}>{libelleMois(x.mois).toLowerCase()} ({x._count})</Link></span>)}.</span></div>}
      <Verrou siteId={site.id} mois={mois} compte>
        <section className="cm-detail"><ListeCessions siteId={site.id} mois={mois} ouvert={ouvert} titre={`Cessions de ${libelleMois(mois).toLowerCase()}`} /></section>
        {sites.length > 0 ? (
          <form action={creerCession} className="carte" key={sp.ok ?? ""}>
            <h3 style={{ marginTop: 0 }}>Envoyer une cession</h3>
            <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} />
            <div className="ligne">
              <label className="champ">Site qui reçoit<select name="versSiteId" required defaultValue=""><option value="" disabled>Choisir…</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}</select></label>
              <label className="champ">Rubrique<ChoixPosteCession postes={postes} defaut={postes.find((p) => (sp.poste === "DENREES" ? p.nature === "DENREES" : sp.poste === "PERSONNEL" ? p.module === "personnel" : false))?.valeur} /></label>
              <label className="champ large">Description<input name="description" required placeholder="Sauté de dinde 12 kg, plongeur 14 h…" /></label>
              <label className="champ">Montant HT<input name="montantHT" inputMode="decimal" required className="moyen" /></label>
              <button>Envoyer</button>
            </div>
            <p className="muted" style={{ margin: 0 }}>Une cession acceptée ne se retire plus. En cas d&apos;erreur, l&apos;autre site vous en renvoie une du même montant.</p>
          </form>
        ) : <p className="muted">Il n&apos;y a pas d&apos;autre site à qui envoyer une cession.</p>}
      </Verrou>
    </div>
  );
}
