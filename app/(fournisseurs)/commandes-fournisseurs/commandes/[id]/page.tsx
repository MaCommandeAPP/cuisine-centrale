import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { contexteCommandes, STATUTS_CF, MODES_ENVOI, JOURS, totalLignes, euros, premiereLivraison } from "@/lib/commandes-fournisseurs";
import { ajouterLigne, enregistrerBrouillon, envoyerCommande, confirmerCommande, annulerCommande, dupliquerCommande, receptionnerCommande } from "@/lib/actions-commandes-fournisseurs";
import { smtpConfigure } from "@/lib/acces";
import { formatDate, formatDateHeure, versISO } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";

const ETAPES = ["BROUILLON", "ENVOYEE", "CONFIRMEE", "RECUE"];
const MESSAGES: Record<string, string> = {
  email: "Bon de commande envoyé par e-mail au fournisseur.",
  "sans-smtp": "Commande marquée envoyée. Aucun serveur d'e-mail n'est configuré : imprimez le bon ou transmettez-le vous-même.",
  edi: "Commande marquée envoyée. Téléchargez le fichier EDI et déposez-le sur la plateforme EDI du fournisseur.",
  manuel: "Commande marquée envoyée (portail ou téléphone).",
};

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string; ok?: string; envoye?: string; recu?: string }> }) {
  const { where, site: monSite } = await contexteCommandes();
  const id = Number((await params).id) || 0;
  const sp = await searchParams;
  const c = await db.commandeFournisseur.findFirst({
    where: { id, ...where },
    include: { fournisseur: true, site: true, lignes: { include: { produit: true }, orderBy: { id: "asc" } } },
  });
  if (!c) redirect("/commandes-fournisseurs/commandes");
  const produits = c.statut === "BROUILLON" ? await db.produit.findMany({ where: { actif: true }, orderBy: [{ nom: "asc" }] }) : [];
  const sousTotal = totalLignes(c.lignes);
  const f = c.fournisseur;
  const sousFranco = f.franco > 0 && sousTotal < f.franco;
  const etape = c.statut === "PARTIELLE" ? 2 : ETAPES.indexOf(c.statut);
  const aRecevoir = ["ENVOYEE", "CONFIRMEE", "PARTIELLE"].includes(c.statut);
  const pour = c.site?.nom ?? (monSite?.nom ?? "Cuisine centrale");
  const haccp = !c.siteId || c.site?.modules.includes("haccp");
  const achats = c.site?.modules.includes("achats");
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>{c.numero} <span className={`badge ${STATUTS_CF[c.statut].classe}`}>{STATUTS_CF[c.statut].libelle}</span></h2>
          <p className="sous">{f.nom} · pour {pour} · livraison {formatDate(c.dateLivraison).toLowerCase()} · créé par {c.creePar} le {formatDateHeure(c.creeLe)}{c.envoyeLe ? ` · envoyé le ${formatDateHeure(c.envoyeLe)}` : ""}</p>
        </div>
        <div className="ligne no-print">
          <Link className="bouton second" href={`/commandes-fournisseurs/commandes/${c.id}/imprimer`}>Bon imprimable</Link>
          {c.lignes.length > 0 && <a className="bouton second" href={`/commandes-fournisseurs/commandes/${c.id}/edi`}>Fichier EDI</a>}
          <form action={dupliquerCommande}><input type="hidden" name="id" value={c.id} /><button className="second">Dupliquer</button></form>
        </div>
      </div>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok && <div className="ok">Brouillon enregistré.</div>}
      {sp.envoye && <div className="ok">{MESSAGES[sp.envoye]}</div>}
      {sp.recu && <div className="ok">Réception enregistrée{!c.siteId ? " : stock de la cuisine et prix du catalogue mis à jour" : ""}{haccp ? ", lots créés dans le HACCP (traçabilité)" : ""}{achats ? ", facture d'achat ajoutée à la gestion du site" : ""}.</div>}

      <ol className="etapes-bc">
        {["Brouillon", "Envoyée", "Confirmée", "Reçue"].map((e, i) => <li key={e} className={c.statut === "ANNULEE" ? "" : i < etape ? "faite" : i === etape ? "en-cours" : ""}>{e}</li>)}
      </ol>

      <div className="deux-colonnes bc-colonnes">
        <section>
          {c.statut === "BROUILLON" ? (
            <>
              <form action={enregistrerBrouillon} className="carte">
                <input type="hidden" name="id" value={c.id} />
                <table>
                  <thead><tr><th>Produit</th><th>Conditionnement</th><th style={{ width: 110 }}>Quantité</th><th style={{ textAlign: "right" }}>Prix HT</th><th style={{ textAlign: "right" }}>Montant HT</th></tr></thead>
                  <tbody>
                    {c.lignes.map((l) => (
                      <tr key={l.id}>
                        <td>{l.produit.nom}{l.produit.reference && <div className="muted">réf. {l.produit.reference}</div>}{l.produit.fournisseurId !== f.id && <div className="badge orange">autre fournisseur au catalogue</div>}</td>
                        <td>{l.produit.conditionnement ?? `${l.produit.qteParCond} ${l.produit.uniteBase}`}</td>
                        <td><input name={`q_${l.id}`} type="number" min="0" step="0.5" defaultValue={l.quantite} style={{ width: 90 }} aria-label={`Quantité ${l.produit.nom}`} /></td>
                        <td style={{ textAlign: "right" }}>{euros(l.prixCond)}</td>
                        <td style={{ textAlign: "right" }}>{euros(l.quantite * l.prixCond)}</td>
                      </tr>
                    ))}
                    {!c.lignes.length && <tr><td colSpan={5} className="muted">Ajoutez des produits ci-dessous.</td></tr>}
                  </tbody>
                </table>
                <div className="ligne" style={{ marginTop: 12 }}>
                  <label className="champ">Livraison souhaitée<input type="date" name="dateLivraison" defaultValue={versISO(c.dateLivraison)} min={versISO(premiereLivraison(f))} /></label>
                  <label className="champ">Envoi<select name="modeEnvoi" defaultValue={c.modeEnvoi}>{Object.entries(MODES_ENVOI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  <label className="champ">Frais de port HT<input name="fraisPort" type="number" step="0.01" min="0" defaultValue={c.fraisPort || (sousFranco ? f.fraisPort : 0)} style={{ width: 110 }} /></label>
                  <label className="champ" style={{ flex: 1 }}>Remarque pour le fournisseur<input name="note" defaultValue={c.note ?? ""} /></label>
                  <button className="second">Enregistrer</button>
                </div>
                <p className="muted" style={{ margin: 0 }}>Mettez une quantité à 0 pour retirer un produit.</p>
              </form>
              <form action={ajouterLigne} className="carte ligne">
                <input type="hidden" name="commandeId" value={c.id} />
                <label className="champ" style={{ flex: 1 }}>Ajouter un produit
                  <select name="produitId" required defaultValue="">
                    <option value="" disabled>Choisir dans le catalogue</option>
                    <optgroup label={`Catalogue ${f.nom}`}>{produits.filter((p) => p.fournisseurId === f.id).map((p) => <option key={p.id} value={p.id}>{p.nom} · {p.conditionnement ?? `${p.qteParCond} ${p.uniteBase}`} · {euros(p.prixCond)}</option>)}</optgroup>
                    <optgroup label="Autres produits">{produits.filter((p) => p.fournisseurId !== f.id).map((p) => <option key={p.id} value={p.id}>{p.nom} · {p.conditionnement ?? `${p.qteParCond} ${p.uniteBase}`}</option>)}</optgroup>
                  </select>
                </label>
                <label className="champ">Conditionnements<input name="quantite" type="number" min="0.5" step="0.5" defaultValue={1} style={{ width: 100 }} /></label>
                <button className="second">Ajouter</button>
              </form>
              <form action={envoyerCommande} className="carte ligne-entre">
                <input type="hidden" name="id" value={c.id} />
                <span className="muted">
                  {c.modeEnvoi === "EMAIL" ? `Envoi par e-mail à ${f.emailCommande ?? f.email ?? "(adresse à renseigner sur la fiche fournisseur)"}${(await smtpConfigure()) ? "" : " : aucun serveur d'e-mail configuré, la commande sera marquée envoyée et le bon reste imprimable"}.` : c.modeEnvoi === "EDI" ? "La commande sera marquée envoyée et le fichier EDIFACT ORDERS prêt à déposer sur la plateforme EDI du fournisseur." : "Passez la commande sur le portail ou par téléphone, puis marquez-la envoyée."}
                </span>
                <button disabled={!c.lignes.length}>Envoyer au fournisseur</button>
              </form>
            </>
          ) : (
            <div className="carte" style={{ padding: 0 }}>
              <table>
                <thead><tr><th>Produit</th><th style={{ textAlign: "right" }}>Commandé</th><th style={{ textAlign: "right" }}>Reçu</th><th style={{ textAlign: "right" }}>Prix HT</th><th>Lot / DLC</th><th style={{ textAlign: "right" }}>Montant HT</th></tr></thead>
                <tbody>
                  {c.lignes.map((l) => {
                    const ecartQ = l.quantiteRecue !== null && l.quantiteRecue < l.quantite;
                    const ecartP = l.prixRecu !== null && Math.abs(l.prixRecu - l.prixCond) > 0.004;
                    return (
                      <tr key={l.id}>
                        <td>{l.produit.nom}<div className="muted">{l.produit.conditionnement ?? `${l.produit.qteParCond} ${l.produit.uniteBase}`}{l.produit.reference ? ` · réf. ${l.produit.reference}` : ""}</div>{!l.conforme && <span className="badge rouge">non conforme{l.motif ? ` : ${l.motif}` : ""}</span>}</td>
                        <td style={{ textAlign: "right" }}>{l.quantite}</td>
                        <td style={{ textAlign: "right" }}>{l.quantiteRecue ?? "—"}{ecartQ && <div className="badge orange">manque {l.quantite - (l.quantiteRecue ?? 0)}</div>}</td>
                        <td style={{ textAlign: "right" }}>{euros(l.prixRecu ?? l.prixCond)}{ecartP && <div className={`badge ${l.prixRecu! > l.prixCond ? "rouge" : "vert"}`}>commandé {euros(l.prixCond)}</div>}</td>
                        <td>{l.numeroLot ?? "—"}{l.dlc ? ` · DLC ${formatDate(l.dlc).toLowerCase()}` : ""}{l.temperature !== null ? ` · ${l.temperature} °C` : ""}</td>
                        <td style={{ textAlign: "right" }}>{euros((l.quantiteRecue ?? l.quantite) * (l.prixRecu ?? l.prixCond))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {c.statut === "ENVOYEE" && (
            <form action={confirmerCommande} className="carte ligne">
              <input type="hidden" name="id" value={c.id} />
              <strong style={{ width: "100%" }}>Accusé de réception du fournisseur</strong>
              <label className="champ">N° de confirmation<input name="referenceFournisseur" /></label>
              <label className="champ">Livraison confirmée le<input type="date" name="dateLivraison" defaultValue={versISO(c.dateLivraison)} /></label>
              <button className="second">Marquer confirmée</button>
            </form>
          )}

          {["BROUILLON", "ENVOYEE", "CONFIRMEE"].includes(c.statut) && (
            <form action={annulerCommande} className="no-print" style={{ marginTop: 8 }}><input type="hidden" name="id" value={c.id} /><button className="danger">Annuler ce bon de commande</button></form>
          )}
        </section>
        <aside>
          <div className="carte">
            <h3 style={{ marginTop: 0 }}>Total</h3>
            <div className="ligne-entre"><span>Marchandises HT</span><strong>{euros(sousTotal)}</strong></div>
            <div className="ligne-entre"><span>Frais de port HT</span><span>{euros(c.fraisPort)}</span></div>
            <div className="ligne-entre total"><span>Total HT</span><strong>{euros(sousTotal + c.fraisPort)}</strong></div>
            {f.franco > 0 && (
              <>
                <div className="progression" style={{ marginTop: 10 }}><span style={{ width: `${Math.min(100, (sousTotal / f.franco) * 100)}%` }} /></div>
                <p className="muted" style={{ margin: "6px 0 0" }}>{sousFranco ? `Franco à ${euros(f.franco)} : encore ${euros(f.franco - sousTotal)} pour être livré sans frais.` : `Franco de ${euros(f.franco)} atteint.`}</p>
              </>
            )}
          </div>
          <div className="carte">
            <h3 style={{ marginTop: 0 }}>{f.nom}</h3>
            <p className="muted" style={{ margin: 0 }}>
              {f.contact && <>{f.contact}<br /></>}
              {(f.emailCommande ?? f.email) && <>{f.emailCommande ?? f.email}<br /></>}
              {f.telephone && <>{f.telephone}<br /></>}
              Livre le {f.joursLivraison.map((j) => JOURS[j]).join(", ")} · délai {f.delaiJours} j · commande avant {f.heureLimite}<br />
              {f.codeClient && <>Notre n° client : {f.codeClient}<br /></>}
              {f.gln && <>GLN : {f.gln}<br /></>}
              Envoi : {MODES_ENVOI[f.modeEnvoi]}
            </p>
            <Link href="/admin/fournisseurs" className="muted">Modifier la fiche fournisseur</Link>
          </div>
          {c.referenceFournisseur && <div className="carte"><strong>Confirmation fournisseur</strong><p className="muted" style={{ margin: 0 }}>N° {c.referenceFournisseur}{c.confirmeLe ? ` · le ${formatDateHeure(c.confirmeLe)}` : ""}</p></div>}
          <BoutonImprimer />
        </aside>
      </div>
          {aRecevoir && (
        <form action={receptionnerCommande} className="carte reception-bc">
          <input type="hidden" name="id" value={c.id} />
          <h3 style={{ marginTop: 0 }}>Réception de la marchandise</h3>
          <table>
            <thead><tr><th>Produit</th><th>Reste à recevoir</th><th>Reçu</th><th>Prix facturé HT</th><th>N° de lot</th><th>DLC</th><th>T °C</th><th>Non conforme</th></tr></thead>
            <tbody>
              {c.lignes.map((l) => {
                const reste = Math.max(0, l.quantite - (l.quantiteRecue ?? 0));
                return (
                  <tr key={l.id}>
                    <td>{l.produit.nom}<div className="muted">{l.produit.conditionnement ?? ""}</div></td>
                    <td>{reste}</td>
                    <td><input name={`recu_${l.id}`} type="number" min="0" step="0.5" defaultValue={reste} style={{ width: 80 }} aria-label={`Reçu ${l.produit.nom}`} /></td>
                    <td><input name={`prix_${l.id}`} type="number" min="0" step="0.01" defaultValue={l.prixCond} style={{ width: 90 }} aria-label={`Prix ${l.produit.nom}`} /></td>
                    <td><input name={`lot_${l.id}`} placeholder="n° de lot" style={{ width: 110 }} aria-label={`Lot ${l.produit.nom}`} /></td>
                    <td><input name={`dlc_${l.id}`} type="date" aria-label={`DLC ${l.produit.nom}`} /></td>
                    <td><input name={`t_${l.id}`} inputMode="decimal" style={{ width: 60 }} aria-label={`Température ${l.produit.nom}`} /></td>
                    <td><label className="coche"><input type="checkbox" name={`ko_${l.id}`} /> </label><input name={`motif_${l.id}`} placeholder="motif" style={{ width: 120 }} aria-label={`Motif ${l.produit.nom}`} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="ligne" style={{ marginTop: 12 }}>
            <label className="champ">N° de bon de livraison<input name="bonLivraison" defaultValue={c.bonLivraison ?? ""} /></label>
            <label className="champ">N° de facture<input name="numeroFacture" defaultValue={c.numeroFacture ?? ""} /></label>
            {haccp && <label className="champ">T °C du camion<input name="tCamion" inputMode="decimal" style={{ width: 80 }} /></label>}
            {!c.siteId && <label className="coche"><input type="checkbox" name="majPrix" defaultChecked /> Mettre à jour les prix du catalogue</label>}
            <button>Valider la réception</button>
          </div>
          <p className="muted" style={{ margin: 0 }}>La réception met à jour {!c.siteId ? "le stock de la cuisine et les prix du catalogue (mercuriale)" : "la commande (le catalogue et ses prix restent ceux de la cuisine centrale)"}{haccp ? ", crée la réception et les lots dans le HACCP (traçabilité vers la production) et une non-conformité pour chaque produit refusé" : ""}{achats ? ", et ajoute la facture d'achat de denrées dans la gestion du site" : ""}.</p>
        </form>
      )}

    </>
  );
}
