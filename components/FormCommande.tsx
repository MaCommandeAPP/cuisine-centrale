import { db } from "@/lib/db";
import { enregistrerCommande } from "@/lib/actions";
import { versDate, heureLimiteCommande, formatDateHeure, formatDate, jourSemaine } from "@/lib/dates";
import { COMPOSANTES, LIBELLE_STATUT } from "@/lib/constantes";
import type { Repas } from "@prisma/client";

// Formulaire de commande partagé entre le site client et la cuisine (correction après l'heure limite)
export default async function FormCommande({ etabId, dateISO, repas, origine, retour, erreur }: {
  etabId: number; dateISO: string; repas: Repas; origine: "client" | "cuisine"; retour: string; erreur?: string;
}) {
  const date = versDate(dateISO);
  const etab = await db.etablissement.findUniqueOrThrow({
    where: { id: etabId },
    include: { services: true, convives: { include: { typeConvive: true }, orderBy: { typeConvive: { ordre: "asc" } } } },
  });
  const menu = await db.menu.findUnique({ where: { date_repas: { date, repas } }, include: { plats: { include: { recette: true } } } });
  const commande = await db.commande.findUnique({ where: { etablissementId_date_repas: { etablissementId: etabId, date, repas } }, include: { lignes: true } });
  const limite = heureLimiteCommande(date, etab.joursAvance, etab.heureLimite);
  const ouverte = new Date() < limite && (!commande || ["BROUILLON", "ENVOYEE"].includes(commande.statut));
  const modifiable = ouverte || origine === "cuisine";
  const servi = etab.services.some((s) => s.jour === jourSemaine(date) && s.repas === repas);
  const ordre = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };
  const plats = [...(menu?.plats ?? [])].sort((a, b) => ordre(a.composante) - ordre(b.composante) || a.ordre - b.ordre);
  const valeur = (r: number, c: number, t: string) => commande?.lignes.find((l) => l.recetteId === r && l.typeConviveId === c && l.texture === t)?.quantite ?? "";

  return (
    <>
      <h2>{etab.nom} · {formatDate(date)} · {repas === "MIDI" ? "midi" : "soir"}</h2>
      <p className="sous">
        Heure limite : {formatDateHeure(limite)} · {commande ? `Statut : ${LIBELLE_STATUT[commande.statut]}` : "Pas encore de commande"}
        {" · "}Au plus {etab.nbChoixMax} plat(s) au choix par composante
      </p>
      {erreur && <div className="alerte">{erreur}</div>}
      {!servi && <div className="alerte">Ce repas n'est pas prévu dans les services de l'établissement.</div>}
      {!ouverte && origine === "cuisine" && <div className="alerte">Commande verrouillée : la correction faite par la cuisine sera tracée.</div>}
      {!ouverte && origine === "client" && <div className="alerte">La commande est verrouillée. Pour toute modification, contactez la cuisine.</div>}
      {!menu || (!menu.publie && origine === "client") ? (
        <div className="carte">Le menu de ce repas n'est pas encore publié.</div>
      ) : (
        <form action={enregistrerCommande} className="carte" style={{ overflowX: "auto" }}>
          <input type="hidden" name="etablissementId" value={etab.id} /><input type="hidden" name="date" value={dateISO} />
          <input type="hidden" name="repas" value={repas} /><input type="hidden" name="origine" value={origine} /><input type="hidden" name="retour" value={retour} />
          <table>
            <thead><tr><th>Composante</th><th>Plat</th><th>Texture</th>{etab.convives.map((c) => <th key={c.typeConviveId} className="n">{c.typeConvive.nom}</th>)}</tr></thead>
            <tbody>
              {plats.flatMap((p) => p.recette.textures.map((t, i) => (
                <tr key={`${p.id}_${t}`}>
                  <td>{i === 0 ? p.composante : ""}</td>
                  <td>{i === 0 ? p.recette.nom : ""}{i === 0 && p.recette.regimes.map((x) => <span key={x} className="badge vert">{x}</span>)}</td>
                  <td>{t}</td>
                  {etab.convives.map((c) => (
                    <td key={c.typeConviveId} className="n">
                      <input type="number" min="0" className="petit" name={`q_${p.recetteId}_${c.typeConviveId}_${t}`} defaultValue={valeur(p.recetteId, c.typeConviveId, t)} disabled={!modifiable} />
                    </td>
                  ))}
                </tr>
              )))}
            </tbody>
          </table>
          {modifiable && (
            <p className="ligne">
              {origine === "client" && <button name="envoyer" value="0" className="second">Enregistrer le brouillon</button>}
              <button name="envoyer" value="1">{origine === "client" ? "Envoyer la commande" : "Enregistrer la correction"}</button>
            </p>
          )}
        </form>
      )}
    </>
  );
}
