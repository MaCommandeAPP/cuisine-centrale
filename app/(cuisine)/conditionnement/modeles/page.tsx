import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { COMPOSANTES } from "@/lib/constantes";
import { initialiserContenants } from "@/lib/conditionnements";
import { enregistrerModele, supprimerModele } from "@/lib/actions-conditionnements";
import OngletsCondi from "@/components/OngletsCondi";

export const dynamic = "force-dynamic";

const nb = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));

// Mes modèles : comment conditionner chaque famille de plats (dossier), avec quels contenants
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; dossier?: string; q?: string }> }) {
  await exigerDroit("production");
  await initialiserContenants();
  const sp = await searchParams;
  const [modeles, contenants] = await Promise.all([
    db.modeleCondi.findMany({ orderBy: [{ dossier: "asc" }, { nom: "asc" }], include: { contenants: { orderBy: { ordre: "asc" } }, _count: { select: { recettes: true } } } }),
    db.contenant.findMany({ where: { actif: true }, orderBy: [{ groupe: "asc" }, { ordre: "asc" }, { libelle: "asc" }] }),
  ]);
  const dossier = sp.dossier && COMPOSANTES.includes(sp.dossier) ? sp.dossier : "";
  const q = (sp.q ?? "").toLowerCase();
  const visibles = modeles.filter((m) => (!dossier || m.dossier === dossier) && (!q || m.nom.toLowerCase().includes(q)));
  const formulaire = (m?: (typeof modeles)[number]) => (
    <form action={enregistrerModele} className="carte formulaire" key={m?.id ?? "nouveau"}>
      {m && <input type="hidden" name="id" value={m.id} />}
      <div className="ligne">
        <label className="champ" style={{ flex: 2 }}>Nom du modèle<input name="nom" defaultValue={m?.nom ?? ""} required placeholder="ex. Légumes OU féculent accompagnement unique 120" /></label>
        <label className="champ">Dossier<select name="dossier" defaultValue={m?.dossier ?? (dossier || "Plat")}>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="champ">Portion min. (g)<input name="poidsMin" defaultValue={nb(m?.poidsMin)} inputMode="decimal" /></label>
        <label className="champ">Portion max. (g)<input name="poidsMax" defaultValue={nb(m?.poidsMax)} inputMode="decimal" /></label>
      </div>
      <fieldset className="coches">
        <legend>Conditionnements permis (le calcul remplit d&apos;abord les plus grands)</legend>
        {contenants.map((c) => (
          <label key={c.id} className="coche"><input type="checkbox" name="contenants" value={c.id} defaultChecked={m?.contenants.some((x) => x.contenantId === c.id) ?? false} /> {c.libelle}{c.poidsMax ? <span className="muted"> · {c.poidsMax.toLocaleString("fr-FR")} g max.</span> : c.collectif ? "" : <span className="muted"> · individuel</span>}</label>
        ))}
      </fieldset>
      <label className="coche"><input type="checkbox" name="melange" defaultChecked={m?.melange ?? false} /> Mélange : les plats de ce modèle servis au même repas partagent les mêmes bacs (ex. légumes + féculents)</label>
      {m && <label className="coche"><input type="checkbox" name="actif" defaultChecked={m.actif} /> Modèle actif</label>}
      <div className="ligne">
        <button>{m ? "Enregistrer" : "Créer le modèle"}</button>
        {m && <span className="muted">{m._count.recettes} fiche(s) attribuée(s) · <Link href={`/conditionnement/attribution?modele=${m.id}`}>voir</Link></span>}
      </div>
    </form>
  );
  return (
    <>
      <h2>Conditionnement</h2>
      <OngletsCondi actif="/conditionnement/modeles" />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form className="ligne no-print">
        <label className="champ">Dossier<select name="dossier" defaultValue={dossier}><option value="">Tous les dossiers</option>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="champ">Recherche<input name="q" defaultValue={sp.q ?? ""} /></label>
        <button className="second">Afficher</button>
      </form>
      {visibles.map((m) => (
        <details key={m.id} className="carte" style={{ padding: 0 }}>
          <summary style={{ padding: "12px 16px", cursor: "pointer" }}>
            <strong>{m.nom}</strong> <span className="badge">{m.dossier}</span>{m.melange && <span className="badge bleu">mélange</span>}{!m.actif && <span className="badge gris">inactif</span>}
            <span className="muted"> · {m.contenants.length} conditionnement(s) · {m._count.recettes} fiche(s){m.poidsMin || m.poidsMax ? ` · portion ${nb(m.poidsMin) || "0"} à ${nb(m.poidsMax) || "…"} g` : ""}</span>
          </summary>
          <div style={{ padding: "0 16px 12px" }}>
            {formulaire(m)}
            {m._count.recettes === 0 && <form action={supprimerModele}><input type="hidden" name="id" value={m.id} /><button className="danger petit-bouton">Supprimer ce modèle</button></form>}
          </div>
        </details>
      ))}
      {visibles.length === 0 && <p className="muted">Aucun modèle dans ce dossier.</p>}
      <h3>Nouveau modèle</h3>
      {formulaire()}
    </>
  );
}
