import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { calculerProduction, verrouillerCommandesEchues } from "@/lib/production";
import { aujourdhuiISO, versDate, versISO, ajouterJours, formatDate } from "@/lib/dates";
import type { Repas } from "@prisma/client";
import { COMPOSANTES } from "@/lib/constantes";

const rang = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };

export const dynamic = "force-dynamic";

const fmt = (v: number, u: string) => u === "g" && v >= 1000 ? `${(v / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg`
  : u === "ml" && v >= 1000 ? `${(v / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} L` : `${v.toLocaleString("fr-FR")} ${u}`;

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; repas?: string }> }) {
  await exigerRole("ADMIN", "CUISINE");
  await verrouillerCommandesEchues();
  const sp = await searchParams;
  const dateISO = sp.date ?? versISO(ajouterJours(versDate(aujourdhuiISO()), 1));
  const repas = (sp.repas === "SOIR" ? "SOIR" : "MIDI") as Repas;
  const date = versDate(dateISO);
  const plan = await calculerProduction(date, repas);
  const recettes = await db.recette.findMany({ where: { id: { in: plan.commandes.flatMap((c) => c.lignes.map((l) => l.recetteId)) } }, include: { ingredients: { include: { produit: true } } } });
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  const dlc = (j: number) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(ajouterJours(date, j - 1));

  return (
    <>
      <h2>Plan de production</h2>
      <form className="ligne no-print">
        <input type="date" name="date" defaultValue={dateISO} />
        <select name="repas" defaultValue={repas}><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select>
        <button className="second">Calculer</button>
        <button type="button" className="second" id="imprimer">Imprimer</button>
        <script dangerouslySetInnerHTML={{ __html: "document.getElementById('imprimer').onclick=()=>window.print()" }} />
      </form>
      <p className="sous">{formatDate(date)} · {repas === "MIDI" ? "midi" : "soir"} · {plan.commandes.length} établissement(s) · environ {plan.totalRepas.toLocaleString("fr-FR")} repas</p>
      {plan.brouillons > 0 && <div className="alerte">{plan.brouillons} commande(s) encore en brouillon ne sont pas comptées (elles le seront à l'heure limite).</div>}
      {plan.alertes.map((a) => <div key={a} className="alerte">{a}</div>)}

      <h3>1. Portions à produire</h3>
      <div className="tableau"><table>
        <thead><tr><th>Composante</th><th>Recette</th><th>Convive</th><th>Texture</th><th className="n">Portions</th></tr></thead>
        <tbody>{plan.portions.map((p, i) => <tr key={i}><td>{p.composante}</td><td>{p.recette}</td><td>{p.convive}</td><td>{p.texture}</td><td className="n">{p.quantite.toLocaleString("fr-FR")}</td></tr>)}</tbody>
      </table></div>

      <h3>2. Besoins en matières premières</h3>
      <div className="tableau"><table>
        <thead><tr><th>Produit</th><th>Fournisseur</th><th className="n">Besoin brut</th><th className="n">Stock</th><th className="n">À commander</th><th>Conditionnement</th><th className="n">Nb</th><th className="n">Coût</th></tr></thead>
        <tbody>{plan.besoins.map((b) => (
          <tr key={b.produitId}><td>{b.produit}</td><td>{b.fournisseur}</td><td className="n">{fmt(b.besoin, b.unite)}</td><td className="n">{fmt(b.stock, b.unite)}</td>
            <td className="n">{b.aCommander > 0 ? fmt(b.aCommander, b.unite) : "—"}</td><td>{b.conditionnement}</td><td className="n">{b.nbCond || "—"}</td><td className="n">{b.cout ? eur.format(b.cout) : "—"}</td></tr>
        ))}</tbody>
      </table></div>

      <h3>3. Commandes fournisseurs à passer</h3>
      {plan.parFournisseur.size === 0 ? <p className="muted">Le stock couvre tous les besoins.</p> : [...plan.parFournisseur].map(([f, lignes]) => (
        <div key={f} className="carte">
          <strong>{f}</strong> · total {eur.format(lignes.reduce((s, l) => s + l.cout, 0))}
          <ul>{lignes.map((l) => <li key={l.produitId}>{l.nbCond} × {l.conditionnement} de {l.produit}</li>)}</ul>
        </div>
      ))}

      <h3 className="saut">4. Bons d'allotissement par établissement (ordre de tournée)</h3>
      {plan.commandes.map((c) => (
        <div key={c.id} className="carte">
          <strong>{c.etablissement.nom}</strong> <span className="muted">{c.etablissement.tournee} · {c.etablissement.adresse}</span>
          <div className="tableau" style={{ marginTop: 8, boxShadow: "none" }}><table>
            <thead><tr><th>Plat</th><th>Convive</th><th>Texture</th><th className="n">Portions</th><th>Prêt</th></tr></thead>
            <tbody>{[...c.lignes].sort((a, b) => rang(a.recette.composante) - rang(b.recette.composante) || a.recette.nom.localeCompare(b.recette.nom)).map((l) => (
              <tr key={l.id}><td>{l.recette.nom}</td><td>{l.typeConvive.nom}</td><td>{l.texture}</td><td className="n">{l.quantite}</td><td>☐</td></tr>
            ))}</tbody>
          </table></div>
        </div>
      ))}

      <h3 className="saut">5. Étiquettes (liaison froide)</h3>
      <div className="grille">
        {plan.commandes.flatMap((c) => c.lignes.map((l) => {
          const r = recettes.find((x) => x.id === l.recetteId)!;
          const allerg = [...new Set(r.ingredients.flatMap((i) => i.produit.allergenes))];
          return (
            <div key={l.id} className="carte" style={{ fontSize: 13, border: "1px dashed #999" }}>
              <strong>{r.nom}</strong><br />
              {c.etablissement.nom} · {l.typeConvive.nom} · {l.texture} · {l.quantite} portions<br />
              Fabriqué le {new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(ajouterJours(date, -1))} · DLC {dlc(r.dlcJours)}<br />
              Allergènes : {allerg.length ? allerg.join(", ") : "aucun"}<br />
              À conserver entre 0 et 3 °C
            </div>
          );
        }))}
      </div>
    </>
  );
}
