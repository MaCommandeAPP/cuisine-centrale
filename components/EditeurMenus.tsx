import Link from "next/link";
import { db } from "@/lib/db";
import type { UtilisateurConnecte } from "@/lib/auth";
import { ajouterPlatMenu, retirerPlatMenu, publierMenu, dupliquerSemaine, enregistrerCarte, supprimerCarte, creerMenusParConvive, reprendreReference } from "@/lib/actions";
import { cartesAccessibles, droitsMenus, peutComposer } from "@/lib/menus";
import { aujourdhuiISO, versDate, versISO, lundiDe, ajouterJours, formatDate } from "@/lib/dates";
import { COMPOSANTES, OPTIONS_MENU, convientOption } from "@/lib/constantes";
import { COMPOSANTES_PARTAGEES } from "@/lib/grammage-partage";

/** Éditeur des menus : onglet par menu (Menu principal, Menu EHPAD…), semaine par semaine. */
export default async function EditeurMenus({ u, base, carte: carteDemandee, semaine, erreur, ok, site }: {
  u: UtilisateurConnecte; base: string; carte?: string; semaine?: string; erreur?: string; ok?: string;
  site?: { id: number; code: string; nom: string; modules: string[] } | null; // espace d'un code de gestion
}) {
  const [cartes, droits] = await Promise.all([cartesAccessibles(u, site), droitsMenus(u, site)]);
  const carte = cartes.find((c) => c.id === Number(carteDemandee)) ?? cartes.find((c) => c.actif && !c.reference) ?? cartes[0];
  const propres = cartes.filter((c) => !c.reference);
  const references = cartes.filter((c) => c.reference && c.actif);
  // Création d'un menu : menus de la cuisine (gerer), menus de référence, ou menus du site dans l'espace d'un code
  const creerSite = !!site && droits.siteModifie;
  const creer = creerSite || droits.gerer || droits.reference;
  // Réglages d'un menu : ceux de la cuisine (gerer), de référence (reference) ou du site (siteModifie)
  const regler = (c: { reference: boolean; siteId: number | null }) => c.reference ? droits.reference : site ? creerSite && c.siteId === site.id : droits.gerer;
  const lundi = lundiDe(versDate(semaine ?? aujourdhuiISO()));
  const jours = Array.from({ length: 7 }, (_, i) => ajouterJours(lundi, i));
  const [menus, recettes, sites, convives] = await Promise.all([
    carte ? db.menu.findMany({
      where: { carteId: carte.id, date: { gte: lundi, lt: ajouterJours(lundi, 7) } },
      include: { plats: { include: { recette: { include: { ingredients: { select: { grammages: { where: { typeConviveId: carte.typeConviveId ?? -1 }, select: { quantite: true } } } } } } } } },
    }) : [],
    db.recette.findMany({ where: { actif: true }, orderBy: [{ composante: "asc" }, { nom: "asc" }] }),
    droits.gerer ? db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } }) : [],
    db.typeConvive.findMany({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { nom: "asc" }], select: { id: true, nom: true } }),
  ]);
  const composer = carte ? peutComposer(droits, carte) : false;
  // Menu de référence proposé à la reprise : celui du même type de convive, sinon le premier
  const refProposee = carte && !carte.reference ? references.find((r) => r.typeConviveId && r.typeConviveId === carte.typeConviveId) ?? references[0] : undefined;
  const sansMenu = convives.filter((t) => !cartes.some((c) => c.typeConviveId === t.id));
  // Menu d'un type de convive : poids brut de la portion, d'après les grammages de la fiche
  // Plusieurs garnitures le même repas (ex. légumes + féculent) : chacune une part du grammage en production
  const portion = (r: { ingredients: { grammages: { quantite: number }[] }[] }, part = 1) => {
    const g = r.ingredients.reduce((t, i) => t + (i.grammages[0]?.quantite ?? 0), 0);
    if (part < 1) return <small className="muted" title="Plusieurs garnitures : le grammage est partagé en production"> · {carte?.typeConviveId && g > 0 ? `${Math.round(g * part)} g (` : "("}1/{Math.round(1 / part)} portion)</small>;
    return carte?.typeConviveId && g > 0 ? <small className="muted"> · {Math.round(g)} g</small> : null;
  };
  const ordre = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };
  const lien = (q: Record<string, string | number>) => `${base}?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`;
  const retour = carte ? lien({ carte: carte.id, semaine: versISO(lundi) }) : base;

  return (
    <>
      <h2>Menus</h2>
      <p className="sous">Un menu par type de convive (maternelle, élémentaire, adulte…) ou par clientèle (scolaire, EHPAD…). Chaque établissement commande sur le menu qui lui est attribué. Les menus de référence sont composés par l&apos;administrateur, le directeur de secteur ou la diététicienne : chaque gestion les reprend dans ses propres menus.</p>
      {erreur && <div className="erreur">{erreur}</div>}
      {ok && <div className="ok">{ok}</div>}
      {cartes.length === 0 && <div className="alerte">Aucun menu pour l&apos;instant.{creerSite ? " Créez le menu du site puis reprenez un menu de référence." : ""}</div>}
      {droits.reserve && !droits.gerer && !droits.siteModifie && <div className="alerte">Consultation seulement : les menus sont composés par la diététicienne, le directeur de secteur ou l&apos;administrateur.</div>}
      {droits.gerer && sansMenu.length > 0 && (
        <form action={creerMenusParConvive} className="carte ligne-entre" style={{ alignItems: "center" }}>
          <input type="hidden" name="retour" value={base} />
          <span>Types de convives sans menu : <strong>{sansMenu.map((t) => t.nom).join(", ")}</strong></span>
          <button className="second">Créer un menu pour {sansMenu.length > 1 ? "chacun" : "ce type"}</button>
        </form>
      )}

      {references.length > 0 && (
        <div className="onglets-menus">
          <span className="muted" style={{ alignSelf: "center", fontSize: 12.5 }}>Menus de référence :</span>
          {references.map((c) => (
            <Link key={c.id} href={lien({ carte: c.id, semaine: versISO(lundi) })} className={`onglet-menu${c.id === carte?.id ? " actif" : ""}`}>
              {c.nom}{c.typeConvive && !c.nom.includes(c.typeConvive.nom) && <small>{c.typeConvive.nom}</small>}<small>référence</small>
            </Link>
          ))}
        </div>
      )}
      <div className="onglets-menus">
        {references.length > 0 && propres.length > 0 && <span className="muted" style={{ alignSelf: "center", fontSize: 12.5 }}>{site ? "Menus du site :" : "Menus :"}</span>}
        {propres.map((c) => (
          <Link key={c.id} href={lien({ carte: c.id, semaine: versISO(lundi) })} className={`onglet-menu${c.id === carte?.id ? " actif" : ""}${c.actif ? "" : " inactif"}`}>
            {c.nom}{c.typeConvive && !c.nom.includes(c.typeConvive.nom) && <small>{c.typeConvive.nom}</small>}{c.site && <small>{c.site.code}</small>}
          </Link>
        ))}
        {creer && (
          <details className="nouveau-menu">
            <summary>+ Nouveau menu</summary>
            <form action={enregistrerCarte} className="carte formulaire">
              <input type="hidden" name="retour" value={base} />
              {creerSite && <input type="hidden" name="siteForce" value={site!.id} />}
              <label className="champ">Nom du menu<input name="nom" required placeholder={creerSite ? `ex. Menu ${site!.nom}` : "ex. Menu EHPAD"} /></label>
              <label className="champ">Description<input name="description" placeholder="facultatif" /></label>
              <label className="champ">Type de convive
                <select name="typeConviveId" defaultValue={""}><option value="">Tous (menu commun)</option>{convives.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
              </label>
              {!creerSite && droits.gerer && <label className="champ">Attribué au code de gestion
                <select name="siteId" defaultValue=""><option value="">Aucun (géré par la cuisine)</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}</select>
              </label>}
              {!creerSite && droits.reference && (droits.gerer
                ? <label className="coche"><input type="checkbox" name="reference" /> Menu de référence (repris par les gestions)</label>
                : <input type="hidden" name="reference" value="on" />)}
              <button>Créer le menu</button>
            </form>
          </details>
        )}
      </div>

      {carte && (
        <>
          <div className="carte entete-menu">
            <div>
              <strong>{carte.nom}</strong>{carte.reference && <span className="badge bleu">menu de référence</span>}{!carte.actif && <span className="badge gris">inactif</span>}
              <div className="muted">{carte.description ?? ""}{carte.description ? " · " : ""}{carte.typeConvive ? `convives ${carte.typeConvive.nom} · ` : ""}{carte.reference ? "repris par les gestions dans leurs propres menus" : <>{carte._count.etablissements} établissement(s){carte.site ? ` · menu de ${carte.site.code} (${carte.site.nom}), qui peut le modifier` : " · géré par la cuisine"}</>}</div>
            </div>
            {regler(carte) && (
              <details>
                <summary className="bouton second">Réglages du menu</summary>
                <form action={enregistrerCarte} className="carte formulaire reglages-menu">
                  <input type="hidden" name="id" value={carte.id} /><input type="hidden" name="retour" value={base} />
                  {site && <input type="hidden" name="siteForce" value={site.id} />}
                  {carte.reference && <input type="hidden" name="reference" value="on" />}
                  <label className="champ">Nom<input name="nom" defaultValue={carte.nom} required /></label>
                  <label className="champ">Description<input name="description" defaultValue={carte.description ?? ""} /></label>
                  <label className="champ">Type de convive
                    <select name="typeConviveId" defaultValue={carte.typeConviveId ?? ""}><option value="">Tous (menu commun)</option>{convives.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
                  </label>
                  {!site && !carte.reference && <label className="champ">Attribué au code de gestion
                    <select name="siteId" defaultValue={carte.siteId ?? ""}><option value="">Aucun (géré par la cuisine)</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}</select>
                  </label>}
                  <label className="coche"><input type="checkbox" name="actif" defaultChecked={carte.actif} /> Menu actif</label>
                  <div className="ligne"><button>Enregistrer</button></div>
                </form>
                {cartes.length > 1 && (carte.reference ? droits.reference : droits.gerer) && (
                  <form action={supprimerCarte} style={{ marginTop: 8 }}>
                    <input type="hidden" name="id" value={carte.id} /><input type="hidden" name="retour" value={base} />
                    <button className="danger petit-bouton">Supprimer ce menu et ses plats</button>
                  </form>
                )}
              </details>
            )}
          </div>

          {composer && refProposee && (
            <form action={reprendreReference} className="carte ligne" style={{ alignItems: "center" }}>
              <input type="hidden" name="carteId" value={carte.id} /><input type="hidden" name="lundi" value={versISO(lundi)} /><input type="hidden" name="retour" value={base} />
              <span>Reprendre le menu de référence</span>
              <select name="referenceId" defaultValue={refProposee.id}>{references.map((r) => <option key={r.id} value={r.id}>{r.nom}</option>)}</select>
              <span>à partir de cette semaine, sur</span>
              <select name="semaines" defaultValue="1">{[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => <option key={n} value={n}>{n} semaine{n > 1 ? "s" : ""}</option>)}</select>
              <button className="second">Reprendre</button>
            </form>
          )}
          <div className="ligne">
            <Link className="bouton second" href={lien({ carte: carte.id, semaine: versISO(ajouterJours(lundi, -7)) })}>← Semaine précédente</Link>
            <strong style={{ padding: "7px 4px" }}>Semaine du {formatDate(lundi).toLowerCase()}</strong>
            <Link className="bouton second" href={lien({ carte: carte.id, semaine: versISO(ajouterJours(lundi, 7)) })}>Semaine suivante →</Link>
            <Link className="bouton second" href={`${base}/imprimer?carte=${carte.id}&semaine=${versISO(lundi)}`}>🖨 Imprimer le menu</Link>
            {composer && <form action={dupliquerSemaine} style={{ margin: 0 }}>
              <input type="hidden" name="lundi" value={versISO(lundi)} /><input type="hidden" name="carteId" value={carte.id} /><input type="hidden" name="retour" value={base} />
              <button className="second">Recopier sur la semaine suivante</button>
            </form>}
          </div>
          {/* Liste commune aux champs « Rechercher un plat » : on tape quelques lettres, le navigateur propose les fiches */}
          {composer && <datalist id="recettes-menu">{recettes.map((r) => <option key={r.id} value={r.nom}>{r.composante}</option>)}</datalist>}
          {(["MIDI", "SOIR"] as const).map((repas) => (
            <div key={repas}>
              <h3>{repas === "MIDI" ? "Midi" : "Soir"}</h3>
              <div className="semaine">
                {jours.map((d) => {
                  const m = menus.find((x) => versISO(x.date) === versISO(d) && x.repas === repas);
                  const plats = [...(m?.plats ?? [])].sort((a, b) => ordre(a.composante) - ordre(b.composante) || (a.option ?? "").localeCompare(b.option ?? ""));
                  const nb = (c: string) => plats.filter((p) => p.composante === c && !p.option).length;
                  const part = (c: string) => (COMPOSANTES_PARTAGEES.includes(c) && nb(c) > 1 ? 1 / nb(c) : 1);
                  const caches = (
                    <><input type="hidden" name="date" value={versISO(d)} /><input type="hidden" name="repas" value={repas} /><input type="hidden" name="carteId" value={carte.id} /><input type="hidden" name="retour" value={retour} /></>
                  );
                  return (
                    <div key={versISO(d)} className="jour">
                      <div className="titre-jour"><span>{formatDate(d)}</span>
                        {m && plats.length > 0 && <span className={`badge ${m.publie ? "vert" : "orange"}`}>{m.publie ? "publié" : "brouillon"}</span>}</div>
                      {plats.map((p) => (
                        composer ? (
                        <form key={p.id} action={retirerPlatMenu} className="plat-menu">
                          <input type="hidden" name="platId" value={p.id} /><input type="hidden" name="retour" value={retour} />
                          <span><span className="comp">{p.composante}{p.option && <> · <span className="option-regime">option {p.option.toLowerCase()}</span></>}</span>{p.recette.nom}{portion(p.recette, part(p.composante))}{p.option && !convientOption(p.recette.regimes, p.option) && <small className="erreur-texte" title="La fiche recette n'indique pas ce régime"> ⚠ fiche non marquée {p.option.toLowerCase()}</small>}</span>
                          <button className="danger" title="Retirer">×</button>
                        </form>
                        ) : <div key={p.id} className="plat-menu"><span><span className="comp">{p.composante}{p.option && <> · <span className="option-regime">option {p.option.toLowerCase()}</span></>}</span>{p.recette.nom}{portion(p.recette, part(p.composante))}{p.option && !convientOption(p.recette.regimes, p.option) && <small className="erreur-texte" title="La fiche recette n'indique pas ce régime"> ⚠ fiche non marquée {p.option.toLowerCase()}</small>}</span></div>
                      ))}
                      {composer && <form action={ajouterPlatMenu} style={{ marginTop: 6 }}>
                        {caches}
                        <select name="option" defaultValue="" title="Plat pour tous, ou option de régime" style={{ width: "100%", fontSize: 12, padding: "4px 6px", marginBottom: 4 }}>
                          <option value="">Pour tous</option>
                          {OPTIONS_MENU.map((o) => <option key={o} value={o}>Option {o.toLowerCase()}</option>)}
                        </select>
                        <input name="recetteNom" list="recettes-menu" required placeholder="🔍 Plat…" title="Tapez quelques lettres du plat" autoComplete="off" style={{ width: "100%", fontSize: 12.5, padding: "6px 8px" }} />
                        <button className="second petit-bouton" style={{ marginTop: 6 }}>Ajouter</button>
                      </form>}
                      {composer && plats.length > 0 && (
                        <form action={publierMenu} style={{ marginTop: 6 }}>
                          {caches}
                          <input type="hidden" name="publie" value={m?.publie ? "0" : "1"} />
                          <button className={`petit-bouton${m?.publie ? " second" : ""}`}>{m?.publie ? "Dépublier" : "Publier"}</button>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
