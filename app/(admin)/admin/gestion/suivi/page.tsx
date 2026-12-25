import Link from "next/link";
import { exigerSiege } from "@/lib/auth";
import { db } from "@/lib/db";
import BoutonCopier from "@/components/BoutonCopier";
import FiltreTableau from "@/components/FiltreTableau";
import EtapesMois from "@/components/siege/EtapesMois";
import SelecteurMois from "@/components/gestion/SelecteurMois";
import { versISO } from "@/lib/dates";
import { libelleMois, moisCourant, moisSuivant, moisValide } from "@/lib/gestion";
import { COLONNES_SUIVI, suiviSaisies } from "@/lib/siege";
import { avancement, messageRelance } from "@/lib/siege-calcul";

export const dynamic = "force-dynamic";
const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

/** Avancement des saisies du mois, tous les sites sur une page, avec la relance prête à copier. */
export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string }> }) {
  const { u, sites: permis } = await exigerSiege("siege_cloture");
  const sp = await searchParams, mois = sp.mois ? moisValide(sp.mois) : moisSuivant(moisCourant(), -1);
  const [sites, limite] = await Promise.all([
    db.siteGestion.findMany({ where: { actif: true, ...(permis ? { id: { in: permis } } : {}) }, orderBy: { code: "asc" } }), db.dateCloture.findUnique({ where: { mois } }),
  ]);
  const jour = limite ? versISO(limite.date).split("-").reverse().join("/") : null;
  const lignes = (await suiviSaisies(sites, mois, u.vendus)).map((l) => {
    const manques = l.cases.flatMap((c, i) => (c.etat === "manque" || c.etat === "partiel" ? [`${COLONNES_SUIVI[i]} : ${c.texte.toLowerCase()}`] : []));
    return { ...l, fait: avancement(l.cases), manques, relance: messageRelance(l.site, libelleMois(mois).toLowerCase(), manques, jour) };
  });
  const complets = lignes.filter((l) => !l.manques.length).length;
  return (
    <>
      <EtapesMois u={u} ici="suivi" mois={mois} />
      <h2>Suivi des saisies</h2>
      <p className="sous">Où en est chaque site en {libelleMois(mois).toLowerCase()}. Cliquez sur une case pour ouvrir la page du site.</p>
      <div className="ligne ligne-suivi"><SelecteurMois mois={mois} base="/admin/gestion/suivi" /><span>À jour : <strong>{complets} sur {lignes.length}</strong></span><span>Date limite : {jour ? <strong>{jour}</strong> : <Link href={`/admin/gestion/cloture?mois=${mois}`}>à fixer</Link>}</span></div>
      <FiltreTableau cible="suivi-sites" placeholder="Rechercher un site, un code…" filtres={[{ valeur: "incomplet", libelle: "À relancer" }, { valeur: "complet", libelle: "À jour" }]} />
      <div className="tableau" id="suivi-sites"><table className="table-gestion table-suivi" data-tableau="defile">
        <thead><tr><th>Site</th><th className="n">Fait</th>{COLONNES_SUIVI.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {lignes.map(({ site, cases, fait, manques, relance }) => (
            <tr key={site.id} data-texte={norm(`${site.code} ${site.nom} ${site.type} ${site.responsable ?? ""}`)} data-filtre={manques.length ? "incomplet" : "complet"}>
              <td><Link href={`/gestion/${site.id}?mois=${mois}`}><strong>{site.nom}</strong></Link><div className="muted">{site.code}{site.responsable ? ` · ${site.responsable}` : ""}</div>{relance && <BoutonCopier texte={relance} libelle="Copier la relance" />}</td>
              <td className="n">{fait === null ? "—" : `${fait} %`}</td>
              {cases.map((c, i) => <td key={COLONNES_SUIVI[i]}>{c.etat === "sans" ? <span className="muted">—</span> : <Link className={`etat-saisie ${c.etat}`} href={`/gestion/${site.id}/${c.page}?mois=${mois}`}>{c.texte}</Link>}</td>)}
            </tr>
          ))}
          {!lignes.length && <tr><td colSpan={COLONNES_SUIVI.length + 2} className="muted">Aucun site actif.</td></tr>}
        </tbody>
      </table></div>
      <p className="muted">« Paie estimée » : le journal de paie n&apos;est pas saisi, l&apos;application calcule la paie d&apos;après les salariés. Un tiret : rien n&apos;est attendu (module fermé, ou site créé après).</p>
    </>
  );
}
