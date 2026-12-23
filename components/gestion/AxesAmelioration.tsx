import Link from "next/link";
import CarteRepliable from "@/components/CarteRepliable";
import type { axesDuSite } from "@/lib/axes";
import type { Axe, CleAxe } from "@/lib/axes-calcul";
import { aujourdhuiISO } from "@/lib/dates";
import { euros } from "@/lib/gestion";

const VISIBLES = 5;

// Domaine affiché, page où agir (« clients » : cuisine centrale seulement), module qui l'ouvre et texte du lien
const AXES: Record<CleAxe, { domaine: string; page?: string; module?: string; lien?: string }> = {
  denrees: { domaine: "Achats", page: "achats", module: "achats", lien: "Voir les achats" },
  pertes: { domaine: "Production", page: "achats", module: "achats", lien: "Voir les achats" },
  plats: { domaine: "Menus" }, hausses: { domaine: "Achats" }, produits: { domaine: "Recettes" }, port: { domaine: "Achats" },
  stock: { domaine: "Stock", page: "stocks", module: "achats", lien: "Voir le stock" },
  personnel: { domaine: "Personnel", page: "personnel", module: "personnel", lien: "Voir le personnel" },
  heures: { domaine: "Personnel", page: "personnel", module: "personnel", lien: "Voir le personnel" },
  interim: { domaine: "Personnel", page: "personnel", module: "personnel", lien: "Voir l'intérim" },
  frais: { domaine: "Frais", page: "compte", module: "frais", lien: "Voir le compte" },
  budget: { domaine: "Budget", page: "budget", module: "pilotage", lien: "Voir le budget" },
  tarifs: { domaine: "Prix", page: "clients", module: "factures", lien: "Compléter les prix" },
  prix: { domaine: "Prix", page: "clients", module: "factures", lien: "Voir les prix" },
  rentabilite: { domaine: "Clients", page: "clients", module: "factures", lien: "Voir les prix" },
  livraisons: { domaine: "Livraison", page: "clients", module: "factures", lien: "Voir les prix" },
  impayes: { domaine: "Trésorerie", page: "factures", module: "factures", lien: "Voir les factures" },
  volume: { domaine: "Clients", page: "effectifs", module: "effectifs", lien: "Voir les effectifs" },
  equilibre: { domaine: "Résultat" },
};

/** Axes d'amélioration du résultat, recalculés à chaque ouverture du tableau de bord. */
export default function AxesAmelioration({ siteId, analyse, modules, clients }: { siteId: number; analyse: Awaited<ReturnType<typeof axesDuSite>>; modules: string[]; clients: boolean }) {
  const ligne = (x: Axe) => {
    const { domaine, page, module, lien } = AXES[x.cle], ouvert = page && module && modules.includes(module) && (page !== "clients" || clients);
    return (
      <li key={x.titre}>
        <div>
          <span className="badge gris">{domaine}</span> <strong>{x.titre}</strong>
          <p>{x.constat}</p>
          <p>{x.action} {ouvert && <Link href={`/gestion/${siteId}/${page}${page === "clients" ? "" : `?mois=${analyse!.mois}`}`}>{lien}</Link>}</p>
          {x.detail && (
            <details>
              <summary>Voir le détail</summary>
              <div className="tableau"><table className="table-gestion">
                <thead><tr>{x.detail.colonnes.map((c, i) => <th key={c} className={i ? "n" : undefined}>{c}</th>)}</tr></thead>
                <tbody>{x.detail.lignes.map((l, k) => <tr key={k}>{l.map((v, i) => <td key={i} className={i ? "n" : undefined}>{v}</td>)}</tr>)}</tbody>
              </table></div>
            </details>
          )}
        </div>
        {x.gain !== null && <span className="gain">+{euros(x.gain)}<small>par mois</small></span>}
      </li>
    );
  };
  const reste = analyse?.axes.slice(VISIBLES) ?? [];
  return (
    <CarteRepliable cle="axes" className="axes" titre={<><h3>Axes d&apos;amélioration du résultat</h3><span className="muted">au {aujourdhuiISO().split("-").reverse().join("/")}</span></>}>
      {!analyse ? <p className="muted">L&apos;analyse commence dès qu&apos;un mois fini a des repas saisis.</p> : <>
        <p className="muted">Dernier mois fini : {analyse.nomMois}, résultat estimé de <strong>{euros(analyse.resultat)}</strong> pour {euros(analyse.ca)} de chiffre d&apos;affaires.</p>
        {analyse.axes.length ? <ol>{analyse.axes.slice(0, VISIBLES).map(ligne)}</ol>
          : <p>{analyse.ca ? "Aucun écart notable par rapport à vos mois précédents." : "Saisissez aussi vos ventes, vos achats et votre personnel pour obtenir des conseils."}</p>}
        {reste.length > 0 && <details className="axes-suite"><summary>Voir {reste.length > 1 ? `les ${reste.length} autres axes` : "un autre axe"}</summary><ol start={VISIBLES + 1}>{reste.map(ligne)}</ol></details>}
        <p className="muted">Calculé par l&apos;application sur vos saisies, à titre indicatif. Les gains sont des ordres de grandeur et ne s&apos;additionnent pas : plusieurs axes peuvent viser la même dépense.</p>
      </>}
    </CarteRepliable>
  );
}
