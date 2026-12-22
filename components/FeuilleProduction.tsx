import Link from "next/link";
import type { GroupeCondi, JourRecap } from "@/lib/conditionnements";
import BoutonImprimer from "./BoutonImprimer";

const g2 = (n: number) => (n > 0 ? n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");
export const jourCourt = (iso: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(/^./, (c) => c.toUpperCase());
const jourNum = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const VUES: [string, string][] = [["condi", "Récap. des conditionnements"], ["production", "Production totale (poids net)"], ["commandes", "Récap. des commandes"], ["clients", "Détail par client"]];

/** Production générée : récapitulatifs par jour, au conditionnement (bacs calculés) ou au poids. */
export type OptionsFeuille = { jours: JourRecap[]; auPoids: boolean; previ: boolean; atelier: string; parProd: boolean; /** Adresse de la page avec d'autres réglages d'affichage */ lien: (q: Record<string, string>) => string };

export const ateliersDe = (jours: JourRecap[]) => [...new Set(jours.flatMap((j) => [...j.groupes.map((g) => g.atelier), ...j.production.map((p) => p.atelier)]))].sort();
export const periodeFeuille = (du: string, au: string) => (du === au ? jourCourt(du) : `du ${jourCourt(du)} au ${jourCourt(au)}`);
export const vueImprimee = (v?: string) => (VUES.some(([x]) => x === v) ? v! : null);

function tableau(v: string, { jours, auPoids, atelier, parProd }: OptionsFeuille) {
  const garder = <T extends { atelier: string }>(l: T[]) => (atelier ? l.filter((x) => x.atelier === atelier) : l);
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
          {v === "condi" && (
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

          {v === "production" && (
            <table className="liste-condi">
              <thead><tr><th>Production totale (poids net)</th><th className="c">Unité</th><th className="n">Gr. total</th><th className="c">Atelier</th><th className="c">Produit le</th><th className="c">Date conso.</th></tr></thead>
              <tbody>
                {(parProd
                  // Par date de production : ce que chaque journée de travail doit sortir, toutes dates de conso. confondues
                  ? [...new Set(jours.flatMap((j) => j.production.map((p) => p.produitLe)))].sort().map((d) => ({ titre: `Produit le ${jourCourt(d)}`, cle: `p${d}`, lignes: jours.flatMap((j) => garder(j.production).filter((p) => p.produitLe === d).map((p) => ({ ...p, conso: j.date }))) }))
                  : jours.map((j) => ({ titre: jourCourt(j.date), cle: j.date, lignes: garder(j.production).map((p) => ({ ...p, conso: j.date })) }))
                ).map((b) => [
                  <tr key={b.cle} className="jour"><td colSpan={6}>{b.titre}</td></tr>,
                  ...b.lignes.map((p) => (
                    <tr key={`${b.cle}|${p.conso}|${p.recette}`}><td>{p.recette}</td><td className="c">Gr</td><td className="n">{g2(p.poids)}</td><td className="c">{p.atelier}</td><td className="c">{jourNum(p.produitLe)}</td><td className="c">{jourNum(p.conso)}</td></tr>
                  )),
                ])}
              </tbody>
            </table>
          )}

          {v === "commandes" && (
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

          {v === "clients" && (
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
    </>
  );
}

const vide = (o: OptionsFeuille) => <p className="muted" style={{ margin: 8 }}>{o.previ ? "Aucun prévisionnel, ou aucun menu," : "Aucune commande"} pour cette période.</p>;

/** Impression d'un panneau : la liste seule, en pleine page (PDF « Liste des conditionnements »…) */
export function ImpressionFeuille({ vue, periode, ...o }: OptionsFeuille & { vue: string; periode: string }) {
  return (
    <div className="carte feuille-prod-impression">
      <div className="ligne no-print"><Link className="bouton second" href={o.lien({})}>← Retour</Link><BoutonImprimer libelle="Imprimer / PDF" principal /></div>
      <h2 style={{ margin: "0 0 2px" }}>{vue === "condi" ? "Liste des conditionnements" : VUES.find(([v]) => v === vue)![1]} : <span style={{ fontWeight: 400 }}>{periode}</span></h2>
      <p style={{ margin: "0 0 12px", fontWeight: 600 }}>{vue === "production" && o.parProd ? "Par date de prod." : "Par date de conso."}{o.atelier && ` · ${o.atelier}`} · production {o.auPoids ? "au poids" : "au conditionnement"}{o.previ && " · sur le prévisionnel"}</p>
      {o.jours.length ? tableau(vue, o) : vide(o)}
    </div>
  );
}

/** Feuille de production en panneaux : commandes à gauche (sous les critères), conditionnements et production totale à droite. */
export default function FeuilleProduction({ criteres, ...o }: OptionsFeuille & { criteres?: React.ReactNode }) {
  const { jours, auPoids, parProd } = o;
  const contenu = (v: string) => (jours.length ? tableau(v, o) : vide(o));
  const entetePanneau = (v: string, extra?: React.ReactNode) => (
    <div className="panneau-titre no-print">
      <strong>{VUES.find(([x]) => x === v)![1]}</strong>
      {extra}
      <Link className="bouton second petit-bouton" href={o.lien({ imprimer: v })} title="Imprimer ou enregistrer en PDF">🖨 Imprimer</Link>
    </div>
  );
  return (
    <div className="feuille-prod">
      <div className="fp-gauche">
        {criteres}
        <div className="carte fp-panneau">
          {entetePanneau("commandes")}
          <div className="fp-defile">{contenu("commandes")}</div>
        </div>
      </div>
      <div className="fp-droite">
        <div className="carte fp-panneau">
          {entetePanneau("condi", <span className="badge bleu">{auPoids ? "au poids" : "au conditionnement"}{o.previ && " · prévisionnel"}</span>)}
          <div className="fp-defile">{contenu("condi")}</div>
        </div>
        <div className="carte fp-panneau">
          {entetePanneau("production", (
            <span className="onglets-menus" style={{ margin: 0 }}>
              <Link href={o.lien({ par: "conso" })} className={`onglet-menu${parProd ? "" : " actif"}`}>Date conso.</Link>
              <Link href={o.lien({ par: "prod" })} className={`onglet-menu${parProd ? " actif" : ""}`}>Date prod.</Link>
            </span>
          ))}
          <div className="fp-defile">{contenu("production")}</div>
        </div>
        <details className="carte fp-panneau">
          <summary><strong>Détail par client</strong> <span className="muted">(contenants de chaque client)</span></summary>
          {entetePanneau("clients")}
          {contenu("clients")}
        </details>
      </div>
    </div>
  );
}
