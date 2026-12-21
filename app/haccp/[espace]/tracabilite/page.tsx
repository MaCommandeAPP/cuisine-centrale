import Link from "next/link";
import type { Repas } from "@prisma/client";
import { exigerEspaceHaccp, besoinsParRecette, tracerLot, recettesDuJour } from "@/lib/haccp";
import { affecterLotsAuto, ajouterUtilisation, retirerUtilisation } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, ajouterJours, formatDate, versISO } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";
const fmt = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });

type SP = { date?: string; repas?: string; lot?: string; etab?: string; conso?: string; affecte?: string; manquants?: string; erreur?: string };

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<SP> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const b = `/haccp/${ctx.espace}`;
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const repas: Repas = sp.repas === "SOIR" ? "SOIR" : "MIDI";
  const dateProd = versDate(jour);
  const conso = ctx.cuisine ? ajouterJours(dateProd, 1) : dateProd;
  const [besoins, utilisations, lotsDispo, recettesJour, recettes] = await Promise.all([
    ctx.cuisine ? besoinsParRecette(conso, repas, ctx.siteId) : Promise.resolve([]),
    db.haccpUtilisation.findMany({ where: { date: dateProd, repas, lot: { espace: ctx.espace } }, include: { lot: true }, orderBy: { id: "asc" } }),
    db.haccpLot.findMany({ where: { espace: ctx.espace, restant: { gt: 0 } }, orderBy: [{ produitNom: "asc" }, { dlc: { sort: "asc", nulls: "last" } }] }),
    recettesDuJour(ctx, jour),
    db.recette.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
  ]);
  const trace = sp.lot ? await tracerLot(ctx.espace, sp.lot, ctx.cuisine) : null;
  const etabs = ctx.cuisine ? await db.etablissement.findMany({ where: { actif: true, ...(ctx.siteId ? { cuisineId: ctx.siteId } : {}) }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }) : [];
  // Traçabilité ascendante : établissement → plats commandés → lots utilisés
  let ascendante: { plat: string; portions: number; lots: { produit: string; lot: string; dlc: Date | null; fournisseur: string | null }[] }[] | null = null;
  if (ctx.cuisine && sp.etab && sp.conso) {
    const dConso = versDate(sp.conso);
    const commande = await db.commande.findFirst({ where: { etablissementId: Number(sp.etab), date: dConso, repas: sp.repas === "SOIR" ? "SOIR" : "MIDI" }, include: { lignes: { include: { recette: { include: { liees: true } } } } } });
    const parPlat = new Map<number, { plat: string; portions: number; ids: number[] }>();
    for (const l of commande?.lignes ?? []) { const v = parPlat.get(l.recetteId) ?? { plat: l.recette.nom, portions: 0, ids: [l.recetteId, ...l.recette.liees.map((x) => x.enfantId)] }; v.portions += l.quantite; parPlat.set(l.recetteId, v); }
    const us = await db.haccpUtilisation.findMany({ where: { date: ajouterJours(dConso, -1), repas: sp.repas === "SOIR" ? "SOIR" : "MIDI", lot: { espace: ctx.espace } }, include: { lot: { include: { reception: true } } } });
    ascendante = [...parPlat.values()].map((v) => ({
      plat: v.plat, portions: v.portions,
      lots: [...new Map(us.filter((u) => u.recetteId !== null && v.ids.includes(u.recetteId)).map((u) => [u.lotId, { produit: u.lot.produitNom, lot: u.lot.numeroLot, dlc: u.lot.dlc, fournisseur: u.lot.reception?.fournisseur ?? null }])).values()],
    }));
  }
  const produitsBesoin = [...new Map(besoins.map((x) => [x.produitId, x])).values()];
  const affecte = (produitId: number, recetteId: number) => utilisations.filter((u) => u.lot.produitId === produitId && u.recetteId === recetteId);
  const caches = <><input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="date" value={jour} /><input type="hidden" name="repas" value={repas} /><input type="hidden" name="retour" value={`${b}/tracabilite?date=${jour}&repas=${repas}`} /></>;

  return (
    <>
      <div className="entete-page">
        <div><h2>Traçabilité</h2>
          <p className="sous">Lots de chaque produit utilisés pour la production du jour{ctx.cuisine ? ", calculée à partir des commandes passées sur les menus" : ""}, puis recherche d&apos;un lot jusqu&apos;aux établissements livrés (traçabilité descendante) ou d&apos;un repas jusqu&apos;aux lots (ascendante).</p></div>
        <BoutonImprimer />
      </div>
      <form className="ligne no-print">
        <label className="champ">Date de production<input type="date" name="date" defaultValue={jour} /></label>
        <label className="champ">Repas<select name="repas" defaultValue={repas}><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select></label>
        <button className="second">Afficher</button>
      </form>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.affecte && <div className={sp.manquants ? "alerte" : "ok"}>{sp.manquants ? `Lots affectés. Pas assez de lots en stock pour : ${sp.manquants}. Enregistrez la réception de ces produits, ou affectez un lot à la main.` : "Tous les besoins sont couverts par des lots en stock (DLC la plus courte en premier)."}</div>}

      {ctx.cuisine && (
        <div className="carte">
          <div className="entete-menu">
            <div><strong>Production du {formatDate(dateProd).toLowerCase()} ({repas === "SOIR" ? "soir" : "midi"})</strong><div className="muted">pour la consommation du {formatDate(conso).toLowerCase()} · {produitsBesoin.length} produit(s), {new Set(besoins.map((x) => x.recetteId)).size} recette(s)</div></div>
            {besoins.length > 0 && <form action={affecterLotsAuto} className="no-print">{caches}<button>Affecter les lots automatiquement</button></form>}
          </div>
          {besoins.length === 0 ? <p className="muted">Aucune commande à produire pour ce repas.</p> : (
            <table className="table-haccp">
              <thead><tr><th>Produit</th><th>Recette</th><th className="n">Besoin</th><th>Lots utilisés</th><th className="no-print">Affecter un lot</th></tr></thead>
              <tbody>{besoins.sort((x, y) => x.produit.localeCompare(y.produit) || x.recette.localeCompare(y.recette)).map((x) => {
                const us = affecte(x.produitId, x.recetteId);
                const couvert = us.reduce((s, u) => s + u.quantite, 0);
                const lots = lotsDispo.filter((l) => l.produitId === x.produitId);
                return (
                  <tr key={`${x.produitId}-${x.recetteId}`} className={couvert < x.quantite ? "nc" : ""}>
                    <td>{x.produit}</td><td>{x.recette}</td><td className="n">{fmt(x.quantite)} {x.unite}</td>
                    <td>{us.length === 0 ? <span className="badge orange">aucun lot</span> : us.map((u) => (
                      <form key={u.id} action={retirerUtilisation} className="lot-utilise">{caches}<input type="hidden" name="id" value={u.id} />
                        <Link href={`${b}/tracabilite?lot=${encodeURIComponent(u.lot.numeroLot)}`}><code>{u.lot.numeroLot}</code></Link> {fmt(u.quantite)} {u.lot.unite}{u.lot.dlc ? ` · DLC ${versISO(u.lot.dlc).split("-").reverse().join("/")}` : ""}
                        <button className="lien-bouton no-print" title="Retirer">×</button>
                      </form>
                    ))}</td>
                    <td className="no-print">{lots.length > 0 ? (
                      <form action={ajouterUtilisation} className="form-compact">{caches}<input type="hidden" name="recetteId" value={x.recetteId} />
                        <select name="lotId">{lots.map((l) => <option key={l.id} value={l.id}>{l.numeroLot} · reste {fmt(l.restant)}{l.dlc ? ` · ${versISO(l.dlc).split("-").reverse().join("/")}` : ""}</option>)}</select>
                        <input name="quantite" inputMode="decimal" className="petit" defaultValue={Math.max(0, Math.round(x.quantite - couvert)) || ""} />
                        <button className="second petit-bouton">+</button>
                      </form>
                    ) : <span className="muted petit-texte">aucun lot en stock</span>}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          )}
        </div>
      )}

      {!ctx.cuisine && (
        <div className="carte">
          <strong>Lots utilisés le {formatDate(dateProd).toLowerCase()} ({repas === "SOIR" ? "soir" : "midi"})</strong>
          <table className="table-haccp"><tbody>{utilisations.map((u) => (
            <tr key={u.id}><td>{u.recetteNom}</td><td>{u.lot.produitNom}</td><td><code>{u.lot.numeroLot}</code></td><td className="n">{fmt(u.quantite)} {u.lot.unite}</td>
              <td><form action={retirerUtilisation}>{caches}<input type="hidden" name="id" value={u.id} /><button className="lien-bouton">Retirer</button></form></td></tr>
          ))}{utilisations.length === 0 && <tr><td className="muted">Aucun lot enregistré pour ce repas.</td></tr>}</tbody></table>
          <form action={ajouterUtilisation} className="form-compact no-print">{caches}
            <label className="champ">Plat<select name="recetteId" defaultValue="">
              <option value="">Autre / production</option>
              {recettesJour.liste.length > 0 && <optgroup label="Menu du jour">{recettesJour.liste.map((x) => <option key={`${x.recetteId}${x.repas}`} value={x.recetteId}>{x.nom}</option>)}</optgroup>}
              <optgroup label="Toutes les fiches">{recettes.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</optgroup>
            </select></label>
            <label className="champ">Lot<select name="lotId" required>{lotsDispo.map((l) => <option key={l.id} value={l.id}>{l.produitNom} · {l.numeroLot} · reste {fmt(l.restant)} {l.unite}</option>)}</select></label>
            <label className="champ">Quantité<input name="quantite" inputMode="decimal" className="petit" required /></label>
            <button className="second">Ajouter</button>
          </form>
        </div>
      )}

      <h3>Rechercher un lot (traçabilité descendante)</h3>
      <form className="ligne no-print"><input type="hidden" name="date" value={jour} /><input type="hidden" name="repas" value={repas} />
        <label className="champ">Numéro de lot<input name="lot" defaultValue={sp.lot ?? ""} required /></label><button className="second">Rechercher</button>
      </form>
      {trace && trace.length === 0 && <div className="alerte">Aucun lot « {sp.lot} » enregistré.</div>}
      {trace?.map(({ lot, usages }) => (
        <div key={lot.id} className="carte">
          <strong>{lot.produitNom} · lot <code>{lot.numeroLot}</code></strong>
          <div className="muted">Reçu le {lot.creeLe.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}{lot.reception ? ` de ${lot.reception.fournisseur}${lot.reception.bonLivraison ? ` (BL ${lot.reception.bonLivraison})` : ""}` : ""} · {fmt(lot.quantite)} {lot.unite}{lot.dlc ? ` · DLC ${formatDate(lot.dlc).toLowerCase()}` : ""}{lot.temperature !== null ? ` · ${lot.temperature} °C à réception` : ""} · reste {fmt(lot.restant)} {lot.unite}</div>
          {usages.length === 0 ? <p className="muted">Ce lot n&apos;a encore été utilisé dans aucune production.</p> : (
            <table className="table-haccp">
              <thead><tr><th>Production</th><th>Recette</th><th className="n">Quantité</th><th>Établissements livrés</th></tr></thead>
              <tbody>{usages.map((u) => (
                <tr key={u.id}>
                  <td>{formatDate(u.date).toLowerCase()} · {u.repas === "SOIR" ? "soir" : "midi"}{ctx.cuisine ? <div className="muted petit-texte">consommé le {formatDate(u.consommation).toLowerCase()}</div> : null}</td>
                  <td>{u.recetteNom}</td><td className="n">{fmt(u.quantite)} {lot.unite}</td>
                  <td>{u.etablissements.length === 0 ? <span className="muted">—</span> : u.etablissements.map((e) => <div key={e.nom}>{e.nom} · {e.portions} portion(s){e.livraison ? ` · livré ${e.livraison}` : ""}{e.temperature !== null ? ` · ${e.temperature} °C` : ""}</div>)}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </div>
      ))}

      {ctx.cuisine && (
        <>
          <h3>Un repas livré : quels lots ? (traçabilité ascendante)</h3>
          <form className="ligne no-print"><input type="hidden" name="date" value={jour} />
            <label className="champ">Établissement<select name="etab" defaultValue={sp.etab ?? ""} required><option value="">Choisir…</option>{etabs.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></label>
            <label className="champ">Date de consommation<input type="date" name="conso" defaultValue={sp.conso ?? versISO(conso)} required /></label>
            <label className="champ">Repas<select name="repas" defaultValue={repas}><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select></label>
            <button className="second">Afficher</button>
          </form>
          {ascendante && (ascendante.length === 0 ? <div className="alerte">Aucune commande pour cet établissement ce jour-là.</div> : (
            <div className="tableau"><table className="table-haccp">
              <thead><tr><th>Plat</th><th className="n">Portions</th><th>Lots (produit, n° de lot, DLC, fournisseur)</th></tr></thead>
              <tbody>{ascendante.map((a) => (
                <tr key={a.plat}><td>{a.plat}</td><td className="n">{a.portions}</td>
                  <td>{a.lots.length === 0 ? <span className="badge orange">lots non affectés</span> : a.lots.map((l) => <div key={l.lot + l.produit}>{l.produit} · <code>{l.lot}</code>{l.dlc ? ` · DLC ${versISO(l.dlc).split("-").reverse().join("/")}` : ""}{l.fournisseur ? ` · ${l.fournisseur}` : ""}</div>)}</td></tr>
              ))}</tbody>
            </table></div>
          ))}
        </>
      )}
    </>
  );
}
