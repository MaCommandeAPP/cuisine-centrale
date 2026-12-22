import { carteIdEtablissement } from "@/lib/menus";
import Link from "next/link";
import { db } from "@/lib/db";
import { contexteClient } from "@/lib/client";
import { aujourdhuiISO, versDate, versISO, ajouterJours, lundiDe, jourSemaine } from "@/lib/dates";
import { COMPOSANTES } from "@/lib/constantes";
import { COMPOSANTES_PARTAGEES } from "@/lib/grammage-partage";
import EnteteClient from "@/components/EnteteClient";
import BoutonImprimer from "@/components/BoutonImprimer";
import LogoSociete from "@/components/LogoSociete";
import type { Repas } from "@prisma/client";

export const dynamic = "force-dynamic";

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const PICTO: Record<string, string> = { "Végétarien": "🌿", "Sans porc": "SP", "Sans gluten": "SG", "Sans lactose": "SL", "Hypocalorique": "HC" };

export default async function Page({ params, searchParams }: { params: Promise<{ etab: string }>; searchParams: Promise<{ semaine?: string; midi?: string; soir?: string; allergenes?: string; produits?: string; envoye?: string }> }) {
  const { etab: id } = await params;
  const sp = await searchParams;
  const { u, etab, sites, cuisine, parametres } = await contexteClient(Number(id));
  const lundi = lundiDe(versDate(sp.semaine ?? aujourdhuiISO()));
  const dimanche = ajouterJours(lundi, 6);
  // Par défaut : les repas servis à l'établissement, allergènes affichés
  const serviMidi = etab.services.some((s) => s.repas === "MIDI"), serviSoir = etab.services.some((s) => s.repas === "SOIR");
  const choix = sp.envoye ? { midi: !!sp.midi, soir: !!sp.soir, allergenes: !!sp.allergenes, produits: !!sp.produits } : { midi: serviMidi, soir: serviSoir, allergenes: true, produits: false };
  const repasChoisis = (["MIDI", "SOIR"] as Repas[]).filter((r) => (r === "MIDI" ? choix.midi : choix.soir));
  const menus = await db.menu.findMany({
    where: { carteId: await carteIdEtablissement(etab), date: { gte: lundi, lte: dimanche }, publie: true, repas: { in: repasChoisis } },
    include: { plats: { include: { recette: { include: { ingredients: { include: { produit: true } }, liees: { include: { enfant: { include: { ingredients: { include: { produit: true } } } } } } } } }, orderBy: { ordre: "asc" } } },
  });
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  const titreSemaine = `du ${lundi.getUTCDate()}${lundi.getUTCMonth() !== dimanche.getUTCMonth() ? " " + MOIS[lundi.getUTCMonth()] : ""} au ${dimanche.getUTCDate()} ${MOIS[dimanche.getUTCMonth()]} ${dimanche.getUTCFullYear()}`;
  const rang = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };
  const lien = (l: Date) => `/client/${etab.id}/menus?semaine=${versISO(l)}${sp.envoye ? `&envoye=1${choix.midi ? "&midi=1" : ""}${choix.soir ? "&soir=1" : ""}${choix.allergenes ? "&allergenes=1" : ""}${choix.produits ? "&produits=1" : ""}` : ""}`;

  return (
    <>
      <EnteteClient u={u} sites={sites} actif={etab} cuisine={cuisine} onglet="menus" />
      <main className="ec-contenu">
        <section className="ec-hero no-print">
          <div><p className="ec-surtitre">Menus à imprimer</p><h1>Semaine {titreSemaine}</h1><p>Choisissez vos options, puis « Imprimer ou enregistrer en PDF » (dans la fenêtre d'impression, choisissez « Enregistrer au format PDF »).</p></div>
        </section>
        <form className="ec-options no-print">
          <input type="hidden" name="envoye" value="1" /><input type="hidden" name="semaine" value={versISO(lundi)} />
          <div className="ec-semaine-nav">
            <Link className="bouton second" href={lien(ajouterJours(lundi, -7))}>←</Link>
            <strong>Semaine {titreSemaine}</strong>
            <Link className="bouton second" href={lien(ajouterJours(lundi, 7))}>→</Link>
          </div>
          <div className="coches">
            <label><input type="checkbox" name="midi" value="1" defaultChecked={choix.midi} /> Midi</label>
            <label><input type="checkbox" name="soir" value="1" defaultChecked={choix.soir} /> Soir</label>
            <label><input type="checkbox" name="allergenes" value="1" defaultChecked={choix.allergenes} /> Allergènes</label>
            <label><input type="checkbox" name="produits" value="1" defaultChecked={choix.produits} /> Produits utilisés</label>
          </div>
          <button className="second">Mettre à jour l'aperçu</button>
          <BoutonImprimer libelle="Imprimer ou enregistrer en PDF" principal />
        </form>

        {repasChoisis.length === 0 && <div className="alerte no-print">Cochez au moins un repas.</div>}
        {repasChoisis.map((repas) => {
          const joursServis = jours.filter((d) => etab.services.some((s) => s.jour === jourSemaine(d) && s.repas === repas));
          const menusRepas = menus.filter((m) => m.repas === repas);
          const composantes = [...new Set(menusRepas.flatMap((m) => m.plats.map((p) => p.composante)))].sort((a, b) => rang(a) - rang(b));
          const regimes = [...new Set(menusRepas.flatMap((m) => m.plats.flatMap((p) => p.recette.regimes)))].filter((r) => PICTO[r]);
          return (
            <article key={repas} className="feuille-menu">
              <header className="fm-tete">
                <div className="fm-marque"><LogoSociete repli="logiciel" className="fm-logo" /><div><strong>{cuisine}</strong><span>{etab.nom}</span></div></div>
                <div className="fm-titre"><span>Menus · {repas === "MIDI" ? "Déjeuner" : "Dîner"}</span><h2>Semaine {titreSemaine}</h2></div>
              </header>
              {menusRepas.length === 0 || joursServis.length === 0 ? <p className="fm-vide">Les menus de cette semaine ne sont pas encore publiés.</p> : (
                <table className="fm-table" style={{ ["--nb" as string]: joursServis.length }}>
                  <thead><tr><th className="fm-coin"></th>{joursServis.map((d) => <th key={versISO(d)}><span>{JOURS[jourSemaine(d) - 1]}</span><strong>{d.getUTCDate()}</strong></th>)}</tr></thead>
                  <tbody>
                    {composantes.map((comp) => (
                      <tr key={comp}>
                        <th className="fm-comp">{comp}</th>
                        {joursServis.map((d) => {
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
                <div>{choix.allergenes ? "Allergènes à déclaration obligatoire (règlement INCO). " : ""}Menus susceptibles de modifications selon les approvisionnements.{parametres.telephone ? ` · ${parametres.telephone}` : ""}</div>
              </footer>
            </article>
          );
        })}
      </main>
    </>
  );
}
