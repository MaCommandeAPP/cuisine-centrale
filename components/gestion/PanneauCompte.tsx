import Link from "next/link";
import { db } from "@/lib/db";
import { euros, joursDuMois, libelleMois, moisSuivant } from "@/lib/gestion";
import { moisVerrouille } from "@/lib/cloture";
import DatesCloture from "./DatesCloture";
import ChampJours from "./ChampJours";
import type { Compte } from "@/lib/compte-calcul";

const n = (v: number | null) => (v === null ? <span className="cm-vide">—</span> : euros(v));
const nb = (v: number | null) => (v === null ? <span className="cm-vide">—</span> : v.toLocaleString("fr-FR", { maximumFractionDigits: 0 }));

/** Le compte, toujours visible à gauche : un clic sur une ligne ouvre ses pièces, un second la referme. */
export default async function PanneauCompte({ siteId, c, mois, poste, base }: { siteId: number; c: Compte; mois: string; poste: string | null; base: string }) {
  const [saisie, verrou] = await Promise.all([db.joursServis.findUnique({ where: { siteId_mois: { siteId, mois } } }), moisVerrouille(siteId, mois)]);
  const lien = (m: string, p: string | null) => `${base}?mois=${m}${p ? `&poste=${p}` : ""}`;
  const parJour = (repas: number | null, jours: number | null) => (repas !== null && jours ? repas / jours : null);
  return (
    <aside className="cm-compte">
      <div className="cm-mois">
        <Link href={lien(moisSuivant(mois, -1), poste)} aria-label="Mois précédent">←</Link>
        <strong>{libelleMois(mois)}</strong>
        <Link href={lien(moisSuivant(mois, 1), poste)} aria-label="Mois suivant">→</Link>
      </div>
      <table>
        <thead><tr><th><span className="cm-cache">Poste</span></th><th>N-1</th><th>FDM</th><th>Compte</th></tr></thead>
        <tbody className="cm-activite">
          <tr><td>Jours servis</td><td>{nb(c.jours.n1)}</td><td className={verrou ? undefined : "cm-case-verte"}>{verrou ? nb(c.jours.fdm) : <ChampJours siteId={siteId} mois={mois} poste={poste} saisie={saisie?.jours ?? null} compte={c.jours.fdm} max={joursDuMois(mois)} />}</td><td>{nb(c.jours.compte)}</td></tr>
          <tr><td>Repas</td><td>{nb(c.repas.n1)}</td><td>{nb(c.repas.fdm)}</td><td>{nb(c.repas.compte)}</td></tr>
          <tr><td>Repas par jour</td><td>{nb(parJour(c.repas.n1, c.jours.n1))}</td><td>{nb(parJour(c.repas.fdm, c.jours.fdm))}</td><td>{nb(parJour(c.repas.compte, c.jours.compte))}</td></tr>
        </tbody>
        {c.postes.map((p) => {
          const actif = p.code === poste;
          return (
            <tbody key={p.code} className={actif ? "cm-ouvert" : undefined}>
              <tr className="cm-poste"><td><Link href={lien(mois, actif ? null : p.code)} aria-current={actif ? "true" : undefined}><i className={`cm-fond-${p.code}`} />{p.libelle}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></Link></td><td>{n(p.n1)}</td><td>{n(p.fdm)}</td><td>{n(p.compte)}</td></tr>
              {actif && p.lignes.filter((l) => l.n1 || l.fdm || l.compte).map((l) => <tr key={l.libelle} className="cm-ligne"><td>{l.libelle}</td><td>{n(l.n1)}</td><td>{n(l.fdm)}</td><td>{n(l.compte)}</td></tr>)}
            </tbody>
          );
        })}
        <tbody className="cm-total">
          <tr><td>Total dépenses</td><td>{n(c.depenses.n1)}</td><td>{n(c.depenses.fdm)}</td><td>{n(c.depenses.compte)}</td></tr>
          <tr className="cm-resultat"><td>Résultat</td><td>{n(c.resultat.n1)}</td><td>{n(c.resultat.fdm)}</td><td>{c.complet ? n(c.resultat.compte) : <small>partiel</small>}</td></tr>
        </tbody>
      </table>
      <p className="cm-legende"><strong>N-1</strong> même mois l&apos;an dernier (<Link href={`${base}/n-1?annee=${Number(mois.slice(0, 4)) - 1}`}>compléter</Link>) · <strong>FDM</strong> estimation de fin de mois du site · <strong>Compte</strong> montants contrôlés par le siège</p>
      <DatesCloture siteId={siteId} mois={mois} base={base} />
    </aside>
  );
}
