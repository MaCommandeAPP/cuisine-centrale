import { exigerDroit } from "@/lib/auth";
import { adresseLogo } from "@/lib/logo";
import { idsClientsVisibles, perimetreLivraisons } from "@/lib/contexte";
import { planLivraisons, lignesBonLivraison, TEMPERATURE_MAX, depotCuisine } from "@/lib/livraisons";
import { lireParametres } from "@/lib/parametres";
import { versDate, aujourdhuiISO, formatDate, dateDansPhrase } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";

const COMPOSANTES = ["Entrée", "Plat", "Garniture", "Fromage / Laitage", "Laitage", "Dessert"];

// Feuilles de route (une par tournée) suivies des bons de livraison de chaque arrêt
export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; tournee?: string; bons?: string }> }) {
  const u = await exigerDroit("livraisons");
  const sp = await searchParams;
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const date = versDate(dateISO);
  const per = await perimetreLivraisons(u);
  const [plan, { prm }, logo] = await Promise.all([planLivraisons(date, per.visibles, per.filtre), depotCuisine(per.cuisine), adresseLogo()]);
  const tournees = plan.tournees.filter((t) => t.arrets.length && (!sp.tournee || t.id === Number(sp.tournee)));
  const avecBons = sp.bons !== "0";
  const bons = new Map<number, Awaited<ReturnType<typeof lignesBonLivraison>>>();
  if (avecBons) for (const t of tournees) for (const a of t.arrets) bons.set(a.etablissementId, await lignesBonLivraison(date, a.etablissementId));
  const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" });

  return (
    <div className="documents-livraison">
      <div className="no-print ligne" style={{ marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>Feuilles de route{avecBons && " et bons de livraison"}</h2>
        <span style={{ flex: 1 }} />
        <a className="bouton second" href={`?date=${dateISO}${sp.tournee ? `&tournee=${sp.tournee}` : ""}&bons=${avecBons ? 0 : 1}`}>{avecBons ? "Feuilles de route seules" : "Ajouter les bons de livraison"}</a>
        <BoutonImprimer libelle="Imprimer / PDF" principal />
      </div>
      {!tournees.length && <div className="carte">Aucune livraison prévue ce jour-là.</div>}
      {tournees.map((t) => (
        <div key={t.id}>
          <section className="feuille-route">
            <header className="fr-tete" style={{ borderColor: t.tournee.couleur }}>
              <div>
                <div className="fr-cuisine">{prm.nomCuisine}{prm.numeroAgrement && ` · Agrément ${prm.numeroAgrement}`}</div>
                <h1>Feuille de route · {t.tournee.nom}</h1>
                <div>{formatDate(date)}</div>
              </div>
              <table className="fr-infos"><tbody>
                <tr><th>Chauffeur</th><td>{t.chauffeur?.nom ?? "________________"}{t.chauffeur?.telephone && ` · ${t.chauffeur.telephone}`}</td></tr>
                <tr><th>Véhicule</th><td>{t.vehicule ? `${t.vehicule.nom} · ${t.vehicule.immatriculation}` : "________________"}</td></tr>
                <tr><th>Départ</th><td>{t.heureDepart} · retour prévu {t.retourPrevu}</td></tr>
                <tr><th>T° caisson départ</th><td>{t.tempDepart !== null ? `${t.tempDepart.toLocaleString("fr-FR")} °C` : "______ °C"}</td></tr>
              </tbody></table>
            </header>
            <table className="fr-arrets">
              <thead><tr><th>#</th><th>Heure prévue</th><th>Établissement</th><th>Consignes</th><th className="n">Midi</th><th className="n">Soir</th><th>Arrivée</th><th>T° (≤ {TEMPERATURE_MAX} °C)</th><th>Visa</th></tr></thead>
              <tbody>{t.arrets.map((a, i) => (
                <tr key={a.id}>
                  <td>{i + 1}</td><td>{a.heurePrevue}</td>
                  <td><strong>{a.etablissement.nom}</strong><br /><span className="muted">{a.etablissement.adresse}</span></td>
                  <td className="fr-consignes">{a.etablissement.consignesLivraison}{a.etablissement.contact && <><br />Contact : {a.etablissement.contact}</>}</td>
                  <td className="n">{a.portions.midi || ""}</td><td className="n">{a.portions.soir || ""}</td>
                  <td className="fr-case"></td><td className="fr-case"></td><td className="fr-case"></td>
                </tr>
              ))}</tbody>
              <tfoot><tr><td colSpan={4}>Total</td><td className="n">{t.arrets.reduce((s, a) => s + a.portions.midi, 0)}</td><td className="n">{t.arrets.reduce((s, a) => s + a.portions.soir, 0)}</td><td colSpan={3}></td></tr></tfoot>
            </table>
            <div className="fr-pied"><span>Retour cuisine : ____ h ____</span><span>T° caisson retour : ______ °C</span><span>Signature chauffeur :</span></div>
          </section>
          {avecBons && t.arrets.map((a) => {
            const b = bons.get(a.etablissementId) ?? [];
            return (
              <section key={a.id} className="bon-livraison">
                <header className="bl-tete">
                  <div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {logo && <img src={logo} alt="" className="facture-logo" />}
                    <div className="fr-cuisine">{prm.nomCuisine}</div>
                    <div className="muted">{prm.adresse}{prm.telephone && ` · ${prm.telephone}`}</div>
                    {prm.numeroAgrement && <div className="muted">Agrément sanitaire {prm.numeroAgrement}</div>}
                  </div>
                  <div className="bl-titre"><h1>Bon de livraison</h1><div>N° BL-{dateISO.replace(/-/g, "")}-{String(a.etablissementId).padStart(4, "0")}</div></div>
                </header>
                <div className="bl-dest">
                  <div><span className="muted">Livré à</span><strong>{a.etablissement.nom}</strong><div>{a.etablissement.adresse}</div></div>
                  <div><span className="muted">Livraison</span><strong>{formatDate(date)}</strong><div>{t.tournee.nom} · arrêt {t.arrets.indexOf(a) + 1} · {a.heurePrevue}</div></div>
                </div>
                {b.map((c) => (
                  <table key={`${c.date.toISOString()}-${c.repas}`} className="bl-lignes">
                    <thead><tr><th colSpan={7}>{c.repas === "MIDI" ? "Déjeuner" : "Dîner"} du {dateDansPhrase(c.date)}</th></tr>
                      <tr><th>Composante</th><th>Plat</th><th>Convive</th><th>Texture</th><th className="n">Portions</th><th>Lot</th><th>DLC</th></tr></thead>
                    <tbody>{c.lignes.sort((x, y) => COMPOSANTES.indexOf(x.composante) - COMPOSANTES.indexOf(y.composante)).map((l, k) => (
                      <tr key={k}><td>{l.composante}</td><td>{l.plat}</td><td>{l.convive}</td><td>{l.texture}</td><td className="n">{l.quantite}</td><td>{l.lot}</td><td>{fmt.format(l.dlc)}</td></tr>
                    ))}</tbody>
                  </table>
                ))}
                <div className="bl-reception">
                  <div><span>Heure de livraison</span><strong>{a.livreLe ? new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(a.livreLe) : ""}</strong></div>
                  <div><span>T° des produits (≤ {TEMPERATURE_MAX} °C)</span><strong>{a.temperature !== null ? `${a.temperature.toLocaleString("fr-FR")} °C` : ""}</strong></div>
                  <div><span>Réceptionné par</span><strong>{a.receptionnaire ?? ""}</strong></div>
                  <div className="bl-large"><span>Réserves (manquant, casse, température…)</span><strong>{a.reserves ?? ""}</strong></div>
                  <div><span>Signature et cachet de l'établissement</span><strong></strong></div>
                  <div><span>Signature du chauffeur</span><strong></strong></div>
                </div>
                <p className="bl-mention">{prm.conservation ?? "À conserver entre 0 et +3 °C."} Produits en liaison froide : à consommer avant la DLC indiquée.</p>
              </section>
            );
          })}
        </div>
      ))}
    </div>
  );
}
