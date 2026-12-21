import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { genererFiche } from "@/lib/actions-recettes-ia";
import { iaConfiguree } from "@/lib/ia-recettes";
import BoutonEnvoi from "@/components/BoutonEnvoi";
import { chercherDansBibliotheque } from "@/lib/bibliotheque-recettes";
import { ficheDepuisModele } from "@/lib/actions-bibliotheque";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await exigerDroit("referentiels");
  const sp = await searchParams;
  const parent = sp.parentId ? await db.recette.findUnique({ where: { id: Number(sp.parentId) } }) : null;
  const cible = sp.cibleId ? await db.recette.findUnique({ where: { id: Number(sp.cibleId) }, include: { _count: { select: { ingredients: true } } } }) : null;
  const brouillons = await db.brouillonRecetteIA.findMany({ orderBy: { creeLe: "desc" }, take: 10 });
  const configuree = await iaConfiguree();
  const recherche = sp.modele ?? sp.intitule ?? cible?.nom ?? "";
  const proches = recherche ? chercherDansBibliotheque(recherche) : [];
  return (
    <>
      <p className="muted"><Link href="/admin/recettes">← Fiches recettes</Link></p>
      <h2>Créer une fiche recette guidée</h2>
      <p className="sous">Donnez l'intitulé : l'IA propose les ingrédients, les grammages bruts pour chaque type de convive, les taux de perte, le déroulé, la cuisson et les allergènes. Vous relisez et corrigez avant d'enregistrer : rien n'est enregistré sans votre validation.</p>

      <div className="carte formulaire">
        <h3 style={{ margin: 0 }}>Sans clé : partir d&apos;une fiche modèle</h3>
        <form className="ligne" style={{ margin: 0 }}>
          {parent && <input type="hidden" name="parentId" value={parent.id} />}
          {cible && <input type="hidden" name="cibleId" value={cible.id} />}
          <label className="champ large">Plat recherché<input name="modele" defaultValue={recherche} placeholder="ex. sauté de porc moutarde, purée de carottes, tarte aux pommes" /></label>
          <button className="second">Chercher</button>
        </form>
        {recherche && (proches.length ? (
          <div className="tableau"><table>
            <thead><tr><th>Fiche modèle</th><th>Composante</th><th>Ingrédients</th><th></th></tr></thead>
            <tbody>{proches.map((m) => (
              <tr key={m.nom}>
                <td><strong>{m.nom}</strong></td><td>{m.composante}</td>
                <td className="muted petit-texte">{m.ingredients.map(([n]) => n).join(", ")}</td>
                <td><form action={ficheDepuisModele}>
                  <input type="hidden" name="modele" value={m.nom} />
                  {parent && <input type="hidden" name="parentId" value={parent.id} />}
                  {cible && <input type="hidden" name="cibleId" value={cible.id} />}
                  <button className="petit-bouton">Partir de celle-ci</button>
                </form></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted" style={{ margin: 0 }}>Aucune fiche modèle proche. Essayez un autre mot (ex. « poulet curry », « gratin »).</p>)}
      </div>

      <h3>Avec l&apos;IA</h3>
      {!configuree && (
        <div className="alerte"><div>
          <strong>L'IA n'est pas encore branchée.</strong> Elle demande une clé de l'API Claude, à coller dans <Link href="/admin/parametres#ia">Paramètres › Assistant IA</Link>. La fiche modèle ci-dessus marche sans clé.
        </div></div>
      )}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {parent && <div className="ok">Cette fiche sera associée à « {parent.nom} » (produite en même temps, dans les mêmes quantités).</div>}
      {cible && <div className="ok">L'IA va remplir la fiche existante « {cible.nom} »{cible._count.ingredients ? ` (ses ${cible._count.ingredients} ingrédients actuels seront remplacés si vous validez)` : ""}.</div>}

      <form action={genererFiche} className="carte formulaire">
        {parent && <input type="hidden" name="parentId" value={parent.id} />}
        {cible && <input type="hidden" name="cibleId" value={cible.id} />}
        <label className="champ plein">Intitulé de la fiche
          <input name="intitule" required defaultValue={sp.intitule ?? cible?.nom ?? ""} placeholder="ex. Carotte vapeur, Sauté de bœuf (uniquement la cuisson), Sauce bourguignonne…" />
        </label>
        <label className="champ plein">Précisions (facultatif)
          <textarea name="precisions" defaultValue={sp.precisions ?? ""} placeholder="ex. uniquement la cuisson de la viande, la sauce est sur une autre fiche ; carottes fraîches de saison ; sans alcool…" />
        </label>
        <div className="ligne">
          <BoutonEnvoi attente="L'IA rédige la fiche, cela prend en général 20 secondes à 1 minute…">✨ Rédiger la fiche</BoutonEnvoi>
        </div>
        <p className="muted petit-texte">Coût indicatif : 5 à 15 centimes par fiche (modèle Claude Opus 5.5).</p>
      </form>

      {brouillons.length > 0 && (
        <>
          <h3>Propositions en attente de relecture</h3>
          <div className="tableau"><table>
            <thead><tr><th>Intitulé</th><th>Demandée le</th><th></th></tr></thead>
            <tbody>{brouillons.map((b) => (
              <tr key={b.id}><td>{b.intitule}</td><td>{b.creeLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" })}</td><td><Link href={`/admin/recettes/ia/${b.id}`}>Relire</Link></td></tr>
            ))}</tbody>
          </table></div>
        </>
      )}
    </>
  );
}
