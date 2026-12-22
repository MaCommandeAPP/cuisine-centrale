import Link from "next/link";
import type { Prisma, Repas } from "@prisma/client";
import { exigerDroit } from "@/lib/auth";
import { codesClients, filtreCommandesClients, filtrePlans, cuisineCourante } from "@/lib/contexte";
import { parametresCuisine } from "@/lib/parametres";
import { genererConditionnements } from "@/lib/conditionnements";
import { aujourdhuiISO, versDate, ajouterJours, versISO } from "@/lib/dates";
import ChoixBase from "@/components/ChoixBase";
import { commandesPrevues } from "@/lib/previsionnel";
import { baseDe } from "@/lib/previsionnel-calcul";
import FeuilleProduction, { ateliersDe, ImpressionFeuille, periodeFeuille, vueImprimee } from "@/components/FeuilleProduction";
import { db } from "@/lib/db";
import { genererProduction } from "@/lib/actions";
import OngletsCondi from "@/components/OngletsCondi";

export const dynamic = "force-dynamic";


// Générer la production : chaque génération est enregistrée dans les plans de production.
// Feuille : un seul écran en trois panneaux comme dans les logiciels de cuisine centrale.
// À gauche les critères et le récap. des commandes ; à droite le récap. des conditionnements et la production totale en poids net.
// La production se fait au conditionnement (bacs calculés d'après les modèles) ou au poids (la cuisine choisit ses bacs) : choix sur l'écran.
export default async function Page({ searchParams }: { searchParams: Promise<{ du?: string; au?: string; repas?: string; vue?: string; atelier?: string; mode?: string; clients?: string | string[]; par?: string; imprimer?: string; base?: string; plan?: string; deja?: string; erreur?: string }> }) {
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
  const ateliers = ateliersDe(jours);
  const atelier = sp.atelier && ateliers.includes(sp.atelier) ? sp.atelier : "";
  const params = (q: Record<string, string>) => `/conditionnement?${new URLSearchParams({ du, au, repas: sp.repas ?? "", atelier, mode: auPoids ? "poids" : "condi", clients: choisis.join(","), par: parProd ? "prod" : "conso", base, ...q })}`;
  const imprimer = vueImprimee(sp.imprimer);

  const feuille = { jours, auPoids, previ: base === "previ", atelier, parProd, lien: params };
  if (imprimer) return <ImpressionFeuille {...feuille} vue={imprimer} periode={periodeFeuille(du, au)} />;
  const plan = Number(sp.plan) ? await db.planProduction.findFirst({ where: { id: Number(sp.plan), ...filtrePlans(await codesClients(u)) }, select: { id: true, version: true } }) : null;

  return (
    <>
      <div className="no-print">
        <h2>Générer la production</h2>
        <OngletsCondi actif="/conditionnement" />
        {plan && <div className="ok">{sp.deja ? "Rien n'a changé depuis la dernière génération" : "Production générée et enregistrée"} (version {plan.version}). <Link href={`/production/historique/${plan.id}`}>Ouvrir dans les plans de production enregistrés</Link></div>}
        {sp.erreur && <div className="erreur">{sp.erreur}</div>}
        {alertes.map((a) => <div key={a} className="alerte">{a}</div>)}
      </div>
      <FeuilleProduction {...feuille} criteres={(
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
            <label className="champ">Nom de la production (facultatif)<input name="commentaire" placeholder="ex. validé par le chef" /></label>
            <div className="ligne" style={{ margin: 0 }}>
              <button formAction={genererProduction}>Générer la production</button>
              <button className="second">Aperçu sans enregistrer</button>
            </div>
          </form>
      )} />
    </>
  );
}
