import Link from "next/link";
import type { axesDuSite } from "@/lib/axes";
import type { Axe } from "@/lib/axes-calcul";
import { aujourdhuiISO } from "@/lib/dates";
import { euros } from "@/lib/gestion";

// Page où agir, et module qui l'ouvre
const PAGES: Record<Axe["cle"], [string, string, string] | null> = {
  denrees: ["achats", "achats", "Voir les achats"], personnel: ["personnel", "personnel", "Voir le personnel"], interim: ["personnel", "personnel", "Voir l'intérim"],
  frais: ["compte", "frais", "Voir le compte"], tarifs: ["clients", "factures", "Compléter les prix"], prix: ["clients", "factures", "Voir les prix"], volume: ["effectifs", "effectifs", "Voir les effectifs"], equilibre: null,
};

/** Axes d'amélioration du résultat, recalculés à chaque ouverture du tableau de bord. */
export default function AxesAmelioration({ siteId, analyse, modules, clients }: { siteId: number; analyse: Awaited<ReturnType<typeof axesDuSite>>; modules: string[]; clients: boolean }) {
  return (
    <section className="carte axes">
      <div className="ligne-entre"><h3>Axes d&apos;amélioration du résultat</h3><span className="muted">au {aujourdhuiISO().split("-").reverse().join("/")}</span></div>
      {!analyse ? <p className="muted">L&apos;analyse commence dès qu&apos;un mois fini a des repas saisis.</p> : <>
        <p className="muted">Dernier mois fini : {analyse.nomMois}, résultat estimé de <strong>{euros(analyse.resultat)}</strong> pour {euros(analyse.ca)} de chiffre d&apos;affaires.</p>
        {analyse.axes.length ? (
          <ol>
            {analyse.axes.map((x) => {
              const p = PAGES[x.cle], lien = p && modules.includes(p[1]) && (p[0] !== "clients" || clients);
              return (
                <li key={x.titre}>
                  <div><strong>{x.titre}</strong><p>{x.constat}</p><p>{x.action} {lien && <Link href={`/gestion/${siteId}/${p[0]}${p[0] === "clients" ? "" : `?mois=${analyse.mois}`}`}>{p[2]}</Link>}</p></div>
                  {x.gain !== null && <span className="gain">+{euros(x.gain)}<small>par mois</small></span>}
                </li>
              );
            })}
          </ol>
        ) : <p>{analyse.ca ? "Aucun écart notable par rapport à vos mois précédents." : "Saisissez aussi vos ventes, vos achats et votre personnel pour obtenir des conseils."}</p>}
        <p className="muted">Calculé par l&apos;application sur vos saisies, à titre indicatif. Les gains sont des ordres de grandeur et ne s&apos;additionnent pas toujours.</p>
      </>}
    </section>
  );
}
