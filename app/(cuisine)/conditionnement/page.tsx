import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { filtreCommandesClients } from "@/lib/contexte";
import { planConditionnement } from "@/lib/conditionnement";
import { grammes, libelleGn } from "@/lib/conditionnement-calcul";
import { aujourdhuiISO, versDate, ajouterJours, versISO, formatDate } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";
import type { Repas } from "@prisma/client";

export const dynamic = "force-dynamic";

// Plan de conditionnement : pour chaque plat et chaque client, le poids à conditionner et le bac GN qui en découle
export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; repas?: string }> }) {
  const u = await exigerDroit("production");
  const sp = await searchParams;
  const dateISO = sp.date ?? versISO(ajouterJours(versDate(aujourdhuiISO()), 1));
  const repas = (sp.repas === "SOIR" ? "SOIR" : "MIDI") as Repas;
  const date = versDate(dateISO);
  const p = await planConditionnement(date, repas, await filtreCommandesClients(u));
  const totalBacs = p.totaux.reduce((s, t) => s + t.bacs, 0);
  const individuels = p.lots.filter((l) => l.choix.hors === "INDIVIDUEL").length;

  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Plan de conditionnement</h2>
          <p className="sous">{formatDate(date)} · {repas === "MIDI" ? "midi" : "soir"} · {p.nbClients} client(s) · bacs gastronormes choisis d&apos;après le grammage par portion de la fiche recette, selon le convive</p>
        </div>
        <div className="ligne no-print">
          <Link className="bouton second" href="/conditionnement/regles">Règles par grammage</Link>
          <Link className="bouton second" href="/conditionnement/formats">Formats GN</Link>
        </div>
      </div>
      <form className="ligne no-print">
        <input type="date" name="date" defaultValue={dateISO} />
        <select name="repas" defaultValue={repas}><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select>
        <button className="second">Calculer</button>
        <BoutonImprimer />
      </form>

      {p.lots.length === 0 ? <div className="carte"><p className="muted">Aucune commande pour ce service.</p></div> : (
        <>
          <div className="kpis">
            <div><strong>{totalBacs}</strong><span>bacs GN à préparer</span></div>
            {p.totaux.map((t) => <div key={`${t.format}|${t.profondeur}`}><strong>{t.bacs}</strong><span>{libelleGn(t.format, t.profondeur)}</span></div>)}
            {individuels > 0 && <div><strong>{individuels}</strong><span>lot(s) hors GN (individuel)</span></div>}
            {p.sansRegle > 0 && <div className="kpi-alerte"><strong>{p.sansRegle}</strong><span>lot(s) sans règle</span></div>}
            {p.sansPoids > 0 && <div className="kpi-alerte"><strong>{p.sansPoids}</strong><span>lot(s) sans grammage</span></div>}
          </div>
          {p.sansRegle > 0 && <div className="alerte">Certains grammages ne tombent dans aucune tranche. <Link href="/conditionnement/regles">Compléter les règles par grammage</Link>.</div>}
          {p.alertes.length > 0 && <div className="alerte"><strong>Poids à vérifier dans les fiches recettes :</strong><ul>{p.alertes.map((a) => <li key={a}>{a}</li>)}</ul></div>}

          {p.plats.map((pl) => {
            const bacs = pl.lots.reduce((s, l) => s + l.choix.bacs, 0);
            return (
              <div className="carte" key={`${pl.recette}|${pl.texture}`} style={{ breakInside: "avoid" }}>
                <h3 style={{ marginTop: 0 }}>{pl.recette} <span className="badge">{pl.composante}</span>{pl.texture !== "Normale" && <span className="badge orange">{pl.texture}</span>} <span className="muted" style={{ fontWeight: 400, fontSize: 13 }}>· {pl.lots.reduce((s, l) => s + l.portions, 0)} portions · {grammes(pl.lots.reduce((s, l) => s + l.poids, 0))} · {bacs} bac(s)</span></h3>
                <div className="tableau">
                  <table>
                    <thead><tr><th>Client</th><th>Tournée</th><th>Convive</th><th className="n">Grammage FR</th><th className="n">Portions</th><th className="n">Poids total</th><th>Conditionnement</th><th className="n">Portions par bac</th></tr></thead>
                    <tbody>
                      {pl.lots.map((l) => (
                        <tr key={`${l.etablissementId}|${l.convive}`}>
                          <td><strong>{l.client}</strong></td>
                          <td>{l.tournee ?? <span className="muted">—</span>}</td>
                          <td>{l.convive}</td>
                          <td className="n">{l.grammage ? `${l.grammage} g` : "—"}</td>
                          <td className="n">{l.portions}</td>
                          <td className="n">{grammes(l.poids)}</td>
                          <td>{l.choix.hors === "SANS_REGLE" ? <span className="badge rouge">aucune règle</span> : l.choix.hors === "SANS_POIDS" ? <span className="badge rouge">grammage à saisir</span> : <>{l.choix.bacs > 1 && <strong>{l.choix.bacs} × </strong>}{libelleGn(l.choix.format, l.choix.profondeur)}</>}</td>
                          <td className="n">{l.choix.bacs > 0 ? l.choix.parBac : ""}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </>
      )}
    </>
  );
}
