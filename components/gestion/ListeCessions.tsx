import { db } from "@/lib/db";
import { euros } from "@/lib/gestion";
import { moduleDuGroupe, rubriquesFrais } from "@/lib/compte";
import { montantCession } from "@/lib/compte-calcul";
import { COULEUR_CESSION, LIBELLE_CESSION } from "@/lib/cessions";
import { repondreCession, retirerCession } from "@/lib/actions-cessions";

const jour = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" });

/** Cessions d'un site pour un mois : toutes, ou celles d'une ligne du compte. `ouvert` dit les modules que la personne peut voir. */
export default async function ListeCessions({ siteId, mois, poste, ouvert, titre = "Cessions", masquerVide }: { siteId: number; mois: string; poste?: string; ouvert: (module: string) => boolean; titre?: string; masquerVide?: boolean }) {
  const [toutes, { groupeDe }] = await Promise.all([
    db.cession.findMany({ where: { mois, OR: [{ deSiteId: siteId }, { versSiteId: siteId }] }, include: { deSite: { select: { code: true, nom: true } }, versSite: { select: { code: true, nom: true } } }, orderBy: { id: "asc" } }),
    rubriquesFrais(),
  ]);
  const posteDe = (c: (typeof toutes)[number]) => (c.nature === "DENREES" ? "DENREES" : groupeDe(c.categorie));
  const lignes = toutes.filter((c) => { const p = posteDe(c); return (!poste || p === poste) && ouvert(p === "DENREES" ? "achats" : moduleDuGroupe(p)); });
  if (!lignes.length && masquerVide) return null;
  const total = lignes.filter((c) => c.statut === "ACCEPTEE").reduce((t, c) => t + montantCession(c, siteId), 0);
  return (
    <div className="tableau">
      <div className="cm-bloc-titre"><h3>{titre} <span className="cm-nombre">{lignes.length}</span></h3><strong>{euros(total, 2)} HT</strong></div>
      <table className="table-gestion">
        <thead><tr><th>Sens</th><th>Site</th><th>Rubrique</th><th>Description</th><th className="n">HT</th><th>État</th><th></th></tr></thead>
        <tbody>
          {lignes.map((c) => {
            const recue = c.versSiteId === siteId, autre = recue ? c.deSite : c.versSite;
            const caches = <><input type="hidden" name="siteId" value={siteId} /><input type="hidden" name="cessionId" value={c.id} /></>;
            return (
              <tr key={c.id}><td><span className={`badge ${recue ? "violet" : "bleu"}`}>{recue ? "Reçue" : "Envoyée"}</span></td>
                <td><strong>{autre?.code ?? "Siège"}</strong>{autre && <small>{autre.nom}</small>}</td><td>{c.categorie}</td><td>{c.description}<small>le {jour.format(c.creeLe)}{c.creePar && ` par ${c.creePar}`}</small></td>
                <td className="n">{euros(montantCession(c, siteId), 2)}</td>
                <td><span className={`badge ${COULEUR_CESSION[c.statut]}`}>{LIBELLE_CESSION[c.statut]}</span>{c.motif && <small>{c.motif}</small>}</td>
                <td>{recue && c.statut === "PROPOSEE" && (
                  <form action={repondreCession} className="cm-reponse">{caches}<button name="reponse" value="ACCEPTEE">Accepter</button>
                    <details><summary>Refuser</summary><input name="motif" placeholder="Raison (facultative)" aria-label="Raison du refus" /><button name="reponse" value="REFUSEE" className="second">Confirmer le refus</button></details></form>
                )}
                  {!recue && c.statut !== "ACCEPTEE" && <div className="cm-actions"><form action={retirerCession}>{caches}<button className="lien-bouton danger">Retirer</button></form></div>}</td></tr>
            );
          })}
          {!lignes.length && <tr><td colSpan={7} className="muted">Aucune cession.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
