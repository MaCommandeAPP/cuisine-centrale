import Link from "next/link";
import type { Repas } from "@prisma/client";
import { exigerDroit } from "@/lib/auth";
import { filtreCommandesClients, cuisineCourante } from "@/lib/contexte";
import { parametresCuisine } from "@/lib/parametres";
import { genererConditionnements, type GroupeCondi } from "@/lib/conditionnements";
import { aujourdhuiISO, versDate, ajouterJours, versISO } from "@/lib/dates";
import BoutonImprimer from "@/components/BoutonImprimer";
import OngletsCondi from "@/components/OngletsCondi";

export const dynamic = "force-dynamic";

const g2 = (n: number) => (n > 0 ? n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");
const jourCourt = (iso: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(/^./, (c) => c.toUpperCase());
const jourNum = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const VUES: [string, string][] = [["condi", "Récap. des conditionnements"], ["production", "Production totale (poids net)"], ["commandes", "Récap. des commandes"], ["clients", "Détail par client"]];

// Générer les conditionnements : commandes de la période → contenants par plat (selon les modèles), production en poids net
export default async function Page({ searchParams }: { searchParams: Promise<{ du?: string; au?: string; repas?: string; vue?: string; atelier?: string }> }) {
  const u = await exigerDroit("production");
  const sp = await searchParams;
  const demain = versISO(ajouterJours(versDate(aujourdhuiISO()), 1));
  const du = sp.du ?? demain;
  const au = sp.au && sp.au >= du ? sp.au : du;
  const repas: Repas[] = sp.repas === "MIDI" ? ["MIDI"] : sp.repas === "SOIR" ? ["SOIR"] : ["MIDI", "SOIR"];
  const vue = VUES.some(([v]) => v === sp.vue) ? sp.vue! : "condi";
  const [jours, prm] = await Promise.all([
    genererConditionnements(versDate(du), versDate(au), repas, await filtreCommandesClients(u)),
    parametresCuisine(await cuisineCourante(u)),
  ]);
  const auPoids = prm?.modeProduction === "POIDS";
  const ateliers = [...new Set(jours.flatMap((j) => [...j.groupes.map((g) => g.atelier), ...j.production.map((p) => p.atelier)]))].sort();
  const atelier = sp.atelier && ateliers.includes(sp.atelier) ? sp.atelier : "";
  const garder = <T extends { atelier: string }>(l: T[]) => (atelier ? l.filter((x) => x.atelier === atelier) : l);
  const lien = (v: string) => `/conditionnement?${new URLSearchParams({ du, au, repas: sp.repas ?? "", atelier, vue: v })}`;
  const titre = VUES.find(([v]) => v === vue)![1];
  const periode = du === au ? jourCourt(du) : `du ${jourCourt(du)} au ${jourCourt(au)}`;

  const lignesGroupe = (g: GroupeCondi) => auPoids ? (
    // Production au poids : la cuisine choisit elle-même ses bacs
    g.parClient.map((c) => {
      const poids = c.lignes.reduce((s, l) => s + l.poids * l.nb, 0);
      return (
        <tr key={`${g.cle}|${c.client}`} className="bac">
          <td>{c.client}</td><td className="c">Gr</td><td className="n"><span className="bac-vide" /></td><td className="n">{g2(poids)}</td><td className="c">{g.atelier}</td>
        </tr>
      );
    })
  ) : g.lignes.flatMap((l) => [
    <tr key={`${g.cle}|${l.contenant}|${l.poids}`} className="bac">
      <td>▢ {l.contenant}</td><td></td><td className="n"><strong>{l.nb}</strong></td><td className="n"><strong>{g2(l.poids)}</strong></td><td className="c">{g.atelier}</td>
    </tr>,
    ...(l.recettes.length > 1 ? l.recettes.map((r) => (
      <tr key={`${g.cle}|${l.contenant}|${l.poids}|${r.nom}`} className="rec">
        <td>- {r.nom}</td><td className="c">Gr</td><td></td><td className="n">{g2(r.poids)}</td><td className="c">{g.atelier}</td>
      </tr>
    )) : []),
  ]);

  return (
    <>
      <div className="no-print">
        <h2>Conditionnement</h2>
        <OngletsCondi actif="/conditionnement" />
        <form className="carte ligne" style={{ alignItems: "flex-end" }}>
          <label className="champ">Date de consommation du<input type="date" name="du" defaultValue={du} /></label>
          <label className="champ">au<input type="date" name="au" defaultValue={au} /></label>
          <label className="champ">Service<select name="repas" defaultValue={sp.repas ?? ""}><option value="">Midi et soir</option><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select></label>
          <label className="champ">Atelier<select name="atelier" defaultValue={atelier}><option value="">Tous</option>{ateliers.map((a) => <option key={a}>{a}</option>)}</select></label>
          <input type="hidden" name="vue" value={vue} />
          <button>Générer les conditionnements</button>
          <BoutonImprimer libelle="Imprimer / PDF" />
        </form>
        <p className="muted">
          Production {auPoids ? <strong>au poids</strong> : <strong>au conditionnement</strong>} : {auPoids ? "le poids de chaque client, la cuisine choisit ses bacs." : "les contenants sont calculés d'après le modèle de chaque fiche (Attribution condi.)."}
          {" "}Se change dans les Réglages du site de la cuisine.
        </p>
        <div className="onglets-menus" style={{ marginBottom: 12 }}>
          {VUES.map(([v, l]) => <Link key={v} href={lien(v)} className={`onglet-menu${v === vue ? " actif" : ""}`}>{l}</Link>)}
        </div>
      </div>

      {jours.length === 0 ? <div className="carte"><p className="muted">Aucune commande pour cette période.</p></div> : (
        <div className="carte">
          <h2 style={{ margin: "0 0 2px" }}>{vue === "condi" ? "Liste des conditionnements" : titre} : <span style={{ fontWeight: 400 }}>{periode}</span></h2>
          <p style={{ margin: "0 0 12px", fontWeight: 600 }}>Par date de conso.{atelier && ` · ${atelier}`}</p>

          {vue === "condi" && (
            <table className="liste-condi">
              <thead><tr><th>Liste des fiches recettes</th><th className="c">Unité</th><th className="n">{auPoids ? "Bac choisi" : "Nb. condi."}</th><th className="n">{auPoids ? "Poids" : "Pds. max"}</th><th className="c">Atelier</th></tr></thead>
              <tbody>
                {jours.map((j) => [
                  <tr key={j.date} className="jour"><td colSpan={5}>{jourCourt(j.date)}</td></tr>,
                  ...garder(j.groupes).flatMap((g) => [
                    <tr key={g.cle} className="groupe">
                      <td>{g.libelle.split(" + ").map((n, i) => <div key={n}>{i ? "+ " : ""}{n}</div>)}{g.texture !== "Normale" && <span className="badge orange">{g.texture}</span>}</td>
                      <td className="c">Gr</td><td className="n">{auPoids ? "" : g.lignes.reduce((s, l) => s + l.nb, 0)}</td><td className="n">{g2(g.poidsTotal)}</td><td className="c">{g.atelier}</td>
                    </tr>,
                    ...lignesGroupe(g),
                  ]),
                ])}
              </tbody>
            </table>
          )}

          {vue === "production" && (
            <table className="liste-condi">
              <thead><tr><th>Production totale (poids net)</th><th className="c">Unité</th><th className="n">Gr. total</th><th className="c">Atelier</th><th className="c">Produit le</th><th className="c">Date conso.</th></tr></thead>
              <tbody>
                {jours.map((j) => [
                  <tr key={j.date} className="jour"><td colSpan={6}>{jourCourt(j.date)}</td></tr>,
                  ...garder(j.production).map((p) => (
                    <tr key={`${j.date}|${p.recette}`}><td>{p.recette}</td><td className="c">Gr</td><td className="n">{g2(p.poids)}</td><td className="c">{p.atelier}</td><td className="c">{jourNum(p.produitLe)}</td><td className="c">{jourNum(j.date)}</td></tr>
                  )),
                ])}
              </tbody>
            </table>
          )}

          {vue === "commandes" && (
            <table className="liste-condi">
              <thead><tr><th>Récap. des commandes</th><th>Convive</th><th className="n">Gr.</th><th className="n">Eff.</th><th className="n">Poids</th></tr></thead>
              <tbody>
                {jours.map((j) => {
                  const lignes = garder(j.commandes);
                  const clients = [...new Set(lignes.map((c) => `${c.client}|${c.repas}`))];
                  return [
                    <tr key={j.date} className="jour"><td colSpan={5}>{jourCourt(j.date)}</td></tr>,
                    ...clients.flatMap((k) => {
                      const [client, r] = k.split("|");
                      const ls = lignes.filter((c) => c.client === client && c.repas === r);
                      return [
                        <tr key={k} className="groupe"><td colSpan={5}>{client} <span className="muted" style={{ fontWeight: 400 }}>· {r === "MIDI" ? "midi" : "soir"}</span></td></tr>,
                        ...ls.map((c, i) => <tr key={`${k}|${i}`} className="bac"><td>{c.recette}{c.texture !== "Normale" && ` (${c.texture.toLowerCase()})`}</td><td>{c.convive}</td><td className="n">{g2(c.grammage)}</td><td className="n">{c.portions}</td><td className="n">{g2(c.poids)}</td></tr>),
                      ];
                    }),
                    <tr key={`${j.date}-somme`}><td colSpan={3}><strong>Somme</strong></td><td className="n"><strong>{lignes.reduce((s, c) => s + c.portions, 0)}</strong></td><td className="n"><strong>{g2(lignes.reduce((s, c) => s + c.poids, 0))}</strong></td></tr>,
                  ];
                })}
              </tbody>
            </table>
          )}

          {vue === "clients" && (
            <table className="liste-condi">
              <thead><tr><th>Client et plat</th><th>Conditionnement</th><th className="n">Nb.</th><th className="n">Poids par contenant</th><th className="c">Atelier</th></tr></thead>
              <tbody>
                {jours.map((j) => {
                  const parClient = new Map<string, { g: GroupeCondi; lignes: GroupeCondi["lignes"] }[]>();
                  for (const g of garder(j.groupes)) for (const c of g.parClient) parClient.set(c.client, [...(parClient.get(c.client) ?? []), { g, lignes: c.lignes }]);
                  return [
                    <tr key={j.date} className="jour"><td colSpan={5}>{jourCourt(j.date)}</td></tr>,
                    ...[...parClient.keys()].sort().flatMap((client) => [
                      <tr key={`${j.date}|${client}`} className="groupe"><td colSpan={5}>{client}</td></tr>,
                      ...parClient.get(client)!.flatMap(({ g, lignes }) => lignes.map((l) => (
                        <tr key={`${j.date}|${client}|${g.cle}|${l.contenant}|${l.poids}`} className="bac">
                          <td>{g.libelle}</td><td>{auPoids ? <span className="bac-vide" /> : l.contenant}</td><td className="n">{auPoids ? "" : l.nb}</td><td className="n">{g2(auPoids ? l.poids * l.nb : l.poids)}</td><td className="c">{g.atelier}</td>
                        </tr>
                      ))),
                    ]),
                  ];
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
