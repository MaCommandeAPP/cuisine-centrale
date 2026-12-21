import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerFournisseur } from "@/lib/actions";
import Link from "next/link";
import { MODES_ENVOI, JOURS, EN_COURS } from "@/lib/commandes-fournisseurs";
import { ajouterGrossistes } from "@/lib/actions-bibliotheque";
import { FOURNISSEURS_NATIONAUX } from "@/lib/bibliotheque-produits";
import BoutonEnvoi from "@/components/BoutonEnvoi";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ grossistes?: string; produits?: string; rattaches?: string }> }) {
  await exigerDroit("referentiels");
  const sp = await searchParams;
  const fournisseurs = await db.fournisseur.findMany({ orderBy: { nom: "asc" }, include: { _count: { select: { produits: true } }, commandes: { where: { statut: { in: EN_COURS } }, select: { id: true } } } });
  const champs = (f?: (typeof fournisseurs)[number]) => (
    <>
      <input type="hidden" name="id" value={f?.id ?? 0} />
      <label className="champ">Nom<input name="nom" defaultValue={f?.nom} required /></label>
      <label className="champ">Contact<input name="contact" defaultValue={f?.contact ?? ""} /></label>
      <label className="champ">E-mail<input name="email" type="email" defaultValue={f?.email ?? ""} /></label>
      <label className="champ">Téléphone<input name="telephone" defaultValue={f?.telephone ?? ""} /></label>
      <label className="champ">Délai (jours)<input name="delaiJours" type="number" defaultValue={f?.delaiJours ?? 2} className="petit" /></label>
      <details className="params-commande" style={{ width: "100%" }}>
        <summary>Paramètres de commande (envoi, franco, jours de livraison, EDI)</summary>
        <div className="ligne" style={{ marginTop: 10 }}>
          <label className="champ">Envoi des commandes<select name="modeEnvoi" defaultValue={f?.modeEnvoi ?? "EMAIL"}>{Object.entries(MODES_ENVOI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="champ">E-mail des commandes<input name="emailCommande" type="email" defaultValue={f?.emailCommande ?? ""} placeholder="sinon l'e-mail ci-dessus" /></label>
          <label className="champ">Franco HT (€)<input name="franco" type="number" step="0.01" min="0" defaultValue={f?.franco ?? 0} className="petit" /></label>
          <label className="champ">Frais de port sous le franco (€)<input name="fraisPort" type="number" step="0.01" min="0" defaultValue={f?.fraisPort ?? 0} className="petit" /></label>
          <label className="champ">Heure limite de commande<input name="heureLimite" type="time" defaultValue={f?.heureLimite ?? "12:00"} /></label>
          <input type="hidden" name="joursLivraisonForm" value="1" />
          <fieldset className="coches"><legend>Jours de livraison</legend>{[1, 2, 3, 4, 5, 6, 7].map((j) => <label key={j}><input type="checkbox" name="joursLivraison" value={j} defaultChecked={f ? f.joursLivraison.includes(j) : j <= 5} /> {JOURS[j]}</label>)}</fieldset>
          <label className="champ">Notre n° client<input name="codeClient" defaultValue={f?.codeClient ?? ""} /></label>
          <label className="champ">GLN (EDI)<input name="gln" defaultValue={f?.gln ?? ""} inputMode="numeric" /></label>
          <label className="champ">SIRET<input name="siret" defaultValue={f?.siret ?? ""} /></label>
          <label className="champ" style={{ flex: 1 }}>Adresse<input name="adresse" defaultValue={f?.adresse ?? ""} /></label>
          <label className="champ" style={{ flex: 1 }}>Notes<input name="notes" defaultValue={f?.notes ?? ""} /></label>
        </div>
      </details>
    </>
  );
  return (
    <>
      <h2>Fournisseurs</h2>
      {sp.grossistes !== undefined && <div className="ok">{sp.grossistes} grossiste(s) ajouté(s), {sp.produits} produit(s) ajouté(s) au catalogue{Number(sp.rattaches) ? `, ${sp.rattaches} produit(s) existant(s) rattaché(s)` : ""}. Les prix viennent de la mercuriale de chaque grossiste (Catalogue produits › importer une mercuriale).</div>}
      {FOURNISSEURS_NATIONAUX.some((n) => !fournisseurs.some((f) => f.nom.toLowerCase() === n.nom.toLowerCase())) && (
        <form action={ajouterGrossistes} className="carte ligne-entre" style={{ alignItems: "center" }}>
          <div><strong>Grands grossistes de la restauration collective</strong><br /><span className="muted">{FOURNISSEURS_NATIONAUX.map((n) => n.nom).join(", ")}, avec un catalogue de départ de 240 produits courants, sans prix. Complétez ensuite vos contacts, votre n° client et importez leurs mercuriales.</span></div>
          <BoutonEnvoi className="second" attente="Ajout des grossistes…">Ajouter les grossistes</BoutonEnvoi>
        </form>
      )}
      <p className="sous">Fiches fournisseurs partagées avec le module <Link href="/commandes-fournisseurs">Commandes fournisseurs</Link> : les besoins du plan de production sont regroupés par fournisseur, en tenant compte du franco, des jours de livraison et du mode d&apos;envoi (e-mail ou EDI).</p>
      <form action={enregistrerFournisseur} className="carte ligne">{champs()}<button>Ajouter</button></form>
      {fournisseurs.map((f) => (
        <form key={f.id} action={enregistrerFournisseur} className="carte ligne">
          {champs(f)}
          <span className="muted">{f._count.produits} produit(s){f.commandes.length ? <> · <Link href="/commandes-fournisseurs/commandes">{f.commandes.length} commande(s) en cours</Link></> : null}</span>
          <button className="second">Enregistrer</button>
        </form>
      ))}
    </>
  );
}
