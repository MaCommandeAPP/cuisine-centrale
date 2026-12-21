import { exigerAccesEtablissement } from "@/lib/auth";
import { db } from "@/lib/db";
import { carteIdEtablissement } from "@/lib/menus";
import { enregistrerCommande } from "@/lib/actions";
import { versDate, heureLimiteCommande, formatDateHeure, formatDate, jourSemaine } from "@/lib/dates";
import { COMPOSANTES, LIBELLE_STATUT } from "@/lib/constantes";
import type { Repas } from "@prisma/client";

// Formulaire de commande partagé entre le site client et la cuisine (correction après l'heure limite)
export default async function FormCommande({ etabId, dateISO, repas, origine, retour, erreur }: {
  etabId: number; dateISO: string; repas: Repas; origine: "client" | "cuisine"; retour: string; erreur?: string;
}) {
  await exigerAccesEtablissement(etabId);
  const date = versDate(dateISO);
  const etab = await db.etablissement.findUniqueOrThrow({
    where: { id: etabId },
    include: { services: true, convives: { include: { typeConvive: true }, orderBy: { typeConvive: { ordre: "asc" } } } },
  });
  const menu = await db.menu.findUnique({ where: { carteId_date_repas: { carteId: await carteIdEtablissement(etab), date, repas } }, include: { plats: { include: { recette: { include: { ingredients: { include: { produit: { select: { allergenes: true } } } }, liees: { include: { enfant: { select: { nom: true, ingredients: { include: { produit: { select: { allergenes: true } } } } } } } } } } } } } });
  const commande = await db.commande.findUnique({ where: { etablissementId_date_repas: { etablissementId: etabId, date, repas } }, include: { lignes: true } });
  const limite = heureLimiteCommande(date, etab.joursAvance, etab.heureLimite);
  const ouverte = new Date() < limite && (!commande || ["BROUILLON", "ENVOYEE"].includes(commande.statut));
  const modifiable = ouverte || origine === "cuisine";
  const servi = etab.services.some((s) => s.jour === jourSemaine(date) && s.repas === repas);
  const ordre = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };
  const plats = [...(menu?.plats ?? [])].sort((a, b) => ordre(a.composante) - ordre(b.composante) || (a.option ?? "").localeCompare(b.option ?? "") || a.ordre - b.ordre);
  const valeur = (r: number, c: number, t: string) => commande?.lignes.find((l) => l.recetteId === r && l.typeConviveId === c && l.texture === t)?.quantite ?? "";

  const composantes = [...new Set(plats.map((p) => p.composante))];
  const total = commande?.lignes.reduce((t, l) => t + l.quantite, 0) ?? 0;

  return (
    <>
      <div className="bandeau-client">
        <div>
          <h2>{formatDate(date)} · {repas === "MIDI" ? "midi" : "soir"}</h2>
          <p>{etab.nom} · à commander avant le {formatDateHeure(limite)} · {etab.nbChoixMax} plat(s) au choix maximum par composante</p>
        </div>
        <div className="chiffre-cle">
          <span className={`badge ${!commande ? "rouge" : commande.statut === "BROUILLON" ? "orange" : "bleu"}`}>{commande ? LIBELLE_STATUT[commande.statut] : "Pas encore commandé"}</span>
          {total > 0 && <strong>{total.toLocaleString("fr-FR")} portions</strong>}
        </div>
      </div>
      {erreur && <div className="erreur">{erreur}</div>}
      {!servi && <div className="alerte">Ce repas n'est pas prévu dans les services de l'établissement.</div>}
      {!ouverte && origine === "cuisine" && <div className="alerte">Commande verrouillée : la correction faite par la cuisine sera signalée.</div>}
      {!ouverte && origine === "client" && <div className="alerte">La commande est verrouillée. Pour toute modification, contactez la cuisine centrale.</div>}
      {!menu || (!menu.publie && origine === "client") || plats.length === 0 ? (
        <div className="carte">Le menu de ce repas n'est pas encore publié.</div>
      ) : (
        <form action={enregistrerCommande}>
          <input type="hidden" name="etablissementId" value={etab.id} /><input type="hidden" name="date" value={dateISO} />
          <input type="hidden" name="repas" value={repas} /><input type="hidden" name="origine" value={origine} /><input type="hidden" name="retour" value={retour} />
          {composantes.map((comp) => (
            <div key={comp} className="carte carte-compo">
              <h4>{comp}</h4>
              <table>
                <thead><tr><th>Plat</th><th>Texture</th>{etab.convives.map((c) => <th key={c.typeConviveId} className="n">{c.typeConvive.nom}</th>)}</tr></thead>
                <tbody>
                  {plats.filter((p) => p.composante === comp).flatMap((p) => p.recette.textures.map((t, i) => (
                    <tr key={`${p.id}_${t}`}>
                      <td>{i === 0 && <><strong>{p.recette.nom}</strong>{p.option && <span className="badge violet">option {p.option.toLowerCase()}</span>}<br />{p.recette.regimes.map((x) => <span key={x} className="badge vert">{x}</span>)}
                        {[...new Set([...p.recette.ingredients, ...p.recette.liees.flatMap((l) => l.enfant.ingredients)].flatMap((g) => g.produit.allergenes))].map((a) => <span key={a} className="badge rouge">{a}</span>)}</>}</td>
                      <td className="muted">{t}</td>
                      {etab.convives.map((c) => (
                        <td key={c.typeConviveId} className="n">
                          <input type="number" min="0" className="petit" placeholder="0" name={`q_${p.recetteId}_${c.typeConviveId}_${t}`} defaultValue={valeur(p.recetteId, c.typeConviveId, t)} disabled={!modifiable} />
                        </td>
                      ))}
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          ))}
          {modifiable && (
            <div className="barre-actions">
              {origine === "client" && <button name="envoyer" value="0" className="second">Enregistrer le brouillon</button>}
              <button name="envoyer" value="1">{origine === "client" ? "Envoyer la commande" : "Enregistrer la correction"}</button>
            </div>
          )}
        </form>
      )}
    </>
  );
}
