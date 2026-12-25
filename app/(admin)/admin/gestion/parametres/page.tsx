import { Fragment } from "react";
import Depliable from "@/components/siege/Depliable";
import Onglets from "@/components/Onglets";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { GROUPES_RUBRIQUES, groupeValide } from "@/lib/compte-calcul";
import { enregistrerProfilCharges, enregistrerTauxTva, ajouterCategorieGestion, basculerCategorieGestion, changerGroupeCategorie } from "@/lib/actions-gestion";
import { initialiserParametresGestion, tauxPatronal, tauxSalarial, pct } from "@/lib/gestion";

export const dynamic = "force-dynamic";

const TYPES = [
  { type: "CONVIVE", titre: "Types de convives (effectifs)" },
  { type: "ACHAT", titre: "Familles de denrées (achats)" },
  { type: "FRAIS", titre: "Rubriques de frais (lignes du compte du mois)" },
  { type: "VENTE", titre: "Catégories de ventes" },
];

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerRole("ADMIN");
  const sp = await searchParams;
  await initialiserParametresGestion();
  const [profils, tva, categories] = await Promise.all([
    db.profilCharges.findMany({ include: { lignes: { orderBy: { ordre: "asc" } }, _count: { select: { salaries: true } } }, orderBy: { ordre: "asc" } }),
    db.tauxTva.findMany({ orderBy: { taux: "asc" } }),
    db.categorieGestion.findMany({ orderBy: [{ type: "asc" }, { ordre: "asc" }] }),
  ]);
  const vides = (n: number) => Array.from({ length: n }, (_, i) => ({ id: -i - 1, libelle: "", tauxPatronal: 0, tauxSalarial: 0 }));
  const formProfil = (p?: (typeof profils)[number]) => (
    <form key={p?.id ?? "nouveau"} action={enregistrerProfilCharges} className="profil-charges">
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="ligne">
        <label className="champ">Profil<input name="nom" defaultValue={p?.nom} required placeholder="Nouveau profil" /></label>
        <label className="champ large">Description<input name="description" defaultValue={p?.description ?? ""} /></label>
        {p && <div className="taux-total"><span>Charges patronales</span><strong>{pct(tauxPatronal(p))}</strong><span className="muted">salariales {pct(tauxSalarial(p))} · {p._count.salaries} salarié(s)</span></div>}
      </div>
      <table className="table-cotisations">
        <thead><tr><th>Cotisation</th><th className="n">Patronal (%)</th><th className="n">Salarial (%)</th></tr></thead>
        <tbody>{[...(p?.lignes ?? []), ...vides(p ? 2 : 6)].map((l) => (
          <tr key={l.id}>
            <td><input name="libelle" defaultValue={l.libelle} placeholder="Ajouter une cotisation" /></td>
            <td className="n"><input name="tauxPatronal" defaultValue={l.libelle ? String(l.tauxPatronal).replace(".", ",") : ""} inputMode="decimal" className="petit" /></td>
            <td className="n"><input name="tauxSalarial" defaultValue={l.libelle ? String(l.tauxSalarial).replace(".", ",") : ""} inputMode="decimal" className="petit" /></td>
          </tr>
        ))}</tbody>
      </table>
      <p className="muted">Videz le libellé d'une ligne pour la supprimer. Un taux négatif permet de saisir une réduction (réduction générale, aides).</p>
      <button>{p ? "Enregistrer le profil" : "Créer le profil"}</button>
    </form>
  );
  return (
    <>
      <h2>Taux de charges et TVA</h2>
      <p className="sous">Ces paramètres s'appliquent à tous les sites en gestion. Les valeurs de départ reprennent les taux 2026 publiés par l'Urssaf (synthèse CCI Paris Île-de-France) : vérifiez le taux accidents du travail notifié par la CARSAT, la prévoyance et la mutuelle de votre convention collective, et les réductions auxquelles vous avez droit.</p>
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <Onglets onglets={[
        { id: "profils", titre: "Profils de charges", badge: profils.length, contenu: <Fragment key="profils">
          <p className="muted">Ouvrez un profil pour voir et modifier ses cotisations.</p>
          {profils.map((p) => <Depliable key={p.id} id={`profil-${p.id}`} titre={`${p.nom} · ${pct(tauxPatronal(p))} de charges patronales · ${p._count.salaries} salarié(s)`}>{formProfil(p)}</Depliable>)}
          <Depliable id="profil-nouveau" titre="+ Nouveau profil">{formProfil()}</Depliable>
        </Fragment> },
        { id: "tva", titre: "Taux de TVA", contenu: <form key="tva" action={enregistrerTauxTva} className="carte">
        <table className="table-cotisations">
          <thead><tr><th className="n">Taux (%)</th><th>Usage</th><th>Actif</th></tr></thead>
          <tbody>
            {tva.map((t) => (
              <tr key={t.id}>
                <td className="n"><input type="hidden" name="id" value={t.id} /><input name="taux" defaultValue={String(t.taux).replace(".", ",")} className="petit" inputMode="decimal" /></td>
                <td><input name="libelle" defaultValue={t.libelle} /></td>
                <td><input type="checkbox" name="actif" value={t.id} defaultChecked={t.actif} /></td>
              </tr>
            ))}
            <tr><td className="n"><input type="hidden" name="id" value="0" /><input name="taux" placeholder="Nouveau" className="petit" inputMode="decimal" /></td><td><input name="libelle" placeholder="Usage du nouveau taux" /></td><td></td></tr>
          </tbody>
        </table>
        <p className="muted">Rappel (BOFIP) : 10 % pour les repas consommés sur place et les cantines d'entreprise ; 5,5 % pour les repas fournis par un prestataire aux cantines scolaires et pour certains restaurants de personnes âgées gérés par une commune ou un CCAS ; 20 % pour les boissons alcoolisées. Le taux applicable dépend du statut de chaque site : faites-le valider par votre expert-comptable.</p>
        <button>Enregistrer les taux</button>
      </form> },
        { id: "categories", titre: "Catégories", contenu: <div key="categories" className="grille-categories">
        {TYPES.map((t) => (
          <div key={t.type} className="carte" style={t.type === "FRAIS" ? { gridColumn: "1 / -1", maxWidth: 760 } : undefined}>
            <h4>{t.titre}</h4>
            <ul className="liste-categories">
              {categories.filter((c) => c.type === t.type).map((c) => (
                <li key={c.id} className={c.actif ? "" : "inactif"}>
                  <span>{c.libelle}</span>
                  {c.type === "FRAIS" && <form action={changerGroupeCategorie} className="ligne" style={{ margin: "0 12px 0 auto", flexWrap: "nowrap", alignItems: "center" }}><input type="hidden" name="id" value={c.id} /><select name="groupe" key={c.groupe} defaultValue={groupeValide(c.groupe)} aria-label={`Ligne du compte pour ${c.libelle}`}>{GROUPES_RUBRIQUES.map((g) => <option key={g.code} value={g.code}>{g.libelle}</option>)}</select><button className="lien-bouton">Changer</button></form>}
                  <form action={basculerCategorieGestion}><input type="hidden" name="id" value={c.id} /><button className="lien-bouton">{c.actif ? "Masquer" : "Rétablir"}</button></form>
                </li>
              ))}
            </ul>
            <form action={ajouterCategorieGestion} className="ligne"><input type="hidden" name="type" value={t.type} /><input name="libelle" placeholder="Nouvelle catégorie" required />{t.type === "FRAIS" && <select name="groupe" defaultValue="GENERAUX" aria-label="Ligne du compte">{GROUPES_RUBRIQUES.map((g) => <option key={g.code} value={g.code}>{g.libelle}</option>)}</select>}<button className="second">Ajouter</button></form>
          </div>
        ))}
      </div> },
      ]} />
    </>
  );
}
