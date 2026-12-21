import { exigerDroit } from "@/lib/auth";
import { filtreCommandesClients } from "@/lib/contexte";
import Link from "next/link";
import { db } from "@/lib/db";
import { changerStatut } from "@/lib/actions";
import { verrouillerCommandesEchues } from "@/lib/production";
import { aujourdhuiISO, versDate, versISO, ajouterJours, jourSemaine, formatDate, heureLimiteCommande, formatDateHeure } from "@/lib/dates";
import { LIBELLE_STATUT } from "@/lib/constantes";
import Actualisation from "@/components/Actualisation";
import FiltreTableau from "@/components/FiltreTableau";
import StatutRapide from "@/components/StatutRapide";

const normaliser = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const u = await exigerDroit("production");
  await verrouillerCommandesEchues();
  const { date: q } = await searchParams;
  const date = versDate(q ?? versISO(ajouterJours(versDate(aujourdhuiISO()), 1)));
  // Clients que livre la cuisine de travail (ou rattachés aux codes de la personne)
  const fCmd = await filtreCommandesClients(u);
  const etabs = await db.etablissement.findMany({ where: { ...((fCmd.etablissement as object) ?? {}), actif: true, services: { some: { jour: jourSemaine(date) } } }, include: { services: true, tournee: true }, orderBy: [{ tournee: { nom: "asc" } }, { ordreTournee: "asc" }, { nom: "asc" }] });
  const commandes = await db.commande.findMany({ where: { ...(await filtreCommandesClients(u)), date }, include: { lignes: { include: { recette: true } } } });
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
      <FiltreTableau cible="commandes-liste" placeholder="Rechercher un établissement, une tournée…" filtres={[
        { valeur: "manquante", libelle: "Non reçues" }, { valeur: "BROUILLON", libelle: "Brouillons" }, { valeur: "corrigee", libelle: "Corrigées après limite" },
        { valeur: "EN_PRODUCTION", libelle: "En production" }, { valeur: "EN_LIVRAISON", libelle: "En livraison" }, { valeur: "LIVREE", libelle: "Livrées" }, { valeur: "FACTUREE", libelle: "Facturées" },
      ]} />
      <div id="commandes-liste">
      {(["MIDI", "SOIR"] as const).map((repas) => {
        const attendus = etabs.filter((e) => e.services.some((s) => s.jour === jourSemaine(date) && s.repas === repas));
        if (!attendus.length) return null;
        const cmds = commandes.filter((c) => c.repas === repas);
        return (
          <div key={repas}>
            <h3>{repas === "MIDI" ? "Midi" : "Soir"} · {cmds.filter((c) => c.statut !== "BROUILLON").length} / {attendus.length} commandes reçues
              {" "}<Link href={`/production?date=${versISO(date)}&repas=${repas}`} style={{ fontSize: 14, fontWeight: 400 }}>Voir le plan de production</Link></h3>
            <form action={changerStatut}>
              <div className="tableau"><table>
                <thead><tr><th></th><th>Établissement</th><th>Tournée</th><th>Heure limite</th><th>Statut</th><th className="n">Portions</th><th></th></tr></thead>
                <tbody>
                  {attendus.map((e) => {
                    const c = cmds.find((x) => x.etablissementId === e.id);
                    const portions = c?.lignes.reduce((s, l) => s + l.quantite, 0) ?? 0;
                    return (
                      <tr key={e.id} data-texte={normaliser(`${e.nom} ${e.type} ${e.tournee?.nom ?? ""}`)} data-filtre={[c ? c.statut : "manquante", c?.modifApresLimite ? "corrigee" : ""].join(" ")}>
                        <td>{c && <input type="checkbox" name="ids" value={c.id} />}</td>
                        <td>{e.nom}</td><td>{e.tournee?.nom}</td>
                        <td>{formatDateHeure(heureLimiteCommande(date, e.joursAvance, e.heureLimite))}</td>
                        <td>{c ? <StatutRapide id={c.id} statut={c.statut} libelles={LIBELLE_STATUT} /> : <span className="badge rouge">non reçue</span>}
                          {c?.modifApresLimite && <span className="badge orange">corrigée après limite</span>}</td>
                        <td className="n">{portions}</td>
                        <td><Link href={`/commandes/${e.id}/${versISO(date)}/${repas}`}>{c ? "Ouvrir" : "Saisir"}</Link></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
              <p className="ligne">
                <select name="statut" defaultValue="EN_PRODUCTION">{Object.entries(LIBELLE_STATUT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <button className="second">Changer le statut des commandes cochées</button>
              </p>
            </form>
          </div>
        );
      })}
      </div>
      {!etabs.length && <div className="carte">Aucun établissement servi ce jour-là.</div>}
    </>
  );
}
