import { exigerDroit } from "@/lib/auth";
import { filtreCommandesClients } from "@/lib/contexte";
import Link from "next/link";
import { db } from "@/lib/db";
import { changerStatut } from "@/lib/actions";
import { verrouillerCommandesEchues } from "@/lib/production";
import { aujourdhuiISO, versDate, versISO, ajouterJours, jourSemaine, lundiDe, formatDate, dateDansPhrase, heureLimiteCommande, formatDateHeure } from "@/lib/dates";
import { LIBELLE_STATUT, PRESTATIONS_A_VENIR } from "@/lib/constantes";
import { repasDeCommande } from "@/lib/repas";
import type { Prisma } from "@prisma/client";
import Actualisation from "@/components/Actualisation";
import FiltreTableau from "@/components/FiltreTableau";
import PanneauPrevisionnel from "@/components/PanneauPrevisionnel";
import StatutRapide from "@/components/StatutRapide";
import ToutCocher from "@/components/ToutCocher";

const normaliser = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const nombre = (n: number) => n.toLocaleString("fr-FR");
const total = (l: { quantite: number }[]) => l.reduce((s, x) => s + x.quantite, 0);
// « Maternelle : 120, Adulte : 20 » (infobulle des colonnes Prévi. et Réel)
const detail = (l: [string, number][]) => l.map(([nom, n]) => `${nom} : ${n}`).join(", ");
const jourMois = (d: Date) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(d);
const libelleSemaine = (lundi: Date) => `Semaine du ${jourMois(lundi)} au ${jourMois(ajouterJours(lundi, 6))}`;

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; ok?: string; erreur?: string }> }) {
  const u = await exigerDroit("production");
  await verrouillerCommandesEchues();
  const { date: q, ok, erreur } = await searchParams;
  const date = versDate(q ?? versISO(ajouterJours(versDate(aujourdhuiISO()), 1)));
  // Clients que livre la cuisine de travail (ou rattachés aux codes de la personne)
  const fCmd = await filtreCommandesClients(u);
  const etabs = await db.etablissement.findMany({ where: { ...((fCmd.etablissement as object) ?? {}), actif: true, services: { some: { jour: jourSemaine(date) } } }, include: { services: true, tournee: true }, orderBy: [{ tournee: { nom: "asc" } }, { ordreTournee: "asc" }, { nom: "asc" }] });
  const commandes = await db.commande.findMany({ where: { ...(await filtreCommandesClients(u)), date }, include: { lignes: { include: { recette: true, typeConvive: true } } } });
  const previsions = await db.prevision.findMany({ where: { ...fCmd, date } as Prisma.PrevisionWhereInput, include: { lignes: { include: { typeConvive: true }, orderBy: { typeConvive: { ordre: "asc" } } } } });
  const lundi = lundiDe(date);
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Commandes reçues</h2>
          <p className="sous">Les commandes se verrouillent automatiquement à l'heure limite de chaque établissement. Changez un statut directement dans la liste.</p>
        </div>
        <Actualisation />
      </div>
      <div className="ligne">
        <Link className="bouton second" href={`/commandes?date=${versISO(ajouterJours(date, -1))}`}>←</Link>
        <form className="ligne" style={{ margin: 0 }}><input type="date" name="date" defaultValue={versISO(date)} /><button className="second">Afficher</button></form>
        <Link className="bouton second" href={`/commandes?date=${versISO(ajouterJours(date, 1))}`}>→</Link>
        <strong>{formatDate(date)}</strong>
      </div>
      {ok && <div className="ok">{ok}</div>}
      {erreur && <div className="erreur">{erreur}</div>}
      <FiltreTableau cible="commandes-liste" placeholder="Rechercher un établissement, une tournée…" filtres={[
        { valeur: "manquante", libelle: "Non reçues" }, { valeur: "BROUILLON", libelle: "Brouillons" }, { valeur: "corrigee", libelle: "Corrigées après limite" },
        { valeur: "EN_PRODUCTION", libelle: "En production" }, { valeur: "EN_LIVRAISON", libelle: "En livraison" }, { valeur: "LIVREE", libelle: "Livrées" }, { valeur: "FACTUREE", libelle: "Facturées" },
      ]} />
      {etabs.length > 0 && <form action={changerStatut}>
      <input type="hidden" name="date" value={versISO(date)} />
      <PanneauPrevisionnel key={versISO(date)} refJour={versISO(ajouterJours(date, -7))} maxJour={versISO(ajouterJours(date, -1))} maxJourSemaine={versISO(ajouterJours(lundi, 5))}
        semaines={Array.from({ length: 12 }, (_, i) => ajouterJours(lundi, -7 * (i + 1))).map((l) => ({ valeur: versISO(l), libelle: libelleSemaine(l) }))}
        libelleJour={formatDate(date)} libelleSemaine={libelleSemaine(lundi)} />
      <div id="commandes-liste">
      {(["MIDI", "SOIR"] as const).map((repas) => {
        const attendus = etabs.filter((e) => e.services.some((s) => s.jour === jourSemaine(date) && s.repas === repas));
        if (!attendus.length) return null;
        const cmds = commandes.filter((c) => c.repas === repas);
        const lignes = attendus.map((e) => {
          const c = cmds.find((x) => x.etablissementId === e.id);
          const prev = previsions.find((x) => x.etablissementId === e.id && x.repas === repas);
          const parConvive = c ? [...repasDeCommande(c.lignes)] : [];
          return { e, c, prev, parConvive, reel: parConvive.reduce((s, [, n]) => s + n, 0) };
        });
        return (
          <div key={repas}>
            <h3>{repas === "MIDI" ? "Midi" : "Soir"} · {cmds.filter((c) => c.statut !== "BROUILLON").length} / {attendus.length} commandes reçues
              {" "}<Link href={`/production?date=${versISO(date)}&repas=${repas}`} style={{ fontSize: 14, fontWeight: 400 }}>Plan de production sur le réel</Link>
              {" · "}<Link href={`/production?date=${versISO(date)}&repas=${repas}&base=previ`} style={{ fontSize: 14, fontWeight: 400 }}>sur le prévisionnel</Link></h3>
            <div className="tableau"><table className="table-commandes">
              <thead><tr><th><ToutCocher libelle={`Cocher tous les clients du ${repas === "MIDI" ? "midi" : "soir"}`} /></th><th>Établissement</th><th>Tournée</th><th>Heure limite</th><th>Statut</th>
                <th className="n" title="Nombre de repas prévus">Prévi.</th><th className="n" title="Nombre de repas commandés">Réel</th>
                {PRESTATIONS_A_VENIR.map((x) => <th key={x} className="n a-venir" title="Prestation à venir">{x}</th>)}<th></th></tr></thead>
              <tbody>
                {lignes.map(({ e, c, prev, parConvive, reel }) => (
                  <tr key={e.id} data-texte={normaliser(`${e.nom} ${e.type} ${e.tournee?.nom ?? ""}`)} data-filtre={[c ? c.statut : "manquante", c?.modifApresLimite ? "corrigee" : ""].join(" ")}>
                    <td><input type="checkbox" name="sel" value={`${e.id}_${repas}`} aria-label={`Cocher ${e.nom}`} /></td>
                    <td>{e.nom}</td><td>{e.tournee?.nom}</td>
                    <td>{formatDateHeure(heureLimiteCommande(date, e.joursAvance, e.heureLimite))}</td>
                    <td>{c ? <StatutRapide key={c.statut} id={c.id} statut={c.statut} libelles={LIBELLE_STATUT} /> : <span className="badge rouge">non reçue</span>}
                      {c?.modifApresLimite && <span className="badge orange">corrigée après limite</span>}</td>
                    <td className="n" title={prev && `D'après le ${dateDansPhrase(prev.reference)}. ${detail(prev.lignes.map((l) => [l.typeConvive.nom, l.quantite]))}`}>{prev ? nombre(total(prev.lignes)) : "–"}</td>
                    <td className="n" title={detail(parConvive)}>{c ? <>{nombre(reel)}<span className="sous-valeur">{nombre(total(c.lignes))} portions</span></> : "–"}</td>
                    {PRESTATIONS_A_VENIR.map((x) => <td key={x} className="n a-venir">–</td>)}
                    <td><Link href={`/commandes/${e.id}/${versISO(date)}/${repas}`}>{c ? "Ouvrir" : "Saisir"}</Link></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td></td><td colSpan={4}>Total des repas (réel : hors brouillons)</td>
                <td className="n">{nombre(lignes.reduce((s, l) => s + total(l.prev?.lignes ?? []), 0))}</td>
                <td className="n">{nombre(lignes.reduce((s, l) => s + (l.c && l.c.statut !== "BROUILLON" ? l.reel : 0), 0))}</td>
                {PRESTATIONS_A_VENIR.map((x) => <td key={x} className="n a-venir">–</td>)}<td></td></tr></tfoot>
            </table></div>
          </div>
        );
      })}
      </div>
      <p className="ligne">
        <select name="statut" aria-label="Nouveau statut" defaultValue="EN_PRODUCTION">{Object.entries(LIBELLE_STATUT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="second">Changer le statut des commandes cochées</button>
      </p>
      </form>}
      {!etabs.length && <div className="carte">Aucun établissement servi ce jour-là.</div>}
    </>
  );
}
