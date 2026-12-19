import { exigerRole } from "@/lib/auth";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { majRecette, ajouterIngredient, retirerIngredient, enregistrerGrammages } from "@/lib/actions";
import { COMPOSANTES, REGIMES, TEXTURES } from "@/lib/constantes";
import { analyseRecette } from "@/lib/production";
import { lierRecette, delierRecette, oublierSuggestion } from "@/lib/actions-recettes-ia";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ia?: string }> }) {
  await exigerRole("ADMIN", "CUISINE");
  const { id } = await params;
  const sp = await searchParams;
  const r = await db.recette.findUnique({
    where: { id: Number(id) },
    include: {
      ingredients: { include: { produit: true, grammages: true }, orderBy: { id: "asc" } },
      liees: { include: { enfant: { include: { ingredients: { include: { produit: true, grammages: true } } } } }, orderBy: { id: "asc" } },
      utiliseeDans: { include: { parent: { select: { id: true, nom: true } } } },
    },
  });
  if (!r) notFound();
  const autres = await db.recette.findMany({ where: { actif: true, id: { notIn: [r.id, ...r.liees.map((l) => l.enfantId)] } }, orderBy: { nom: "asc" }, select: { id: true, nom: true, composante: true } });
  const suggestions = (r.suggestions as { nom: string; composante: string; raison: string }[] | null) ?? [];
  const creeeParIA = sp.ia ? await db.recette.findUnique({ where: { id: Number(sp.ia) }, select: { id: true, nom: true } }) : null;
  const convives = await db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } });
  const produits = await db.produit.findMany({ where: { actif: true, id: { notIn: r.ingredients.map((i) => i.produitId) } }, orderBy: { nom: "asc" } });
  const a = analyseRecette(r, convives);
  const aLiees = r.liees.map((l) => analyseRecette(l.enfant, convives));
  const allergenesTotal = [...new Set([...a.allergenes, ...aLiees.flatMap((x) => x.allergenes)])].sort();
  const coutTotal = (cid: number) => [a, ...aLiees].reduce<number | null>((t, x) => (t == null || x.couts[cid] == null ? null : t + x.couts[cid]!), 0);
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 3 });
  const manquants = r.ingredients.reduce((n, i) => n + convives.filter((c) => !i.grammages.some((g) => g.typeConviveId === c.id)).length, 0);

  return (
    <>
      <h2>{r.nom}</h2>
      <p className="sous">{r.composante} · version {r.version} · DLC J+{r.dlcJours} (liaison froide){r.generePar === "IA" && <> · <span className="badge violet">rédigée avec l'IA</span></>}</p>
      {creeeParIA && <div className="ok">Fiche « {creeeParIA.nom} » enregistrée{creeeParIA.id !== r.id ? ` et associée à « ${r.nom} »` : ""}. Pensez à compléter le prix des nouveaux produits dans le catalogue.</div>}
      {r.utiliseeDans.length > 0 && <p className="muted">Fiche associée à : {r.utiliseeDans.map((u, k) => <span key={u.parent.id}>{k > 0 && ", "}<Link href={`/admin/recettes/${u.parent.id}`}>{u.parent.nom}</Link></span>)}</p>}
      <div className="ligne">
        <Link className="bouton second" href={`/admin/recettes/ia?cibleId=${r.id}`}>{r.ingredients.length ? "✨ Refaire la fiche avec l'IA" : "✨ Remplir la fiche avec l'IA"}</Link>
        <Link className="bouton second" href={`/admin/recettes/ia?parentId=${r.id}`}>✨ Créer une fiche associée avec l'IA</Link>
      </div>

      <div className="carte">
        <strong>Allergènes : </strong>{allergenesTotal.length ? allergenesTotal.map((x) => <span key={x} className="badge rouge">{x}</span>) : <span className="muted">aucun déclaré</span>}
      </div>

      <h3>Ingrédients et grammages bruts par portion</h3>
      {manquants > 0 && <div className="alerte">{manquants} grammage(s) manquant(s) : la production de cette recette sera incomplète pour les convives concernés.</div>}
      <form action={enregistrerGrammages} className="carte" style={{ overflowX: "auto" }}>
        <input type="hidden" name="recetteId" value={r.id} />
        <table>
          <thead><tr><th>Ingrédient</th><th>Unité</th><th className="n" title="Perte à l'épluchage ou au parage (déjà comprise dans le grammage brut)">Perte</th>{convives.map((c) => <th key={c.id} className="n">{c.nom}</th>)}</tr></thead>
          <tbody>
            {r.ingredients.map((i) => (
              <tr key={i.id}>
                <td>{i.produit.nom}</td>
                <td>{i.produit.uniteBase}</td>
                <td className="n muted">{i.tauxPerte ? `${i.tauxPerte} %` : ""}</td>
                {convives.map((c) => (
                  <td key={c.id} className="n">
                    <input name={`g_${i.id}_${c.id}`} type="number" step="any" min="0" className="petit" defaultValue={i.grammages.find((g) => g.typeConviveId === c.id)?.quantite ?? ""} />
                  </td>
                ))}
              </tr>
            ))}
            <tr><th colSpan={3}>Coût matière par portion{r.tauxPerte ? ` (perte ${r.tauxPerte} % incluse)` : ""}</th>{convives.map((c) => <th key={c.id} className="n">{a.couts[c.id] == null ? "—" : eur.format(a.couts[c.id]!)}</th>)}</tr>
            {r.liees.length > 0 && <tr><th colSpan={3}>Avec les fiches associées</th>{convives.map((c) => { const t = coutTotal(c.id); return <th key={c.id} className="n">{t == null ? "—" : eur.format(t)}</th>; })}</tr>}
          </tbody>
        </table>
        {r.ingredients.length > 0 && <p><button>Enregistrer les grammages</button></p>}
      </form>
      <div className="ligne">
        <form action={ajouterIngredient} className="ligne" style={{ margin: 0 }}>
          <input type="hidden" name="recetteId" value={r.id} />
          <select name="produitId"><option value="">Ajouter un produit du catalogue…</option>{produits.map((p) => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
          <button className="second">Ajouter</button>
        </form>
        {r.ingredients.map((i) => (
          <form key={i.id} action={retirerIngredient} style={{ margin: 0 }}>
            <input type="hidden" name="recetteId" value={r.id} /><input type="hidden" name="ingredientId" value={i.id} />
            <button className="danger">Retirer {i.produit.nom}</button>
          </form>
        ))}
      </div>

      <h3>Fiches associées</h3>
      <p className="muted">Une fiche associée (sauce, jus, garniture…) est produite automatiquement en même temps que celle-ci, dans les mêmes quantités. Ses allergènes s'ajoutent à ceux du plat.</p>
      <div className="carte">
        {r.liees.length === 0 && suggestions.length === 0 && <p className="muted">Aucune fiche associée.</p>}
        {r.liees.map((l) => (
          <div key={l.id} className="ligne asso-ia">
            <div><Link href={`/admin/recettes/${l.enfantId}`}><strong>{l.enfant.nom}</strong></Link> <span className="badge gris">{l.enfant.composante}</span></div>
            <form action={delierRecette} style={{ margin: 0 }}><input type="hidden" name="parentId" value={r.id} /><input type="hidden" name="enfantId" value={l.enfantId} /><button className="second">Retirer l'association</button></form>
          </div>
        ))}
        {suggestions.map((x) => (
          <div key={x.nom} className="ligne asso-ia suggestion">
            <div><strong>{x.nom}</strong> <span className="badge violet">proposée par l'IA</span><br /><span className="muted">{x.raison}</span></div>
            <div className="ligne" style={{ margin: 0 }}>
              <Link className="bouton" href={`/admin/recettes/ia?parentId=${r.id}&intitule=${encodeURIComponent(x.nom)}`}>✨ Créer avec l'IA</Link>
              <form action={oublierSuggestion} style={{ margin: 0 }}><input type="hidden" name="recetteId" value={r.id} /><input type="hidden" name="nom" value={x.nom} /><button className="second">Ignorer</button></form>
            </div>
          </div>
        ))}
        <form action={lierRecette} className="ligne" style={{ margin: "10px 0 0" }}>
          <input type="hidden" name="parentId" value={r.id} />
          <select name="enfantId" required><option value="">Associer une fiche existante…</option>{autres.map((x) => <option key={x.id} value={x.id}>{x.nom} ({x.composante})</option>)}</select>
          <button className="second">Associer</button>
        </form>
      </div>

      <h3>Informations de la fiche</h3>
      <form action={majRecette} className="carte">
        <input type="hidden" name="id" value={r.id} />
        <div className="ligne">
          <label className="champ large">Nom<input name="nom" defaultValue={r.nom} required /></label>
          <label className="champ">Composante<select name="composante" defaultValue={r.composante}>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="champ">Taux de perte (%)<input name="tauxPerte" type="number" step="any" defaultValue={r.tauxPerte} className="petit" /></label>
          <label className="champ">DLC (jours)<input name="dlcJours" type="number" defaultValue={r.dlcJours} className="petit" /></label>
        </div>
        <div className="ligne"><span className="champ">Régimes compatibles</span><div className="coches">{REGIMES.map((x) => <label key={x}><input type="checkbox" name="regimes" value={x} defaultChecked={r.regimes.includes(x)} /> {x}</label>)}</div></div>
        <div className="ligne"><span className="champ">Textures proposées</span><div className="coches">{TEXTURES.map((x) => <label key={x}><input type="checkbox" name="textures" value={x} defaultChecked={r.textures.includes(x)} /> {x}</label>)}</div></div>
        <label className="champ">Étapes de fabrication<textarea name="etapes" defaultValue={r.etapes ?? ""} /></label>
        <label className="champ">Cuisson, refroidissement, températures<textarea name="cuisson" defaultValue={r.cuisson ?? ""} /></label>
        <p><label><input type="checkbox" name="actif" defaultChecked={r.actif} /> Recette active</label></p>
        <button>Enregistrer la fiche</button>
      </form>
    </>
  );
}
