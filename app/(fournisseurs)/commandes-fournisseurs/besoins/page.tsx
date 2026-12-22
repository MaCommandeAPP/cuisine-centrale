import Link from "next/link";
import { redirect } from "next/navigation";
import { contexteCommandes, propositionsCommande, euros, JOURS } from "@/lib/commandes-fournisseurs";
import { commandesPrevues } from "@/lib/previsionnel";
import { baseDe } from "@/lib/previsionnel-calcul";
import ChoixBase from "@/components/ChoixBase";
import { creerDepuisPropositions } from "@/lib/actions-commandes-fournisseurs";
import { aujourdhuiISO, versDate, ajouterJours, versISO, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

const qte = (n: number, u: string) => u === "g" || u === "ml" ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} ${u === "g" ? "kg" : "L"}` : `${Math.round(n)} ${u}`;

// Besoins de la cuisine centrale → propositions de commande par fournisseur
export default async function Page({ searchParams }: { searchParams: Promise<{ debut?: string; jours?: string; base?: string }> }) {
  const { cuisine, cuisineId } = await contexteCommandes();
  if (!cuisine) redirect("/commandes-fournisseurs");
  const sp = await searchParams;
  const debut = sp.debut ?? versISO(ajouterJours(versDate(aujourdhuiISO()), 2));
  const jours = Math.min(14, Math.max(1, Number(sp.jours) || 3));
  const base = baseDe(sp.base);
  const props = await propositionsCommande(debut, jours, cuisineId, base);
  const { alertes } = base === "previ" ? await commandesPrevues(versDate(debut), ajouterJours(versDate(debut), jours - 1), ["MIDI", "SOIR"], cuisineId ? { etablissement: { cuisineId } } : {}) : { alertes: [] };
  const total = props.reduce((s, p) => s + p.total, 0);
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Besoins et propositions de commande</h2>
          <p className="sous">Calcul : {base === "previ" ? "repas prévus répartis sur les plats du menu" : "commandes des clients"} × fiches recettes × grammages par type de convive (+ taux de perte), moins le stock et ce qui est déjà commandé, plus le réassort des produits sous leur stock minimum. Production à J-1 : la marchandise doit arriver au plus tard la veille de la consommation.</p>
        </div>
        <Link className="bouton second" href="/commandes-fournisseurs">← Tableau de bord</Link>
      </div>
      <form className="carte ligne">
        <label className="champ">Consommation à partir du<input type="date" name="debut" defaultValue={debut} /></label>
        <label className="champ">Sur<select name="jours" defaultValue={jours}>{[1, 2, 3, 4, 5, 6, 7, 10, 14].map((j) => <option key={j} value={j}>{j} jour{j > 1 ? "s" : ""}</option>)}</select></label>
        <ChoixBase base={base} />
        <button className="second">Recalculer</button>
        <span className="muted">Du {formatDate(versDate(debut)).toLowerCase()} au {formatDate(ajouterJours(versDate(debut), jours - 1)).toLowerCase()}</span>
      </form>
      {base === "previ" && <div className="alerte">Besoins calculés sur le prévisionnel, et non sur les commandes reçues.</div>}
      {alertes.map((a) => <div key={a} className="alerte">{a}</div>)}
      {!props.length ? <div className="carte muted">Rien à commander : le stock et les commandes en cours couvrent les besoins de la période.</div> : (
        <form action={creerDepuisPropositions}>
          <input type="hidden" name="debut" value={debut} /><input type="hidden" name="jours" value={jours} /><input type="hidden" name="base" value={base} />
          {props.map((p) => {
            const f = p.fournisseur;
            const sousFranco = f && f.franco > 0 && p.total < f.franco;
            return (
              <div key={f?.id ?? 0} className="carte proposition">
                <div className="ligne-entre">
                  <label className="coche" style={{ fontSize: 16 }}>
                    {f ? <input type="checkbox" name="fournisseurs" value={f.id} defaultChecked /> : null}
                    <strong>{f?.nom ?? "Produits sans fournisseur"}</strong>
                  </label>
                  <div className="ligne">
                    {f && <span className="muted">Livre {f.joursLivraison.map((j) => JOURS[j]).join(", ")} · délai {f.delaiJours} j · commande avant {f.heureLimite}</span>}
                    {p.livraison && <span className={`badge ${p.tardive ? "rouge" : "bleu"}`}>Livraison {p.tardive ? "au plus tôt" : "prévue"} le {formatDate(p.livraison).toLowerCase()}</span>}
                    <strong>{euros(p.total)} HT</strong>
                  </div>
                </div>
                {!f && <div className="alerte">Rattachez ces produits à un fournisseur dans le catalogue pour pouvoir les commander.</div>}
                {sousFranco && <div className="alerte">Sous le franco de {euros(f!.franco)} : {euros(f!.fraisPort)} de frais de port seront ajoutés, ou complétez la commande.</div>}
                {p.tardive && <div className="alerte">Le délai de ce fournisseur ne permet pas d&apos;être livré à temps : commandez au plus vite ou changez de fournisseur.</div>}
                <table>
                  <thead><tr><th>Produit</th><th>Motif</th><th style={{ textAlign: "right" }}>Besoin</th><th style={{ textAlign: "right" }}>Stock</th><th style={{ textAlign: "right" }}>Déjà commandé</th><th style={{ textAlign: "right" }}>À commander</th><th>Conditionnements</th><th style={{ textAlign: "right" }}>Montant HT</th></tr></thead>
                  <tbody>
                    {p.lignes.map((l) => (
                      <tr key={l.produit.id}>
                        <td><Link href={`/admin/produits/${l.produit.id}`}>{l.produit.nom}</Link>{l.produit.reference && <span className="muted"> · réf. {l.produit.reference}</span>}</td>
                        <td><span className={`badge ${l.motif.includes("stock minimum") || l.motif === "Stock minimum" ? "orange" : "bleu"}`}>{l.motif}</span></td>
                        <td style={{ textAlign: "right" }}>{qte(l.besoin, l.produit.uniteBase)}</td>
                        <td style={{ textAlign: "right" }}>{qte(l.stock, l.produit.uniteBase)}</td>
                        <td style={{ textAlign: "right" }}>{l.enCommande ? qte(l.enCommande, l.produit.uniteBase) : "—"}</td>
                        <td style={{ textAlign: "right" }}>{qte(l.aCommander, l.produit.uniteBase)}</td>
                        <td><strong>{l.nbCond}</strong> × {l.produit.conditionnement ?? `${l.produit.qteParCond} ${l.produit.uniteBase}`}</td>
                        <td style={{ textAlign: "right" }}>{euros(l.nbCond * l.produit.prixCond)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
          <div className="carte ligne-entre barre-action">
            <strong>Total proposé : {euros(total)} HT</strong>
            <button>Créer les bons de commande cochés</button>
          </div>
        </form>
      )}
    </>
  );
}
