"use client";

import { useEffect, useState } from "react";
import { coutsRecettes, type CoutsRecettes } from "@/lib/actions-devis";
import { COMPOSANTES } from "@/lib/constantes";
import { lireNombre } from "@/lib/devis";
import { coutMenu, type PlatPrestation, type RubriqueMenu } from "@/lib/prestations";

export type FicheDevis = { id: number; nom: string; composante: string };
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
const simple = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae");

/** Fiches recettes contenant tous les mots tapés, celles de la rubrique d'abord. */
function chercher(fiches: FicheDevis[], q: string, composante: string, prises: Set<number>) {
  const mots = simple(q).split(/\s+/).filter(Boolean);
  const trouvees = fiches.filter((f) => !prises.has(f.id) && (mots.length || f.composante === composante) && mots.every((m) => simple(f.nom).includes(m)));
  return { total: trouvees.length, liste: [...trouvees.filter((f) => f.composante === composante), ...trouvees.filter((f) => f.composante !== composante)].slice(0, 8) };
}

function AjoutPlat({ fiches, rubrique, ajouter }: { fiches: FicheDevis[]; rubrique: RubriqueMenu; ajouter: (p: PlatPrestation) => void }) {
  const [q, setQ] = useState(""), [ouvert, setOuvert] = useState(false);
  const { liste, total } = ouvert ? chercher(fiches, q, rubrique.composante, new Set(rubrique.plats.flatMap((p) => p.recetteId ?? []))) : { liste: [], total: 0 };
  const choisir = (p: PlatPrestation) => { ajouter(p); setQ(""); };
  const libre = q.trim();
  return (
    <div className="ajout-plat" onFocus={() => setOuvert(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOuvert(false); }}>
      <input type="search" value={q} placeholder="Chercher une fiche recette" aria-label={`Ajouter un plat dans ${rubrique.titre}`} onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && libre) choisir(liste[0] ? { recetteId: liste[0].id, nom: liste[0].nom } : { recetteId: null, nom: libre }); else if (e.key === "Escape") setOuvert(false); }} />
      {ouvert && <div className="choix-plats">
        {liste.map((f) => <button key={f.id} type="button" onClick={() => choisir({ recetteId: f.id, nom: f.nom })}>{f.nom}<small>{f.composante}</small></button>)}
        {total > liste.length && <small className="muted">{total} fiches : tapez un ou deux mots pour préciser.</small>}
        {!total && !libre && <small className="muted">Aucune fiche « {rubrique.composante} ». Tapez un nom pour chercher dans toutes les fiches.</small>}
        {libre && <button type="button" onClick={() => choisir({ recetteId: null, nom: libre })}>Ajouter « {libre} »<small>sans fiche recette</small></button>}
      </div>}
    </div>
  );
}

/** Menu d'une prestation : plats par rubrique, choisis dans les fiches recettes, et coût matière par personne. */
export default function ComposeurMenu({ siteId, menu, changer, fiches, prixHT, quantite }: {
  siteId: number; menu: RubriqueMenu[]; changer: (m: RubriqueMenu[]) => void; fiches: FicheDevis[]; prixHT: number | null; quantite: number;
}) {
  const [couts, setCouts] = useState<CoutsRecettes>({ convives: [], couts: {} });
  const [convive, setConvive] = useState(0);
  const [nouvelle, setNouvelle] = useState({ titre: "", composante: "Entrée" });
  const ids = [...new Set(menu.flatMap((x) => x.plats.flatMap((p) => p.recetteId ?? [])))].sort((a, b) => a - b).join(",");
  useEffect(() => {
    if (!ids) return;
    let actuel = true;
    coutsRecettes(siteId, ids.split(",").map(Number)).then((c) => { if (actuel) setCouts(c); }).catch(() => {});
    return () => { actuel = false; };
  }, [siteId, ids]);
  const base = couts.convives.find((c) => c.id === convive) ?? couts.convives.find((c) => /adulte/i.test(c.nom)) ?? couts.convives[0];
  const portion = (id: number) => (base ? couts.couts[id]?.[base.id] : null);
  const { cout, sansCout } = coutMenu(menu, portion);
  const nbPlats = menu.reduce((n, x) => n + x.plats.length, 0);
  const maj = (i: number, x: Partial<RubriqueMenu>) => changer(menu.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const ajouterRubrique = () => { if (nouvelle.titre.trim()) { changer([...menu, { titre: nouvelle.titre.trim(), composante: nouvelle.composante, portions: 1, plats: [] }]); setNouvelle({ ...nouvelle, titre: "" }); } };
  return (
    // Entrée ajoute un plat ou une rubrique, sans enregistrer le devis
    <div className="composeur" onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault(); }}>
      <div className="rubriques-menu">
        {menu.map((x, i) => (
          <fieldset key={`${i}-${x.titre}`}>
            <legend>{x.titre}</legend>
            {x.plats.length > 0 && <ul>{x.plats.map((p, j) => (
              <li key={`${p.recetteId}-${p.nom}`}><span>{p.nom}{!p.recetteId && <small> (sans fiche)</small>}</span>
                <button type="button" className="lien-bouton danger" aria-label={`Retirer ${p.nom}`} onClick={() => maj(i, { plats: x.plats.filter((_, k) => k !== j) })}>×</button></li>
            ))}</ul>}
            <AjoutPlat fiches={fiches} rubrique={x} ajouter={(p) => { if (!x.plats.some((y) => y.nom === p.nom)) maj(i, { plats: [...x.plats, p] }); }} />
            <div className="pied-rubrique">
              <label title="Les plats de la rubrique se partagent ces portions">Portions par personne <input className="petit" inputMode="decimal" defaultValue={String(x.portions).replace(".", ",")} onChange={(e) => { const n = lireNombre(e.target.value); if (n && n > 0 && n <= 20) maj(i, { portions: n }); }} /></label>
              <button type="button" className="lien-bouton danger" onClick={() => changer(menu.filter((_, k) => k !== i))}>Retirer la rubrique</button>
            </div>
          </fieldset>
        ))}
      </div>
      <div className="ligne nouvelle-rubrique">
        <label className="champ">Autre rubrique<input value={nouvelle.titre} placeholder="ex. Animations" onChange={(e) => setNouvelle({ ...nouvelle, titre: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") ajouterRubrique(); }} /></label>
        <label className="champ">Fiches proposées<select value={nouvelle.composante} onChange={(e) => setNouvelle({ ...nouvelle, composante: e.target.value })}>{COMPOSANTES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <button type="button" className="second" onClick={ajouterRubrique}>Ajouter la rubrique</button>
      </div>
      {nbPlats > 0 && (
        <div className="cout-menu">
          <span>Coût matière : <strong>{euros(cout)}</strong> par personne{quantite > 1 && <>, {euros(cout * quantite)} en tout</>}{prixHT && cout > 0 ? <>, soit <strong>{((cout / prixHT) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 0 })} %</strong> du prix HT</> : null}</span>
          {couts.convives.length > 1 && <label>Portions <select value={base?.id ?? 0} onChange={(e) => setConvive(Number(e.target.value))}>{couts.convives.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>}
          <small>{sansCout > 0 ? `${sansCout} plat${sansCout > 1 ? "s" : ""} non compté${sansCout > 1 ? "s" : ""} : sans fiche, ou fiche sans grammage ou sans prix. ` : ""}Ce coût n&apos;est jamais imprimé sur le devis.</small>
        </div>
      )}
    </div>
  );
}
