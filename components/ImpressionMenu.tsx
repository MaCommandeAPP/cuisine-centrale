import Link from "next/link";
import { db } from "@/lib/db";
import type { UtilisateurConnecte } from "@/lib/auth";
import { cartesAccessibles } from "@/lib/menus";
import { societeCourante } from "@/lib/societes";
import { parametresCuisine } from "@/lib/parametres";
import { cuisineCourante } from "@/lib/contexte";
import { aujourdhuiISO, versDate, versISO, ajouterJours, lundiDe } from "@/lib/dates";
import { COMPOSANTES } from "@/lib/constantes";
import { COMPOSANTES_PARTAGEES } from "@/lib/grammage-partage";
import LogoSociete from "@/components/LogoSociete";
import BoutonImprimer from "@/components/BoutonImprimer";
import type { Repas } from "@prisma/client";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const PICTO: Record<string, string> = { "Végétarien": "🌿", "Sans porc": "SP", "Sans gluten": "SG", "Sans lactose": "SL", "Hypocalorique": "HC" };
export type ChoixImpression = { semaine?: string; midi?: string; soir?: string; allergenes?: string; produits?: string; envoye?: string };

/**
 * Menu de la semaine à imprimer depuis l'onglet Menus (cuisine, diététicienne, code de gestion) :
 * une page par repas, au logo de la société, avec allergènes, régimes et options.
 */
