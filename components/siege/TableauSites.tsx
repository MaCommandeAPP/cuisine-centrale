"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Menu from "./Menu";

export type LigneSite = {
  id: number; code: string; nom: string; type: string; responsable: string | null; directeur: string | null;
  valeurs: Record<string, number | null>; alertes: string[]; depasse: string[]; liens: { titre: string; href: string }[];
};
const COLONNES = [
  { cle: "repas", libelle: "Repas", unite: "" }, { cle: "ca", libelle: "CA HT", unite: "€" }, { cle: "resultat", libelle: "Résultat", unite: "€" }, { cle: "coutRepas", libelle: "Coût / repas", unite: "€2" },
  { cle: "denreesRepas", libelle: "Denrées / repas", unite: "€2" }, { cle: "personnelRepas", libelle: "Personnel / repas", unite: "€2" }, { cle: "fraisRepas", libelle: "Frais / repas", unite: "€2" },
  { cle: "partPersonnel", libelle: "Personnel / CA", unite: "%" }, { cle: "egalim", libelle: "EGalim", unite: "%" }, { cle: "etp", libelle: "ETP", unite: "1" },
];
const DEFAUT = ["repas", "ca", "resultat", "coutRepas", "denreesRepas", "egalim"], MEMOIRE = "siege:colonnes";
const ecrire = (v: number | null, unite: string) => (v === null ? "—" : unite === "%" ? `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %` : unite === "1" ? v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })
  : unite ? v.toLocaleString("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: unite === "€2" ? 2 : 0, maximumFractionDigits: unite === "€2" ? 2 : 0 }) : v.toLocaleString("fr-FR"));
const norm = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Les sites et leurs chiffres : recherche, tri par colonne, colonnes au choix, et ouverture de chaque module. */
export default function TableauSites({ lignes, exporter }: { lignes: LigneSite[]; exporter: string }) {
  const [pret, setPret] = useState(false), [texte, setTexte] = useState(""), [alertes, setAlertes] = useState(false), [tri, setTri] = useState<{ cle: string; sens: 1 | -1 }>({ cle: "nom", sens: 1 }), [choix, setChoix] = useState(DEFAUT);
  // Affiché une fois la page prête : components/TableauxMobiles.tsx modifie les tableaux, et React comparerait le sien à une version déjà changée
  useEffect(() => { setPret(true); try { const l = JSON.parse(localStorage.getItem(MEMOIRE) ?? "null"); if (Array.isArray(l)) setChoix(l); } catch { /* stockage refusé : colonnes par défaut */ } }, []);
  const basculer = (cle: string) => { const l = choix.includes(cle) ? choix.filter((x) => x !== cle) : [...choix, cle]; setChoix(l); try { localStorage.setItem(MEMOIRE, JSON.stringify(l)); } catch { /* idem */ } };
  const colonnes = COLONNES.filter((c) => choix.includes(c.cle));
  const visibles = useMemo(() => {
    const mots = norm(texte).split(/\s+/).filter(Boolean);
    return lignes.filter((l) => (!alertes || l.alertes.length > 0) && mots.every((m) => norm(`${l.code} ${l.nom} ${l.type} ${l.responsable ?? ""} ${l.directeur ?? ""}`).includes(m))).sort((a, b) => {
      if (tri.cle === "nom") return a.nom.localeCompare(b.nom, "fr") * tri.sens;
      const [x, y] = tri.cle === "alertes" ? [a.alertes.length, b.alertes.length] : [a.valeurs[tri.cle], b.valeurs[tri.cle]];
      // Un site sans chiffre reste en bas, quel que soit le sens
      return x === null || y === null ? Number(x === null) - Number(y === null) : (x - y) * tri.sens;
    });
  }, [lignes, texte, alertes, tri]);
  const entete = (cle: string, libelle: string, nombre = true) => (
    <th key={cle} className={nombre ? "n" : undefined} aria-sort={tri.cle === cle ? (tri.sens === 1 ? "ascending" : "descending") : "none"}>
      <button type="button" className="tri" onClick={() => setTri({ cle, sens: tri.cle === cle ? (tri.sens === 1 ? -1 : 1) : nombre ? -1 : 1 })}>{libelle}<span aria-hidden="true">{tri.cle === cle ? (tri.sens === 1 ? "↑" : "↓") : ""}</span></button>
    </th>
  );
  if (!pret) return <p className="muted" role="status">Calcul en cours…</p>;
  return (
    <>
      <div className="outils-sites no-print">
        <input type="search" value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Site, code, responsable…" aria-label="Rechercher un site" />
        <label className="coche"><input type="checkbox" checked={alertes} onChange={(e) => setAlertes(e.target.checked)} /> Avec alerte seulement</label>
        <Menu titre="Colonnes">{COLONNES.map((c) => <label key={c.cle}><input type="checkbox" checked={choix.includes(c.cle)} onChange={() => basculer(c.cle)} /> {c.libelle}</label>)}</Menu>
        <a className="bouton second" href={exporter}>Exporter (Excel)</a>
      </div>
      <div className="tableau tableau-sites"><table className="table-gestion table-consolidee">
        <thead><tr>{entete("nom", "Site", false)}{colonnes.map((c) => entete(c.cle, c.libelle))}{entete("alertes", "Alertes")}<th></th></tr></thead>
        <tbody>
          {visibles.map((l) => (
            <tr key={l.id}>
              <td><Link href={l.liens[0].href}><strong>{l.nom}</strong></Link><div className="muted">{[l.code, l.type, l.responsable].filter(Boolean).join(" · ")}</div></td>
              {colonnes.map((c) => { const v = l.valeurs[c.cle]; return <td key={c.cle} className={`n${c.cle === "resultat" && v !== null && v < 0 ? " negatif" : l.depasse.includes(c.cle) ? " depasse" : ""}`}>{ecrire(v, c.unite)}</td>; })}
              <td className="n">{l.alertes.length ? <details className="alertes-site"><summary><span className="badge orange">{l.alertes.length}</span></summary><ul>{l.alertes.map((x) => <li key={x}>{x}</li>)}</ul></details> : <span className="badge vert">OK</span>}</td>
              <td className="n"><Menu titre="Ouvrir" etiquette={`Ouvrir ${l.nom}`}>{l.liens.map((x) => <Link key={x.titre} href={x.href}>{x.titre}</Link>)}</Menu></td>
            </tr>
          ))}
          {!visibles.length && <tr><td colSpan={colonnes.length + 3} className="muted">Aucun site ne correspond.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
