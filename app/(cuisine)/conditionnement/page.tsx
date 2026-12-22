import Link from "next/link";
import type { Prisma, Repas } from "@prisma/client";
import { exigerDroit } from "@/lib/auth";
import { filtreCommandesClients, cuisineCourante } from "@/lib/contexte";
import { parametresCuisine } from "@/lib/parametres";
import { genererConditionnements, type GroupeCondi } from "@/lib/conditionnements";
import { aujourdhuiISO, versDate, ajouterJours, versISO } from "@/lib/dates";
import ChoixBase from "@/components/ChoixBase";
import { commandesPrevues } from "@/lib/previsionnel";
import { baseDe } from "@/lib/previsionnel-calcul";
import BoutonImprimer from "@/components/BoutonImprimer";
import { db } from "@/lib/db";
import { enregistrerPlan } from "@/lib/actions";
import OngletsCondi from "@/components/OngletsCondi";

export const dynamic = "force-dynamic";

const g2 = (n: number) => (n > 0 ? n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—");
const jourCourt = (iso: string) => new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(/^./, (c) => c.toUpperCase());
const jourNum = (iso: string) => new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
const VUES: [string, string][] = [["condi", "Récap. des conditionnements"], ["production", "Production totale (poids net)"], ["commandes", "Récap. des commandes"], ["clients", "Détail par client"]];

// Feuille de production (Générer les conditionnements) : un seul écran en trois panneaux comme dans les logiciels de cuisine centrale.
// À gauche les critères et le récap. des commandes ; à droite le récap. des conditionnements et la production totale en poids net.
// La production se fait au conditionnement (bacs calculés d'après les modèles) ou au poids (la cuisine choisit ses bacs) : choix sur l'écran.
export default async function Page({ searchParams }: { searchParams: Promise<{ du?: string; au?: string; repas?: string; vue?: string; atelier?: string; mode?: string; clients?: string | string[]; par?: string; imprimer?: string; base?: string }> }) {
  const u = await exigerDroit("production");
  const sp = await searchParams;
  const demain = versISO(ajouterJours(versDate(aujourdhuiISO()), 1));
  const du = sp.du ?? demain;
  const au = sp.au && sp.au >= du ? sp.au : du;
  const repas: Repas[] = sp.repas === "MIDI" ? ["MIDI"] : sp.repas === "SOIR" ? ["SOIR"] : ["MIDI", "SOIR"];
  const base = baseDe(sp.base);
  const filtre = await filtreCommandesClients(u);
  // Clients ayant commandé (ou prévus) sur la période (filtre « Uniquement les clients »)
  const clientsPeriode = await db.etablissement.findMany({
    where: base === "previ"
      ? { actif: true, previsions: { some: { ...(filtre as Prisma.PrevisionWhereInput), date: { gte: versDate(du), lte: versDate(au) }, repas: { in: repas } } } }
      : { commandes: { some: { ...filtre, date: { gte: versDate(du), lte: versDate(au) }, repas: { in: repas }, statut: { not: "BROUILLON" } } } },
    orderBy: { nom: "asc" }, select: { id: true, nom: true },
  });
  const choisis = [sp.clients ?? []].flat().flatMap((x) => x.split(",")).map(Number).filter((id) => clientsPeriode.some((c) => c.id === id));
  const [jours, prm] = await Promise.all([
    genererConditionnements(versDate(du), versDate(au), repas, choisis.length ? { AND: [filtre, { etablissementId: { in: choisis } }] } : filtre, base),
    parametresCuisine(await cuisineCourante(u)),
  ]);
  const alertes = base === "previ" ? (await commandesPrevues(versDate(du), versDate(au), repas, filtre)).alertes : [];
  // Mode de production : choisi sur l'écran, sinon celui des réglages de la cuisine
  const auPoids = sp.mode ? sp.mode === "poids" : prm?.modeProduction === "POIDS";
  const parProd = sp.par === "prod";
  const ateliers = [...new Set(jours.flatMap((j) => [...j.groupes.map((g) => g.atelier), ...j.production.map((p) => p.atelier)]))].sort();
  const atelier = sp.atelier && ateliers.includes(sp.atelier) ? sp.atelier : "";
  const garder = <T extends { atelier: string }>(l: T[]) => (atelier ? l.filter((x) => x.atelier === atelier) : l);
  const params = (q: Record<string, string>) => `/conditionnement?${new URLSearchParams({ du, au, repas: sp.repas ?? "", atelier, mode: auPoids ? "poids" : "condi", clients: choisis.join(","), par: parProd ? "prod" : "conso", base, ...q })}`;
  const imprimer = VUES.some(([v]) => v === sp.imprimer) ? sp.imprimer! : null;
  const vue = imprimer ?? (VUES.some(([v]) => v === sp.vue) ? sp.vue! : "condi");
  const titre = VUES.find(([v]) => v === vue)![1];
  const periode = du === au ? jourCourt(du) : `du ${jourCourt(du)} au ${jourCourt(au)}`;
  const unSeulRepas = du === au && repas.length === 1;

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

  const tableau = (v: string) => (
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
  const vide = <p className="muted" style={{ margin: 8 }}>{base === "previ" ? "Aucun prévisionnel, ou aucun menu," : "Aucune commande"} pour cette période.</p>;
  const entetePanneau = (v: string, extra?: React.ReactNode) => (
    <div className="panneau-titre no-print">
      <strong>{VUES.find(([x]) => x === v)![1]}</strong>
      {extra}
      <Link className="bouton second petit-bouton" href={params({ imprimer: v })} title="Imprimer ou enregistrer en PDF">🖨 Imprimer</Link>
    </div>
  );

  // Impression d'un panneau : la liste seule, en pleine page (PDF « Liste des conditionnements »…)
  if (imprimer) return (
    <div className="carte feuille-prod-impression">
      <div className="ligne no-print"><Link className="bouton second" href={params({})}>← Retour</Link><BoutonImprimer libelle="Imprimer / PDF" principal /></div>
      <h2 style={{ margin: "0 0 2px" }}>{vue === "condi" ? "Liste des conditionnements" : titre} : <span style={{ fontWeight: 400 }}>{periode}</span></h2>
      <p style={{ margin: "0 0 12px", fontWeight: 600 }}>{vue === "production" && parProd ? "Par date de prod." : "Par date de conso."}{atelier && ` · ${atelier}`} · production {auPoids ? "au poids" : "au conditionnement"}{base === "previ" && " · sur le prévisionnel"}</p>
      {jours.length ? tableau(vue) : vide}
    </div>
  );

  return (
    <>
      <div className="no-print">
        <h2>Générer les conditionnements</h2>
        <OngletsCondi actif="/conditionnement" />
        {alertes.map((a) => <div key={a} className="alerte">{a}</div>)}
      </div>
      <div className="feuille-prod">
        <div className="fp-gauche">
          <form className="carte formulaire fp-criteres">
            <div className="fp-ligne">
              <label className="champ">Date conso. du<input type="date" name="du" defaultValue={du} /></label>
              <label className="champ">au<input type="date" name="au" defaultValue={au} /></label>
            </div>
            <div className="fp-ligne">
              <label className="champ">Service<select name="repas" defaultValue={sp.repas ?? ""}><option value="">Midi et soir</option><option value="MIDI">Midi</option><option value="SOIR">Soir</option></select></label>
              <label className="champ">Atelier<select name="atelier" defaultValue={atelier}><option value="">Tous</option>{ateliers.map((a) => <option key={a}>{a}</option>)}</select></label>
            </div>
            <ChoixBase base={base} />
            <fieldset className="coches">
              <legend>Type de production</legend>
              <label className="coche"><input type="radio" name="mode" value="condi" defaultChecked={!auPoids} /> Au conditionnement : les bacs sont calculés d&apos;après le modèle de chaque fiche</label>
              <label className="coche"><input type="radio" name="mode" value="poids" defaultChecked={auPoids} /> Au poids : le poids de chaque client, la cuisine choisit ses bacs</label>
            </fieldset>
            {clientsPeriode.length > 0 && (
              <details className="fp-clients" open={choisis.length > 0}>
                <summary>Uniquement les clients {choisis.length ? `(${choisis.length} sélectionné${choisis.length > 1 ? "s" : ""})` : "(tous)"}</summary>
                <div className="fp-liste-clients">{clientsPeriode.map((c) => <label key={c.id} className="coche"><input type="checkbox" name="clients" value={c.id} defaultChecked={choisis.includes(c.id)} /> {c.nom}</label>)}</div>
              </details>
            )}
            <input type="hidden" name="par" value={parProd ? "prod" : "conso"} />
            <button>Générer</button>
          </form>
          <div className="carte fp-panneau">
            {entetePanneau("commandes")}
            <div className="fp-defile">{jours.length ? tableau("commandes") : vide}</div>
          </div>
        </div>
        <div className="fp-droite">
          <div className="carte fp-panneau">
            {entetePanneau("condi", <span className="badge bleu">{auPoids ? "au poids" : "au conditionnement"}{base === "previ" && " · prévisionnel"}</span>)}
            <div className="fp-defile">{jours.length ? tableau("condi") : vide}</div>
          </div>
          <div className="carte fp-panneau">
            {entetePanneau("production", (
              <span className="onglets-menus" style={{ margin: 0 }}>
                <Link href={params({ par: "conso" })} className={`onglet-menu${parProd ? "" : " actif"}`}>Date conso.</Link>
                <Link href={params({ par: "prod" })} className={`onglet-menu${parProd ? " actif" : ""}`}>Date prod.</Link>
              </span>
            ))}
            <div className="fp-defile">{jours.length ? tableau("production") : vide}</div>
            {unSeulRepas && jours.length > 0 && (
              <form action={enregistrerPlan} className="ligne fp-enregistrer">
                <input type="hidden" name="date" value={du} /><input type="hidden" name="repas" value={repas[0]} /><input type="hidden" name="base" value={base} />
                <label className="champ" style={{ flex: 1 }}>Production<input name="commentaire" placeholder="Saisir un nom pour votre production" /></label>
                <button>Enregistrer la production</button>
              </form>
            )}
          </div>
          <details className="carte fp-panneau">
            <summary><strong>Détail par client</strong> <span className="muted">(contenants de chaque client)</span></summary>
            {entetePanneau("clients")}
            {jours.length ? tableau("clients") : vide}
          </details>
        </div>
      </div>
    </>
  );
}
