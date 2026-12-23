import Link from "next/link";
import { etatDuMois } from "@/lib/cloture";
import { couleurEcheance } from "@/lib/compte-calcul";
import { aujourdhuiISO, versISO } from "@/lib/dates";
import { db } from "@/lib/db";
import { bornesDecade, LIBELLE_ENVOI } from "@/lib/gestion";
import { estVendu, modulesVendus } from "@/lib/modules-vendus";

const jour = (iso: string) => iso.split("-").reverse().join("/");

/** Dates de clôture du responsable de site : les décades de factures, la fin des saisies, puis la clôture globale du compte (dates fixées par le siège). */
export default async function DatesCloture({ siteId, mois, base }: { siteId: number; mois: string; base: string }) {
  const [site, limite, cloture, vendus] = await Promise.all([
    db.siteGestion.findUniqueOrThrow({ where: { id: siteId } }), db.dateCloture.findUnique({ where: { mois } }),
    db.clotureMois.findUnique({ where: { siteId_mois: { siteId, mois } } }), modulesVendus(),
  ]);
  const { decades } = await etatDuMois(site, mois, site.modules.includes("achats") && estVendu(vendus, "achats"));
  const aujourdhui = aujourdhuiISO(), termine = !!cloture && cloture.statut !== "A_CORRIGER";
  const quand = { vert: "à venir", jaune: "c'est aujourd'hui", rouge: "en retard" };
  // Dates du mois fixées par le siège : sans date, la ligne le dit tant que rien n'est fait
  const mensuelle = (nom: string, limiteLe: Date | null | undefined, fait: boolean, etatFait: string) => {
    const date = limiteLe ? versISO(limiteLe) : null, couleur = date ? couleurEcheance(date, aujourdhui, fait) : fait ? "vert" as const : "sans-date" as const;
    return { nom, date, couleur, etat: fait ? etatFait : couleur === "sans-date" ? "date à fixer" : quand[couleur], lien: `${base}?mois=${mois}` };
  };
  const lignes = [
    ...decades.map(({ d, statut }) => {
      const date = versISO(bornesDecade(mois, d).finIncluse), fait = !!statut && statut !== "A_CORRIGER";
      const couleur = statut === "A_CORRIGER" ? "rouge" as const : couleurEcheance(date, aujourdhui, fait);
      return { nom: `${d === 1 ? "1re" : `${d}e`} décade`, date, couleur, etat: statut ? LIBELLE_ENVOI[statut] : couleur === "rouge" ? "à envoyer" : quand[couleur], lien: `/gestion/${siteId}/achats?mois=${mois}` };
    }),
    mensuelle("Fin des saisies", limite?.date, termine, "terminé"),
    mensuelle("Clôture globale du compte", limite?.compte, cloture?.statut === "CLOTURE", "clôturé"),
  ];
  return (
    <section className="cm-dates" aria-label="Dates de clôture">
      <h3>Dates de clôture</h3>
      <ul>
        {lignes.map((l) => <li key={l.nom} className={l.couleur}><Link href={l.lien}><strong>{l.nom}</strong><span>{l.date ? jour(l.date) : ""}</span><em>{l.etat}</em></Link></li>)}
      </ul>
    </section>
  );
}
