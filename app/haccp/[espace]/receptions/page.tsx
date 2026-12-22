import Link from "next/link";
import { exigerEspaceHaccp, parametresHaccp } from "@/lib/haccp";
import { enregistrerReception, ajusterLot } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { formatDate, aujourdhuiISO, versDate, ajouterJours } from "@/lib/dates";
import { UNITES } from "@/lib/constantes";

export const dynamic = "force-dynamic";
const dh = (d: Date) => d.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ ok?: string; nc?: string; erreur?: string; lignes?: string; tous?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const p = await parametresHaccp(ctx.espace);
  const nbLignes = Math.min(40, Math.max(3, Number(sp.lignes) || 6));
  const [fournisseurs, produits, receptions, lots] = await Promise.all([
    db.fournisseur.findMany({ orderBy: { nom: "asc" } }),
    db.produit.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true, uniteBase: true } }),
    db.haccpReception.findMany({ where: { espace: ctx.espace }, orderBy: { le: "desc" }, take: 15, include: { lots: true } }),
    db.haccpLot.findMany({ where: { espace: ctx.espace, ...(sp.tous ? {} : { restant: { gt: 0 } }) }, orderBy: [{ dlc: { sort: "asc", nulls: "last" } }], take: 200 }),
  ]);
  const aujourd = versDate(aujourdhuiISO());
  const b = `/haccp/${ctx.espace}`;
  return (
    <>
      <h2>Réception des marchandises et lots</h2>
      <p className="sous">Contrôle à réception (température, emballages, étiquetage, DLC) et enregistrement des numéros de lot : c&apos;est la base de la traçabilité.{ctx.cuisine ? " Les quantités acceptées entrent en stock dans le catalogue produits." : ""}</p>
      {sp.ok && <div className="ok">Réception enregistrée, lots créés.</div>}
      {sp.nc && <div className="erreur">Réception non conforme : une non-conformité a été ouverte. <Link href={`${b}/non-conformites`}>La traiter</Link></div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}

      <form action={enregistrerReception} className="carte">
        <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="nbLignes" value={nbLignes} />
        <h3 style={{ marginTop: 0 }}>Nouvelle réception</h3>
        <div className="ligne">
          <label className="champ">Fournisseur<select name="fournisseurId" defaultValue=""><option value="">Autre (saisir)…</option>{fournisseurs.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>
          <label className="champ">ou autre fournisseur<input name="fournisseurLibre" placeholder="nom du fournisseur" /></label>
          <label className="champ">N° de bon de livraison<input name="bonLivraison" /></label>
          <label className="champ">T° du camion (°C)<input name="tCamion" inputMode="decimal" className="petit" /></label>
        </div>
        <fieldset className="coches"><legend>Contrôles à réception</legend>
          {p.pointsReception.map((pt) => <label key={pt} className="coche"><input type="checkbox" name="points" value={pt} defaultChecked /> {pt}</label>)}
        </fieldset>
        <div style={{ overflowX: "auto" }}><table className="table-haccp lignes-progressives">
          <thead><tr><th>Produit</th><th>N° de lot</th><th>DLC / DDM</th><th>Quantité</th><th>Unité</th><th>T° (°C)</th><th>Surgelé</th><th>Origine</th><th>Refusé</th></tr></thead>
          <tbody>{Array.from({ length: nbLignes }, (_, k) => (
            <tr key={k}>
              <td><select name={`produit_${k}`} defaultValue=""><option value="">—</option>{produits.map((x) => <option key={x.id} value={x.id}>{x.nom} ({x.uniteBase})</option>)}</select><input name={`produitLibre_${k}`} placeholder="ou hors catalogue" className="nom-libre" /></td>
              <td><input name={`lot_${k}`} className="moyen" /></td>
              <td><input name={`dlc_${k}`} type="date" /></td>
              <td><input name={`quantite_${k}`} inputMode="decimal" className="petit" /></td>
              <td><select name={`unite_${k}`} defaultValue="g">{UNITES.map((u) => <option key={u}>{u}</option>)}</select></td>
              <td><input name={`temperature_${k}`} inputMode="decimal" className="petit" /></td>
              <td><input type="checkbox" name={`surgele_${k}`} aria-label="Surgelé" /></td>
              <td><input name={`origine_${k}`} className="petit" placeholder="France" /></td>
              <td><input type="checkbox" name={`refuse_${k}`} aria-label="Refusé" /></td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="muted petit-texte">Quantité dans l&apos;unité du produit au catalogue (g, ml ou pièce). Seuils : frais ≤ {p.tReceptionFrais} °C, surgelés ≤ {p.tReceptionSurgele} °C. <Link href={`${b}/receptions?lignes=${nbLignes + 6}`}>Plus de lignes</Link></p>
        <label className="champ plein">Commentaire / mesures prises<input name="commentaire" /></label>
        <p><button>Enregistrer la réception</button></p>
      </form>

      <h3>Lots {sp.tous ? "(tous)" : "en stock"}</h3>
      <p><Link href={sp.tous ? `${b}/receptions` : `${b}/receptions?tous=1`}>{sp.tous ? "Seulement les lots en stock" : "Voir aussi les lots épuisés"}</Link></p>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Produit</th><th>Lot</th><th>DLC</th><th className="n">Reçu</th><th className="n">Restant</th><th>Réception</th><th>Conformité</th><th></th></tr></thead>
        <tbody>{lots.map((l) => {
          const depasse = l.dlc && l.dlc < aujourd;
          const proche = l.dlc && !depasse && l.dlc <= ajouterJours(aujourd, p.alerteDlcJours);
          return (
            <tr key={l.id} className={depasse || !l.conforme ? "nc" : ""}>
              <td>{l.produitNom}</td><td><Link href={`${b}/tracabilite?lot=${encodeURIComponent(l.numeroLot)}`}><code>{l.numeroLot}</code></Link></td>
              <td>{l.dlc ? <span className={`badge ${depasse ? "rouge" : proche ? "orange" : "gris"}`}>{formatDate(l.dlc).toLowerCase()}</span> : "—"}</td>
              <td className="n">{l.quantite.toLocaleString("fr-FR")} {l.unite}</td><td className="n">{l.restant.toLocaleString("fr-FR")} {l.unite}</td>
              <td className="muted">{dh(l.creeLe)}</td>
              <td>{l.conforme ? <span className="badge vert">conforme</span> : <span className="badge rouge" title={l.motif ?? ""}>{l.motif}</span>}</td>
              <td><form action={ajusterLot} className="form-compact"><input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="id" value={l.id} /><input name="restant" inputMode="decimal" className="petit" placeholder="restant" aria-label="Ajuster le restant" /><button className="second petit-bouton">Ajuster</button></form></td>
            </tr>
          );
        })}
        {lots.length === 0 && <tr><td colSpan={8} className="muted">Aucun lot.</td></tr>}</tbody>
      </table></div>

      <h3>Dernières réceptions</h3>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Date</th><th>Fournisseur</th><th>BL</th><th>T° camion</th><th>Produits</th><th>Contrôle</th><th>Par</th></tr></thead>
        <tbody>{receptions.map((r) => (
          <tr key={r.id} className={r.conforme ? "" : "nc"}>
            <td>{dh(r.le)}</td><td>{r.fournisseur}</td><td>{r.bonLivraison ?? "—"}</td><td>{r.tCamion !== null ? `${r.tCamion} °C` : "—"}</td>
            <td className="petit-texte">{r.lots.map((l) => `${l.produitNom} (${l.numeroLot})`).join(", ")}</td>
            <td>{r.conforme ? <span className="badge vert">conforme</span> : <span className="badge rouge">non conforme</span>}</td><td className="muted">{r.auteur}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
