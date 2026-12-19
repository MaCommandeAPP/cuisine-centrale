import { exigerEspaceHaccp, parametresHaccp, ETAPES_CUISSON, CATEGORIES_NC, FREQUENCES } from "@/lib/haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, versISO, ajouterJours, formatDate } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";
const dh = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });
const j = (d: Date | null) => (d ? versISO(d).split("-").reverse().join("/") : "");
const SECTIONS: Record<string, string> = { receptions: "Réceptions et lots", temperatures: "Températures", cuissons: "Cuissons et refroidissements", temoins: "Plats témoins", nettoyage: "Nettoyage", tracabilite: "Lots utilisés", nc: "Non-conformités", controles: "Contrôles", livraisons: "Livraisons" };

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ du?: string; au?: string; s?: string | string[] }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const iso = (s?: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s ?? "") ? s! : null);
  const au = iso(sp.au) ?? aujourdhuiISO();
  const du = iso(sp.du) ?? versISO(ajouterJours(versDate(au), -6));
  const choix = sp.s ? (Array.isArray(sp.s) ? sp.s : [sp.s]).filter((x) => SECTIONS[x]) : Object.keys(SECTIONS).filter((k) => k !== "livraisons" || ctx.cuisine);
  const voir = (k: string) => choix.includes(k);
  const dDu = versDate(du), dAu = versDate(au), finAu = ajouterJours(dAu, 1);
  const enDate = { gte: dDu, lte: dAu }, enInstant = { gte: dDu, lt: finAu };
  const e = ctx.espace;
  const p = await parametresHaccp(e);
  const [receptions, releves, cuissons, temoins, nettoyages, utilisations, ncs, controles, tournees] = await Promise.all([
    voir("receptions") ? db.haccpReception.findMany({ where: { espace: e, le: enInstant }, include: { lots: true }, orderBy: { le: "asc" } }) : [],
    voir("temperatures") ? db.haccpReleve.findMany({ where: { equipement: { espace: e }, le: enInstant }, include: { equipement: true }, orderBy: { le: "asc" } }) : [],
    voir("cuissons") ? db.haccpCuisson.findMany({ where: { espace: e, date: enDate }, orderBy: [{ date: "asc" }, { le: "asc" }] }) : [],
    voir("temoins") ? db.haccpPlatTemoin.findMany({ where: { espace: e, date: enDate }, orderBy: { date: "asc" } }) : [],
    voir("nettoyage") ? db.haccpNettoyage.findMany({ where: { tache: { espace: e }, date: enDate }, include: { tache: true }, orderBy: [{ date: "asc" }, { le: "asc" }] }) : [],
    voir("tracabilite") ? db.haccpUtilisation.findMany({ where: { lot: { espace: e }, date: enDate }, include: { lot: true }, orderBy: [{ date: "asc" }, { recetteNom: "asc" }] }) : [],
    voir("nc") ? db.haccpNonConformite.findMany({ where: { espace: e, le: enInstant }, orderBy: { le: "asc" } }) : [],
    voir("controles") ? db.haccpControle.findMany({ where: { espace: e, date: enDate }, orderBy: { date: "asc" } }) : [],
    voir("livraisons") && ctx.cuisine ? db.tourneeJour.findMany({ where: { date: enDate }, include: { tournee: true, chauffeur: true, arrets: { include: { etablissement: true }, orderBy: { ordre: "asc" } } }, orderBy: { date: "asc" } }) : [],
  ]);
  const Vide = ({ n }: { n: number }) => <tr><td colSpan={n} className="muted">Aucun enregistrement sur la période.</td></tr>;
  return (
    <div className="registre">
      <h2>Registre HACCP · {ctx.nom}</h2>
      <p className="sous">Du {formatDate(dDu).toLowerCase()} au {formatDate(dAu).toLowerCase()}. Document à présenter lors d&apos;un contrôle des services vétérinaires (DDPP) ; il s&apos;imprime ou s&apos;enregistre en PDF.</p>
      <form className="carte form-compact no-print">
        <label className="champ">Du<input type="date" name="du" defaultValue={du} /></label>
        <label className="champ">Au<input type="date" name="au" defaultValue={au} /></label>
        <div className="champ" style={{ flex: 1 }}>Sections
          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px" }}>
            {Object.entries(SECTIONS).filter(([k]) => k !== "livraisons" || ctx.cuisine).map(([k, v]) => <label key={k} className="case"><input type="checkbox" name="s" value={k} defaultChecked={voir(k)} /> {v}</label>)}
          </div>
        </div>
        <button className="second">Afficher</button>
        <BoutonImprimer libelle="Imprimer / PDF" principal />
      </form>

      {voir("receptions") && <><h3>Réceptions et lots</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Fournisseur</th><th>BL</th><th>T° camion</th><th>Produits (lot, DLC, T°)</th><th>Décision</th><th>Par</th></tr></thead>
        <tbody>{receptions.map((r) => (
          <tr key={r.id} className={r.conforme ? "" : "nc"}><td>{dh(r.le)}</td><td>{r.fournisseur}</td><td>{r.bonLivraison}</td><td>{r.tCamion ?? ""}</td>
            <td>{r.lots.map((l) => <div key={l.id}>{l.produitNom} · lot {l.numeroLot}{l.dlc ? ` · DLC ${j(l.dlc)}` : ""}{l.temperature !== null ? ` · ${l.temperature} °C` : ""}{!l.conforme && ` · refusé (${l.motif ?? ""})`}</div>)}</td>
            <td>{r.conforme ? "Acceptée" : "Réserves / refus"}{r.commentaire ? ` – ${r.commentaire}` : ""}</td><td>{r.auteur}</td></tr>
        ))}{receptions.length === 0 && <Vide n={7} />}</tbody></table></div></>}

      {voir("temperatures") && <><h3>Relevés de températures des enceintes</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Équipement</th><th>Limites</th><th>T° relevée</th><th>Action corrective</th><th>Par</th></tr></thead>
        <tbody>{releves.map((r) => (
          <tr key={r.id} className={r.conforme ? "" : "nc"}><td>{dh(r.le)}</td><td>{r.equipement.nom}</td><td>{r.equipement.tMin ?? "—"} / {r.equipement.tMax ?? "—"} °C</td><td>{r.valeur} °C</td><td>{r.action}</td><td>{r.auteur}</td></tr>
        ))}{releves.length === 0 && <Vide n={6} />}</tbody></table></div></>}

      {voir("cuissons") && <><h3>Cuissons, refroidissements, remises en température</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Plat</th><th>Étape</th><th>Début</th><th>Fin</th><th>Durée</th><th>Action</th><th>Par</th></tr></thead>
        <tbody>{cuissons.map((c) => (
          <tr key={c.id} className={c.conforme ? "" : "nc"}><td>{j(c.date)}</td><td>{c.recetteNom}</td><td>{ETAPES_CUISSON[c.etape] ?? c.etape}</td>
            <td>{c.tDebut !== null ? `${c.tDebut} °C` : ""} {c.heureDebut}</td><td>{c.tFin !== null ? `${c.tFin} °C` : ""} {c.heureFin}</td><td>{c.duree !== null ? `${c.duree} min` : ""}</td><td>{c.action}</td><td>{c.auteur}</td></tr>
        ))}{cuissons.length === 0 && <Vide n={8} />}</tbody></table></div></>}

      {voir("temoins") && <><h3>Plats témoins (conservation {p.joursPlatTemoin} jours)</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Repas</th><th>Plat</th><th>Prélevé</th><th>Détruit</th></tr></thead>
        <tbody>{temoins.map((t) => (
          <tr key={t.id}><td>{j(t.date)}</td><td>{t.repas === "SOIR" ? "Soir" : "Midi"}</td><td>{t.recetteNom}</td><td>{t.preleveLe ? `${dh(t.preleveLe)} · ${t.prelevePar ?? ""}` : "non prélevé"}</td><td>{t.detruitLe ? dh(t.detruitLe) : ""}</td></tr>
        ))}{temoins.length === 0 && <Vide n={5} />}</tbody></table></div></>}

      {voir("nettoyage") && <><h3>Plan de nettoyage et désinfection</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Zone</th><th>Élément</th><th>Fréquence</th><th>Fait</th><th>Commentaire</th><th>Par</th></tr></thead>
        <tbody>{nettoyages.map((n) => (
          <tr key={n.id} className={n.fait ? "" : "nc"}><td>{j(n.date)}</td><td>{n.tache.zone}</td><td>{n.tache.element}</td><td>{FREQUENCES[n.tache.frequence] ?? n.tache.frequence}</td><td>{n.fait ? "Oui" : "Non"}</td><td>{n.commentaire}</td><td>{n.auteur}</td></tr>
        ))}{nettoyages.length === 0 && <Vide n={7} />}</tbody></table></div></>}

      {voir("tracabilite") && <><h3>Traçabilité : lots utilisés en production</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Production</th><th>Repas</th><th>Recette</th><th>Produit</th><th>Lot</th><th>DLC</th><th>Quantité</th></tr></thead>
        <tbody>{utilisations.map((u) => (
          <tr key={u.id}><td>{j(u.date)}</td><td>{u.repas === "SOIR" ? "Soir" : "Midi"}</td><td>{u.recetteNom}</td><td>{u.lot.produitNom}</td><td>{u.lot.numeroLot}</td><td>{j(u.lot.dlc)}</td><td>{Math.round(u.quantite * 10) / 10} {u.lot.unite}</td></tr>
        ))}{utilisations.length === 0 && <Vide n={7} />}</tbody></table></div></>}

      {voir("nc") && <><h3>Non-conformités et actions correctives</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Catégorie</th><th>Description</th><th>Action corrective</th><th>Statut</th></tr></thead>
        <tbody>{ncs.map((n) => (
          <tr key={n.id}><td>{dh(n.le)}</td><td>{CATEGORIES_NC[n.categorie] ?? n.categorie}</td><td>{n.description}</td><td>{n.action}</td><td>{n.statut === "TRAITEE" ? `Traitée le ${n.clotureeLe ? dh(n.clotureeLe) : ""}` : "Ouverte"}</td></tr>
        ))}{ncs.length === 0 && <Vide n={5} />}</tbody></table></div></>}

      {voir("controles") && <><h3>Contrôles périodiques</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Type</th><th>Objet</th><th>Valeur</th><th>Résultat</th><th>Prestataire</th><th>Prochain</th></tr></thead>
        <tbody>{controles.map((c) => (
          <tr key={c.id} className={c.conforme ? "" : "nc"}><td>{j(c.date)}</td><td>{c.type}</td><td>{c.libelle}</td><td>{c.valeur ?? ""}</td><td>{c.resultat}</td><td>{c.prestataire}</td><td>{j(c.prochain)}</td></tr>
        ))}{controles.length === 0 && <Vide n={7} />}</tbody></table></div></>}

      {voir("livraisons") && ctx.cuisine && <><h3>Livraisons (seuil {p.tLivraisonMax} °C)</h3><div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Tournée</th><th>Chauffeur</th><th>Caisson au départ</th><th>Établissement</th><th>T° livraison</th><th>Réceptionnaire</th></tr></thead>
        <tbody>{tournees.flatMap((t) => t.arrets.filter((a) => a.livreLe).map((a) => (
          <tr key={a.id} className={a.temperature !== null && a.temperature > p.tLivraisonMax ? "nc" : ""}><td>{j(t.date)}</td><td>{t.tournee.nom}</td><td>{t.chauffeur?.nom}</td><td>{t.tempDepart ?? ""}</td><td>{a.etablissement.nom}</td><td>{a.temperature ?? ""}</td><td>{a.receptionnaire}</td></tr>
        )))}{tournees.every((t) => t.arrets.every((a) => !a.livreLe)) && <Vide n={7} />}</tbody></table></div></>}
    </div>
  );
}
