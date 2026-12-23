import Link from "next/link";
import type { UtilisateurConnecte } from "@/lib/auth";
import { db } from "@/lib/db";
import { euros, libelleMois, moisCourant, moisSuivant, moisValide } from "@/lib/gestion";
import { compteDuMois } from "@/lib/compte";
import { COULEUR_CLOTURE, etatDuMois, LIBELLE_CLOTURE } from "@/lib/cloture";
import { estVendu } from "@/lib/modules-vendus";
import { aujourdhuiISO, versISO } from "@/lib/dates";
import { fixerDateCloture, traiterCloture } from "@/lib/actions-cloture";
import SelecteurMois from "./SelecteurMois";

const quand = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
const jour = (d: Date) => versISO(d).split("-").reverse().join("/");

/** Clôture d'un mois : tous les sites (administrateur) ou ceux du secteur (directeur). */
export default async function ListeClotures({ u, permis = null, base, sp }: { u: UtilisateurConnecte; permis?: number[] | null; base: string; sp: { mois?: string; ok?: string; erreur?: string } }) {
  const directeur = u.role === "DIRECTEUR";
  // Par défaut, le dernier mois fini : c'est lui qu'on clôture
  const mois = sp.mois ? moisValide(sp.mois) : moisSuivant(moisCourant(), -1), fini = mois < moisCourant();
  const [tous, limite] = await Promise.all([
    db.siteGestion.findMany({ where: { actif: true, OR: [{ modules: { has: "frais" } }, { modules: { has: "pilotage" } }], ...(directeur ? { directeurId: u.id } : permis ? { id: { in: permis } } : {}) }, include: { clotures: { where: { mois } }, directeur: { select: { nom: true } } }, orderBy: { code: "asc" } }),
    db.dateCloture.findUnique({ where: { mois } }),
  ]);
  const lignes = await Promise.all(tous.map(async (s) => {
    const compte = await compteDuMois(s, mois), etat = await etatDuMois(s, mois, s.modules.includes("achats") && estVendu(u.vendus, "achats")), k = compte.aControler;
    return { s, c: s.clotures[0] ?? null, compte, etat: { ...etat, siege: [...etat.siege, ...(k ? [`${k} ligne${k > 1 ? "s" : ""} du compte à contrôler`] : [])] } };
  }));
  const retard = limite && versISO(limite.date) < aujourdhuiISO();
  const nombre = (st: string) => lignes.filter((l) => l.c?.statut === st).length;
  return (
    <>
      <h2>Clôture des mois</h2>
      <p className="sous">{directeur ? "Quand un site a terminé son mois, validez-le ou renvoyez-le. Le siège clôture ensuite." : "Quand un site a terminé et que son compte est contrôlé, clôturez son mois : ses chiffres ne bougent plus et serviront de N-1 l'année suivante."}</p>
      <SelecteurMois mois={mois} base={base} />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <div className="carte ligne">
        {directeur ? <span>{limite ? <>Date limite des saisies : <strong>{jour(limite.date)}</strong>{limite.compte && <> · Clôture globale du compte : <strong>{jour(limite.compte)}</strong></>}</> : "Aucune date limite fixée pour ce mois."}</span> : (
          <form action={fixerDateCloture} className="ligne" style={{ margin: 0 }} key={`${mois}-${limite?.date}-${limite?.compte}`}>
            <input type="hidden" name="mois" value={mois} />
            <label className="champ">Date limite des saisies de {libelleMois(mois).toLowerCase()}<input type="date" name="date" min={`${moisSuivant(mois)}-01`} defaultValue={limite ? versISO(limite.date) : ""} /></label>
            <label className="champ">Clôture globale du compte<input type="date" name="compte" min={`${moisSuivant(mois)}-01`} defaultValue={limite?.compte ? versISO(limite.compte) : ""} /></label>
            <button className="second">Enregistrer</button>
          </form>
        )}
        <span style={{ flex: 1 }} />
        <span>À traiter : <strong>{nombre("SOUMIS") + (directeur ? 0 : nombre("VALIDE"))}</strong></span><span>Clôturés : <strong>{nombre("CLOTURE")} sur {lignes.length}</strong></span>
      </div>
      <div className="tableau"><table className="table-gestion">
        <thead><tr><th>Site</th><th>État</th><th>Reste à faire</th><th className="n">Résultat estimé</th><th></th></tr></thead>
        <tbody>
          {lignes.map(({ s, c, compte, etat }) => {
            const enCours = c?.statut === "SOUMIS" || c?.statut === "VALIDE", agir = directeur ? c?.statut === "SOUMIS" : enCours;
            const reste = c?.statut === "CLOTURE" ? [] : enCours ? (directeur ? [] : etat.siege) : etat.site.map((x) => x.texte);
            return (
              <tr key={s.id}>
                <td><Link href={`/gestion/ouvrir?code=${encodeURIComponent(s.code)}&suite=${encodeURIComponent(`/gestion/${s.id}/compte?mois=${mois}`)}`}><strong>{s.nom}</strong></Link><div className="muted">{s.code}</div></td>
                <td>{c ? <span className={`badge ${COULEUR_CLOTURE[c.statut]}`}>{LIBELLE_CLOTURE[c.statut]}</span> : <span className={`badge ${retard ? "rouge" : "gris"}`}>{!fini ? "Mois en cours" : retard ? "En retard" : "Saisies en cours"}</span>}
                  {c && c.statut !== "A_CORRIGER" && <div className="muted">{c.clotureLe ? `le ${quand.format(c.clotureLe)} par ${c.cloturePar}` : c.valideLe ? `le ${quand.format(c.valideLe)} par ${c.validePar}` : `le ${quand.format(c.soumisLe)}${c.soumisPar ? ` par ${c.soumisPar}` : ""}`}</div>}
                  {c?.commentaire && <div className="muted">{c.commentaire}</div>}</td>
                <td>{reste.map((x) => <div key={x}>{x}</div>)}{!directeur && enCours && compte.aControler > 0 && <Link href={`/admin/gestion/controle?mois=${mois}&site=${s.id}`}>Contrôler le compte</Link>}{!directeur && c?.statut === "SOUMIS" && s.directeur && <div className="muted">Pas encore validé par {s.directeur.nom}</div>}{!reste.length && !(c?.statut === "SOUMIS" && s.directeur && !directeur) && <span className="muted">{c?.statut === "A_CORRIGER" || !c ? "Le site peut terminer" : "Rien"}</span>}</td>
                <td className="n">{euros(compte.resultat.fdm)}{compte.resultat.n1 !== null && <div className="muted">N-1 : {euros(compte.resultat.n1)}</div>}</td>
                <td>{(agir || (!directeur && c?.statut === "CLOTURE")) && (
                  <form action={traiterCloture} className="cm-reponse">
                    {/* Pas de champ « id » : il masquerait form.id et React perdrait la valeur du bouton cliqué */}
                    <input type="hidden" name="clotureId" value={c!.id} />
                    {agir && <button name="decision" value={directeur ? "VALIDER" : "CLOTURER"} disabled={!directeur && etat.siege.length > 0}>{directeur ? "Valider" : "Clôturer"}</button>}
                    <details><summary>{agir ? "Renvoyer" : "Rouvrir"}</summary><input name="commentaire" placeholder="Ce que le site doit corriger" aria-label={`Commentaire pour ${s.nom}`} /><button name="decision" value={agir ? "RENVOYER" : "ROUVRIR"} className="second">{agir ? "Renvoyer au site" : "Rouvrir le mois"}</button></details>
                  </form>
                )}</td>
              </tr>
            );
          })}
          {!lignes.length && <tr><td colSpan={5} className="muted">Aucun site avec un compte du mois.</td></tr>}
        </tbody>
      </table></div>
      {!directeur && <p className="muted">Le contrôle des factures se fait dans <Link href={`/admin/gestion/envois?mois=${mois}`}>Factures des sites</Link>, celui des autres lignes dans <Link href={`/admin/gestion/controle?mois=${mois}`}>Contrôle des comptes</Link>.</p>}
    </>
  );
}
