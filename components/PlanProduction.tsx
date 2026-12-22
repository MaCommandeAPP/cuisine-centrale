import type { Instantane } from "@/lib/production";
import Onglets from "./Onglets";

const fmt = (v: number, u: string) => u === "g" && v >= 1000 ? `${(v / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} kg`
  : u === "ml" && v >= 1000 ? `${(v / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} L` : `${v.toLocaleString("fr-FR")} ${u}`;
const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

// Affichage d'un plan de production (calcul en direct ou plan enregistré), en onglets
export default function PlanProduction({ p }: { p: Instantane }) {
  const c = p.cuisine;
  const portions = (
    <div className="tableau"><table>
      <thead><tr><th>Composante</th><th>Recette</th><th>Convive</th><th>Texture</th><th className="n">Portions</th></tr></thead>
      <tbody>{p.portions.map((x, i) => <tr key={i}><td>{x.composante}</td><td>{x.recette}</td><td>{x.convive}</td><td>{x.texture}</td><td className="n">{x.quantite.toLocaleString("fr-FR")}</td></tr>)}</tbody>
    </table></div>
  );
  const besoins = (
    <div className="tableau"><table>
      <thead><tr><th>Produit</th><th>Fournisseur</th><th className="n">Besoin brut</th><th className="n">Stock</th><th className="n">À commander</th><th>Conditionnement</th><th className="n">Nb</th><th className="n">Coût</th></tr></thead>
      <tbody>{p.besoins.map((b) => (
        <tr key={b.produitId}><td>{b.produit}</td><td>{b.fournisseur}</td><td className="n">{fmt(b.besoin, b.unite)}</td><td className="n">{fmt(b.stock, b.unite)}</td>
          <td className="n">{b.aCommander > 0 ? fmt(b.aCommander, b.unite) : "—"}</td><td>{b.conditionnement}</td><td className="n">{b.nbCond || "—"}</td><td className="n">{b.cout ? eur.format(b.cout) : "—"}</td></tr>
      ))}</tbody>
    </table></div>
  );
  const achats = p.fournisseurs.length === 0 ? <p className="muted">Le stock couvre tous les besoins.</p> : (
    <>
      <p className="muted">Total des achats : <strong>{eur.format(p.coutAchats)}</strong></p>
      <div className="grille">{p.fournisseurs.map((f) => (
        <div key={f.nom} className="carte">
          <strong>{f.nom}</strong> <span className="muted">· {eur.format(f.total)}</span>
          <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>{f.lignes.map((l) => <li key={l.produit}>{l.nbCond} × {l.conditionnement} de {l.produit}</li>)}</ul>
        </div>
      ))}</div>
    </>
  );
  const allotissement = p.allotissement.map((e) => (
    <div key={e.etablissement} className="carte bon">
      <strong>{e.etablissement}</strong> <span className="muted">{e.tournee} · {e.adresse}</span>
      <div className="tableau" style={{ marginTop: 8, boxShadow: "none" }}><table>
        <thead><tr><th>Composante</th><th>Plat</th><th>Convive</th><th>Texture</th><th className="n">Portions</th><th>Prêt</th></tr></thead>
        <tbody>{e.lignes.map((l, i) => <tr key={i}><td className="muted">{l.composante}</td><td>{l.plat}</td><td>{l.convive}</td><td>{l.texture}</td><td className="n">{l.quantite}</td><td>☐</td></tr>)}</tbody>
      </table></div>
    </div>
  ));
  const etiquettes = (
    <>
      {!c?.agrement && <div className="alerte no-print">Aucun numéro d'agrément renseigné : ajoutez-le dans les Réglages du site du code cuisine centrale (ou dans Administration &gt; Paramètres).</div>}
      <div className="planche-etiquettes">
        {p.etiquettes.map((e, i) => (
          <div key={i} className="etiquette">
            <div className="etq-haut">
              <div>
                <div className="etq-plat">{e.plat}</div>
                <div className="etq-dest">{e.etablissement} · {e.convive}{e.texture !== "Normale" ? ` · ${e.texture}` : ""}</div>
              </div>
              {c?.agrement && <div className="estampille"><span>{c.agrement.replace(/\s*CE\s*$/i, "")}</span><span>CE</span></div>}
            </div>
            <div className="etq-grille">
              <div><span>Portions</span><strong>{e.quantite}</strong></div>
              <div><span>Fabriqué le</span><strong>{e.fabrication}</strong></div>
              <div><span>DLC</span><strong>{e.dlc}</strong></div>
              <div><span>Lot</span><strong>{e.lot ?? "—"}</strong></div>
            </div>
            <div className="etq-allerg"><strong>Allergènes :</strong> {e.allergenes.length ? e.allergenes.join(", ") : "aucun"}</div>
            <div className="etq-bas">{c?.conservation ?? "À conserver entre 0 et 3 °C"}{c?.mention ? ` · ${c.mention}` : ""}<br />{c?.nom}{c?.adresse ? ` · ${c.adresse}` : ""}</div>
          </div>
        ))}
      </div>
    </>
  );
  return (
    <>
      {p.base === "previ" && <div className="alerte">Plan calculé sur le prévisionnel, et non sur les commandes reçues. Les repas prévus sont répartis sur les plats du menu d'après les habitudes du jour de référence.</div>}
      {p.brouillons > 0 && <div className="alerte">{p.brouillons} commande(s) encore en brouillon ne sont pas comptées (elles le seront à l'heure limite).</div>}
      {p.alertes.map((a) => <div key={a} className="alerte">{a}</div>)}
      <Onglets onglets={[
        { id: "portions", titre: "Portions", badge: p.portions.length, contenu: portions },
        { id: "matieres", titre: "Matières premières", badge: p.besoins.length, contenu: besoins },
        { id: "achats", titre: "Achats fournisseurs", badge: p.fournisseurs.length, contenu: achats },
        { id: "allotissement", titre: "Allotissement", badge: p.allotissement.length, contenu: allotissement },
        { id: "etiquettes", titre: "Étiquettes", badge: p.etiquettes.length, contenu: etiquettes },
      ]} />
    </>
  );
}
