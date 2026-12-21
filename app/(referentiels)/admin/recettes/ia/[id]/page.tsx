import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerFicheIA, regenererFiche, abandonnerFiche } from "@/lib/actions-recettes-ia";
import { retrouver, type FicheIA } from "@/lib/ia-recettes";
import { COMPOSANTES, REGIMES, TEXTURES, UNITES } from "@/lib/constantes";
import BoutonEnvoi from "@/components/BoutonEnvoi";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  await exigerDroit("referentiels");
  const { id } = await params;
  const sp = await searchParams;
  const b = await db.brouillonRecetteIA.findUnique({ where: { id: Number(id) } });
  if (!b) notFound();
  const f = b.donnees as unknown as FicheIA;
  const [convives, produits, recettes, parent, cible] = await Promise.all([
    db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } }),
    db.produit.findMany({ where: { actif: true }, orderBy: { nom: "asc" } }),
    db.recette.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true, composante: true } }),
    b.parentId ? db.recette.findUnique({ where: { id: b.parentId } }) : null,
    b.cibleId ? db.recette.findUnique({ where: { id: b.cibleId } }) : null,
  ]);
  const nomsProduits = produits.map((p) => p.nom);
  const allergenes = [...new Set(f.ingredients.flatMap((i) => i.allergenes))].sort();
  const eur = (usd: number) => `${(usd * 0.95).toLocaleString("fr-FR", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} €`;

  return (
    <>
      <p className="muted"><Link href="/admin/recettes/ia">← Créer une autre fiche avec l'IA</Link></p>
      <h2>Relecture : {f.nom || b.intitule}</h2>
      <p className="sous">{b.coutUsd > 0 ? "Proposition de l'IA" : "Fiche modèle"} pour « {b.intitule} »{b.precisions ? ` (${b.precisions})` : ""}. Vérifiez et corrigez, puis enregistrez.{b.coutUsd > 0 && <> Coût de la rédaction : environ {eur(b.coutUsd)}.</>}</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {parent && <div className="ok">Elle sera associée à la fiche « {parent.nom} ».</div>}
      {cible && <div className="alerte">Elle remplacera le contenu de la fiche existante « {cible.nom} ».</div>}
      {f.remarques && <div className="alerte"><div><strong>Remarque : </strong>{f.remarques}</div></div>}

      <form action={enregistrerFicheIA}>
        <input type="hidden" name="brouillonId" value={b.id} />
        <input type="hidden" name="nbIngredients" value={f.ingredients.length} />
        <input type="hidden" name="nbAssociees" value={f.recettesAssociees.length} />

        <div className="carte">
          <div className="ligne">
            <label className="champ large">Nom<input name="nom" defaultValue={f.nom || b.intitule} required /></label>
            <label className="champ">Composante<select name="composante" defaultValue={f.composante}>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="champ">Perte de fabrication (%)<input name="tauxPerte" type="number" step="any" min="0" defaultValue={f.tauxPerte} className="petit" /></label>
            <label className="champ">DLC (jours)<input name="dlcJours" type="number" min="1" defaultValue={f.dlcJours} className="petit" /></label>
          </div>
          <div className="ligne"><span className="champ">Régimes compatibles</span><div className="coches">{REGIMES.map((x) => <label key={x}><input type="checkbox" name="regimes" value={x} defaultChecked={f.regimes.includes(x)} /> {x}</label>)}</div></div>
          <div className="ligne"><span className="champ">Textures</span><div className="coches">{TEXTURES.map((x) => <label key={x}><input type="checkbox" name="textures" value={x} defaultChecked={f.textures.includes(x)} /> {x}</label>)}</div></div>
          <p><strong>Allergènes : </strong>{allergenes.length ? allergenes.map((x) => <span key={x} className="badge rouge">{x}</span>) : <span className="muted">aucun</span>}</p>
        </div>

        <h3>Ingrédients et grammages bruts par portion</h3>
        <p className="muted">Grammages tels qu'achetés, épluchage compris. La colonne « Perte » indique la part perdue à l'épluchage ou au parage. Décochez un ingrédient pour l'écarter.</p>
        <div className="carte" style={{ overflowX: "auto" }}>
          <table className="table-ia">
            <thead><tr><th></th><th>Ingrédient</th><th>Unité</th><th className="n">Perte %</th>{convives.map((c) => <th key={c.id} className="n">{c.nom}</th>)}<th>Allergènes</th></tr></thead>
            <tbody>
              {f.ingredients.map((i, k) => {
                const p = produits.find((x) => x.nom === retrouver(i.produitCatalogue, nomsProduits));
                return (
                  <tr key={k}>
                    <td><input type="checkbox" name={`garder_${k}`} defaultChecked aria-label={`Garder ${i.nom}`} /></td>
                    <td>
                      <select name={`produit_${k}`} defaultValue={p ? `p:${p.id}` : "nouveau"}>
                        <option value="nouveau">➕ Nouveau produit</option>
                        {produits.map((x) => <option key={x.id} value={`p:${x.id}`}>{x.nom}</option>)}
                      </select>
                      <input name={`nomNouveau_${k}`} defaultValue={i.nom} className="nom-nouveau" aria-label="Nom du nouveau produit" title="Nom utilisé si un nouveau produit est créé" />
                      {p ? <span className="badge vert">catalogue</span> : <span className="badge orange">sera ajouté au catalogue (prix à compléter)</span>}
                      {p && p.uniteBase !== i.unite && <span className="badge rouge">unité du catalogue : {p.uniteBase}</span>}
                    </td>
                    <td><select name={`unite_${k}`} defaultValue={i.unite}>{UNITES.map((u) => <option key={u}>{u}</option>)}</select></td>
                    <td className="n"><input name={`perte_${k}`} type="number" step="any" min="0" defaultValue={i.tauxPerte} className="petit" /></td>
                    {convives.map((c) => (
                      <td key={c.id} className="n"><input name={`g_${k}_${c.id}`} type="number" step="any" min="0" className="petit" defaultValue={i.grammages.find((g) => g.convive === c.nom)?.quantite ?? ""} /></td>
                    ))}
                    <td>{i.allergenes.map((x) => <span key={x} className="badge rouge">{x}</span>)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <h3>Déroulé de la recette</h3>
        <div className="carte formulaire">
          <label className="champ plein">Étapes de fabrication<textarea name="etapes" rows={Math.max(5, f.etapes.length + 1)} defaultValue={f.etapes.map((e, k) => `${k + 1}. ${e}`).join("\n")} /></label>
          <label className="champ plein">Cuisson, refroidissement, températures<textarea name="cuisson" rows={4} defaultValue={f.cuisson} /></label>
        </div>

        {f.recettesAssociees.length > 0 && (
          <>
            <h3>Fiches associées proposées</h3>
            <p className="muted">Une fiche associée est produite en même temps que celle-ci, dans les mêmes quantités (ex. la sauce d'un plat).</p>
            <div className="carte">
              {f.recettesAssociees.map((r, k) => {
                const existante = recettes.find((x) => x.nom === r.ficheExistante);
                return (
                  <div key={k} className="ligne asso-ia">
                    <div><strong>{r.nom}</strong> <span className="badge gris">{r.composante}</span><br /><span className="muted">{r.raison}</span></div>
                    <select name={`asso_${k}`} defaultValue={existante ? `r:${existante.id}` : "creer"}>
                      <option value="creer">À créer ensuite avec l'IA</option>
                      <option value="">Ne pas associer</option>
                      {recettes.map((x) => <option key={x.id} value={`r:${x.id}`}>Associer la fiche existante : {x.nom}</option>)}
                    </select>
                  </div>
                );
              })}
            </div>
          </>
        )}

        <div className="ligne">
          <button>Enregistrer la fiche</button>
        </div>
      </form>

      <h3>Pas satisfait ?</h3>
      <form action={regenererFiche} className="carte formulaire">
        <input type="hidden" name="brouillonId" value={b.id} />
        <label className="champ plein">Précisions pour une nouvelle proposition<textarea name="precisions" defaultValue={b.precisions ?? ""} placeholder="ex. grammages plus petits pour les maternelles, sans vin, cuisson au four mixte…" /></label>
        <div className="ligne">
          <BoutonEnvoi className="second" attente="L'IA rédige une nouvelle proposition…">Nouvelle proposition</BoutonEnvoi>
          <button className="danger" formAction={abandonnerFiche} formNoValidate>Abandonner</button>
        </div>
      </form>
    </>
  );
}
