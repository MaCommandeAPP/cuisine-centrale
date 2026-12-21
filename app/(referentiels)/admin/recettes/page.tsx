import { exigerDroit } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { creerRecette } from "@/lib/actions";
import { COMPOSANTES } from "@/lib/constantes";
import { analyseRecette } from "@/lib/production";
import { importerFichesModeles } from "@/lib/actions-bibliotheque";
import BoutonEnvoi from "@/components/BoutonEnvoi";
import type { Prisma } from "@prisma/client";

const PAR_PAGE = 200;

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; composante?: string; page?: string; bibliotheque?: string; produits?: string }> }) {
  await exigerDroit("referentiels");
  const sp = await searchParams;
  const composante = sp.composante && COMPOSANTES.includes(sp.composante) ? sp.composante : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const where: Prisma.RecetteWhereInput = { ...(composante ? { composante } : {}), ...(sp.q ? { nom: { contains: sp.q, mode: "insensitive" } } : {}) };
  const [convives, total, modeles] = await Promise.all([
    db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } }),
    db.recette.count({ where }),
    db.recette.count({ where: { generePar: "BIBLIOTHEQUE" } }),
  ]);
  const pages = Math.ceil(total / PAR_PAGE);
  const lien = (n: number) => `/admin/recettes?${new URLSearchParams(Object.entries({ q: sp.q ?? "", composante, page: String(n) }).filter(([, v]) => v))}`;
  const recettes = await db.recette.findMany({
    where, skip: (page - 1) * PAR_PAGE, take: PAR_PAGE,
    orderBy: [{ composante: "asc" }, { nom: "asc" }],
    include: { ingredients: { include: { produit: true, grammages: true } }, liees: { include: { enfant: { select: { nom: true } } } } },
  });
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  return (
    <>
      <h2>Fiches recettes</h2>
      <p className="sous">Chaque fiche porte un grammage par ingrédient et par type de convive. Le coût de revient et les allergènes sont calculés automatiquement.</p>
      <div className="carte carte-ia">
        <div><strong>✨ Créer une fiche guidée</strong><br /><span className="muted">Donnez l'intitulé : ingrédients, grammages par convive, déroulé et allergènes sont proposés, vous relisez avant d'enregistrer. Sans clé d'IA, partez d'une fiche modèle de la bibliothèque.</span></div>
        <Link href="/admin/recettes/ia" className="bouton">Créer une fiche guidée</Link>
      </div>
      {sp.bibliotheque && <div className="ok">{sp.bibliotheque} fiche(s) modèle(s) importée(s){Number(sp.produits) ? `, ${sp.produits} produit(s) ajouté(s) au catalogue (prix à compléter par la mercuriale)` : ""}.</div>}
      {modeles < 1000 && (
        <form action={importerFichesModeles} className="carte ligne-entre" style={{ alignItems: "center" }}>
          <div><strong>Bibliothèque de 1 000 fiches modèles</strong><br /><span className="muted">Entrées, plats, garnitures, laitages, desserts et goûters avec ingrédients et grammages par convive. Ce sont des modèles à relire par le chef et la diététicienne.{modeles > 0 && ` ${modeles} déjà importée(s).`}</span></div>
          <BoutonEnvoi className="second" attente="Import des fiches (une minute environ)…">{modeles > 0 ? "Importer les fiches manquantes" : "Importer les 1 000 fiches"}</BoutonEnvoi>
        </form>
      )}
      <form action={creerRecette} className="carte ligne">
        <label className="champ large">Nom de la recette<input name="nom" required /></label>
        <label className="champ">Composante<select name="composante">{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <button>Créer la fiche</button>
      </form>
      <form className="ligne no-print">
        <label className="champ">Composante<select name="composante" defaultValue={composante}><option value="">Toutes</option>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="champ">Recherche<input name="q" defaultValue={sp.q ?? ""} placeholder="nom de la fiche" /></label>
        <button className="second">Filtrer</button>
        <span className="muted">{total} fiche(s){pages > 1 && <> · page {page} / {pages} {page > 1 && <Link href={lien(page - 1)}>← précédente</Link>} {page < pages && <Link href={lien(page + 1)}>suivante →</Link>}</>}</span>
      </form>
      <div className="tableau"><table>
        <thead><tr><th>Recette</th><th>Composante</th><th>Allergènes</th><th>Régimes</th>{convives.map((c) => <th key={c.id} className="n">Coût {c.nom}</th>)}</tr></thead>
        <tbody>
          {recettes.map((r) => {
            const a = analyseRecette(r, convives);
            return (
              <tr key={r.id} style={{ opacity: r.actif ? 1 : 0.5 }}>
                <td><Link href={`/admin/recettes/${r.id}`}>{r.nom}</Link> <span className="muted">v{r.version}</span>{r.generePar === "IA" && <span className="badge violet">IA</span>}{r.generePar === "BIBLIOTHEQUE" && <span className="badge gris">modèle</span>}{r.liees.length > 0 && <div className="muted petit-texte">+ {r.liees.map((l) => l.enfant.nom).join(", ")}</div>}</td>
                <td>{r.composante}</td>
                <td>{a.allergenes.map((x) => <span key={x} className="badge rouge">{x}</span>)}</td>
                <td>{r.regimes.map((x) => <span key={x} className="badge vert">{x}</span>)}</td>
                {convives.map((c) => <td key={c.id} className="n">{a.couts[c.id] == null ? <span className="badge orange">incomplet</span> : eur.format(a.couts[c.id]!)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}