export default async function ImpressionMenu({ u, base, carteId, sp, site }: {
  u: UtilisateurConnecte; base: string; carteId: number; sp: ChoixImpression; site?: { id: number; modules: string[] } | null;
}) {
  const cartes = await cartesAccessibles(u, site);
  const carte = cartes.find((c) => c.id === carteId) ?? cartes.find((c) => c.actif && !c.reference) ?? cartes[0];
  const [societe, prm] = await Promise.all([societeCourante(), parametresCuisine(site ? site.id : await cuisineCourante(u))]);
  const nomSociete = societe?.nom ?? prm?.nomCuisine ?? "Cuisine centrale";
  const lundi = lundiDe(versDate(sp.semaine ?? aujourdhuiISO()));
  const dimanche = ajouterJours(lundi, 6);
  const choix = sp.envoye ? { midi: !!sp.midi, soir: !!sp.soir, allergenes: !!sp.allergenes, produits: !!sp.produits } : { midi: true, soir: true, allergenes: true, produits: false };
  const repasChoisis = (["MIDI", "SOIR"] as Repas[]).filter((r) => (r === "MIDI" ? choix.midi : choix.soir));
  const menus = carte ? await db.menu.findMany({
    where: { carteId: carte.id, date: { gte: lundi, lte: dimanche }, repas: { in: repasChoisis } },
    include: { plats: { include: { recette: { include: { ingredients: { include: { produit: true } }, liees: { include: { enfant: { include: { ingredients: { include: { produit: true } } } } } } } } }, orderBy: { ordre: "asc" } } },
  }) : [];
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  const titreSemaine = `du ${lundi.getUTCDate()}${lundi.getUTCMonth() !== dimanche.getUTCMonth() ? " " + MOIS[lundi.getUTCMonth()] : ""} au ${dimanche.getUTCDate()} ${MOIS[dimanche.getUTCMonth()]} ${dimanche.getUTCFullYear()}`;
  const rang = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };
  const options = (l: Date) => new URLSearchParams({ semaine: versISO(l), carte: String(carte?.id ?? ""), ...(sp.envoye ? { envoye: "1", ...(choix.midi ? { midi: "1" } : {}), ...(choix.soir ? { soir: "1" } : {}), ...(choix.allergenes ? { allergenes: "1" } : {}), ...(choix.produits ? { produits: "1" } : {}) } : {}) });
  const brouillons = menus.some((m) => !m.publie && m.plats.length > 0);

  return (
    <>
      <div className="no-print">
        <div className="ligne" style={{ alignItems: "center" }}>
          <Link className="bouton second" href={`${base}?carte=${carte?.id ?? ""}&semaine=${versISO(lundi)}`}>← Retour aux menus</Link>
          <h2 style={{ margin: 0 }}>Imprimer le menu</h2>
        </div>
        <form className="carte ec-options">
          <input type="hidden" name="envoye" value="1" />
          <label className="champ">Menu<select name="carte" defaultValue={carte?.id}>{cartes.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.reference ? " (référence)" : ""}</option>)}</select></label>
          <label className="champ">Semaine du<input type="date" name="semaine" defaultValue={versISO(lundi)} /></label>
          <div className="ec-semaine-nav">
            <Link className="bouton second" href={`${base}/imprimer?${options(ajouterJours(lundi, -7))}`}>←</Link>
            <strong>Semaine {titreSemaine}</strong>
            <Link className="bouton second" href={`${base}/imprimer?${options(ajouterJours(lundi, 7))}`}>→</Link>
          </div>
          <div className="coches">
            <label><input type="checkbox" name="midi" value="1" defaultChecked={choix.midi} /> Midi</label>
            <label><input type="checkbox" name="soir" value="1" defaultChecked={choix.soir} /> Soir</label>
            <label><input type="checkbox" name="allergenes" value="1" defaultChecked={choix.allergenes} /> Allergènes</label>
            <label><input type="checkbox" name="produits" value="1" defaultChecked={choix.produits} /> Produits utilisés</label>
          </div>
          <button className="second">Mettre à jour l&apos;aperçu</button>
          <BoutonImprimer libelle="Imprimer ou enregistrer en PDF" principal />
        </form>
        {brouillons && <div className="alerte">Certains jours ne sont pas encore publiés : ils sont imprimés quand même.</div>}
        {repasChoisis.length === 0 && <div className="alerte">Cochez au moins un repas.</div>}
      </div>

      {carte && repasChoisis.map((repas) => {
        const menusRepas = menus.filter((m) => m.repas === repas);
        // Du lundi au vendredi, plus le week-end s'il a des plats
        const joursAffiches = jours.filter((d, i) => i < 5 || menusRepas.some((m) => versISO(m.date) === versISO(d) && m.plats.length > 0));
        const composantes = [...new Set(menusRepas.flatMap((m) => m.plats.map((p) => p.composante)))].sort((a, b) => rang(a) - rang(b));
        const regimes = [...new Set(menusRepas.flatMap((m) => m.plats.flatMap((p) => p.recette.regimes)))].filter((r) => PICTO[r]);
        return (
          <article key={repas} className="feuille-menu">
            <header className="fm-tete">
              <div className="fm-marque"><LogoSociete repli="logiciel" className="fm-logo" /><div><strong>{nomSociete}</strong><span>{carte.nom}{carte.typeConvive && !carte.nom.includes(carte.typeConvive.nom) ? ` · ${carte.typeConvive.nom}` : ""}</span></div></div>
              <div className="fm-titre"><span>Menus · {repas === "MIDI" ? "Déjeuner" : "Dîner"}</span><h2>Semaine {titreSemaine}</h2></div>
            </header>
            {menusRepas.every((m) => m.plats.length === 0) ? <p className="fm-vide">Aucun plat pour cette semaine.</p> : (
              <table className="fm-table">
                <thead><tr><th className="fm-coin"></th>{joursAffiches.map((d) => <th key={versISO(d)}><span>{JOURS[(d.getUTCDay() + 6) % 7]}</span><strong>{d.getUTCDate()}</strong></th>)}</tr></thead>
                <tbody>
                  {composantes.map((comp) => (
                    <tr key={comp}>
                      <th className="fm-comp">{comp}</th>
                      {joursAffiches.map((d) => {
                        const m = menusRepas.find((x) => versISO(x.date) === versISO(d));
                        const plats = (m?.plats ?? []).filter((p) => p.composante === comp).sort((a, b) => (a.option ?? "").localeCompare(b.option ?? ""));
                        return (
                          <td key={versISO(d)}>
                            {plats.map((p, i) => {
                              const ingr = [...p.recette.ingredients, ...p.recette.liees.flatMap((l) => l.enfant.ingredients)];
                              const allerg = [...new Set(ingr.flatMap((x) => x.produit.allergenes))].sort();
                              return (
                                <div key={p.id} className="fm-plat">
                                  {i > 0 && !p.option && <div className="fm-ou">{COMPOSANTES_PARTAGEES.includes(comp) ? "et" : "ou"}</div>}
                                  <div className="fm-nom">{p.option && <span className="fm-option">Option {p.option.toLowerCase()} : </span>}{p.recette.nom}{p.recette.liees.length > 0 && <span className="fm-sauce">, {p.recette.liees.map((l) => l.enfant.nom.toLowerCase()).join(", ")}</span>}{p.recette.regimes.filter((r) => PICTO[r]).map((r) => <span key={r} className="fm-picto" title={r}>{PICTO[r]}</span>)}</div>
                                  {choix.allergenes && allerg.length > 0 && <div className="fm-allerg">Allergènes : {allerg.join(", ")}</div>}
                                  {choix.produits && ingr.length > 0 && <div className="fm-produits">{[...new Map(ingr.map((x) => [x.produit.id, x])).values()].map((x) => x.produit.nom + (x.produit.labels.length ? ` (${x.produit.labels.join(", ")})` : "")).join(" · ")}</div>}
                                </div>
                              );
                            })}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <footer className="fm-pied">
              <div>{regimes.map((r) => <span key={r} className="fm-legende"><span className="fm-picto">{PICTO[r]}</span>{r}</span>)}</div>
              <div>{choix.allergenes ? "Allergènes à déclaration obligatoire (règlement INCO). " : ""}Menus susceptibles de modifications selon les approvisionnements.{prm?.telephone ? ` · ${prm.telephone}` : ""}</div>
            </footer>
          </article>
        );
      })}
    </>
  );
}
