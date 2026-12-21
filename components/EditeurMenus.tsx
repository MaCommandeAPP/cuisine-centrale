import Link from "next/link";
import { db } from "@/lib/db";
import type { UtilisateurConnecte } from "@/lib/auth";
import { ajouterPlatMenu, retirerPlatMenu, publierMenu, dupliquerSemaine, enregistrerCarte, supprimerCarte, creerMenusParConvive } from "@/lib/actions";
import { cartesAccessibles, droitsMenus, peutComposer } from "@/lib/menus";
import { aujourdhuiISO, versDate, versISO, lundiDe, ajouterJours, formatDate } from "@/lib/dates";
import { COMPOSANTES } from "@/lib/constantes";

/** Éditeur des menus : onglet par menu (Menu principal, Menu EHPAD…), semaine par semaine. */
export default async function EditeurMenus({ u, base, carte: carteDemandee, semaine, erreur }: {
  u: UtilisateurConnecte; base: string; carte?: string; semaine?: string; erreur?: string;
}) {
  const [cartes, droits] = await Promise.all([cartesAccessibles(u), droitsMenus(u)]);
  const carte = cartes.find((c) => c.id === Number(carteDemandee)) ?? cartes.find((c) => c.actif) ?? cartes[0];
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
  const sansMenu = convives.filter((t) => !cartes.some((c) => c.typeConviveId === t.id));
  // Menu d'un type de convive : poids brut de la portion, d'après les grammages de la fiche
  const portion = (r: { ingredients: { grammages: { quantite: number }[] }[] }) => {
    const g = r.ingredients.reduce((t, i) => t + (i.grammages[0]?.quantite ?? 0), 0);
    return carte?.typeConviveId && g > 0 ? <small className="muted"> · {Math.round(g)} g</small> : null;
  };
  const ordre = (c: string) => { const i = COMPOSANTES.indexOf(c); return i < 0 ? 99 : i; };
  const lien = (q: Record<string, string | number>) => `${base}?${new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)]))}`;
  const retour = carte ? lien({ carte: carte.id, semaine: versISO(lundi) }) : base;

  return (
    <>
      <h2>Menus</h2>
      <p className="sous">Un menu par type de convive (maternelle, élémentaire, adulte…) ou par clientèle (scolaire, EHPAD…). Chaque établissement commande sur le menu qui lui est attribué.</p>
      {erreur && <div className="erreur">{erreur}</div>}
      {cartes.length === 0 && <div className="alerte">Aucun menu ne vous est attribué pour l&apos;instant.</div>}
      {droits.reserve && !droits.gerer && <div className="alerte">Consultation seulement : les menus sont composés par la diététicienne, le directeur de secteur ou l&apos;administrateur.</div>}
      {droits.gerer && sansMenu.length > 0 && (
        <form action={creerMenusParConvive} className="carte ligne-entre" style={{ alignItems: "center" }}>
          <input type="hidden" name="retour" value={base} />
          <span>Types de convives sans menu : <strong>{sansMenu.map((t) => t.nom).join(", ")}</strong></span>
          <button className="second">Créer un menu pour {sansMenu.length > 1 ? "chacun" : "ce type"}</button>
        </form>
      )}

      <div className="onglets-menus">
        {cartes.map((c) => (
          <Link key={c.id} href={lien({ carte: c.id, semaine: versISO(lundi) })} className={`onglet-menu${c.id === carte?.id ? " actif" : ""}${c.actif ? "" : " inactif"}`}>
            {c.nom}{c.typeConvive && !c.nom.includes(c.typeConvive.nom) && <small>{c.typeConvive.nom}</small>}{c.site && <small>{c.site.code}</small>}
          </Link>
        ))}
        {droits.gerer && (
          <details className="nouveau-menu">
            <summary>+ Nouveau menu</summary>
            <form action={enregistrerCarte} className="carte formulaire">
              <input type="hidden" name="retour" value={base} />
              <label className="champ">Nom du menu<input name="nom" required placeholder="ex. Menu EHPAD" /></label>
              <label className="champ">Description<input name="description" placeholder="facultatif" /></label>
              <label className="champ">Type de convive
                <select name="typeConviveId" defaultValue={""}><option value="">Tous (menu commun)</option>{convives.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
              </label>
              <label className="champ">Attribué au code de gestion
                <select name="siteId" defaultValue=""><option value="">Aucun (géré par la cuisine)</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}</select>
              </label>
              <button>Créer le menu</button>
            </form>
          </details>
        )}
      </div>

      {carte && (
        <>
          <div className="carte entete-menu">
            <div>
              <strong>{carte.nom}</strong>{!carte.actif && <span className="badge gris">inactif</span>}
              <div className="muted">{carte.description ?? ""}{carte.description ? " · " : ""}{carte.typeConvive ? `convives ${carte.typeConvive.nom} · ` : ""}{carte._count.etablissements} établissement(s){carte.site ? ` · attribué à ${carte.site.code} (${carte.site.nom}), qui peut le modifier` : " · géré par la cuisine"}</div>
            </div>
            {droits.gerer && (
              <details>
                <summary className="bouton second">Réglages du menu</summary>
                <form action={enregistrerCarte} className="carte formulaire reglages-menu">
                  <input type="hidden" name="id" value={carte.id} /><input type="hidden" name="retour" value={base} />
                  <label className="champ">Nom<input name="nom" defaultValue={carte.nom} required /></label>
                  <label className="champ">Description<input name="description" defaultValue={carte.description ?? ""} /></label>
                  <label className="champ">Type de convive
                    <select name="typeConviveId" defaultValue={carte.typeConviveId ?? ""}><option value="">Tous (menu commun)</option>{convives.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select>
                  </label>
                  <label className="champ">Attribué au code de gestion
                    <select name="siteId" defaultValue={carte.siteId ?? ""}><option value="">Aucun (géré par la cuisine)</option>{sites.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}</select>
                  </label>
                  <label className="coche"><input type="checkbox" name="actif" defaultChecked={carte.actif} /> Menu actif</label>
                  <div className="ligne"><button>Enregistrer</button></div>
                </form>
                {cartes.length > 1 && (
                  <form action={supprimerCarte} style={{ marginTop: 8 }}>
                    <input type="hidden" name="id" value={carte.id} /><input type="hidden" name="retour" value={base} />
                    <button className="danger petit-bouton">Supprimer ce menu et ses plats</button>
                  </form>
                )}
              </details>
            )}
          </div>

          <div className="ligne">
            <Link className="bouton second" href={lien({ carte: carte.id, semaine: versISO(ajouterJours(lundi, -7)) })}>← Semaine précédente</Link>
            <strong style={{ padding: "7px 4px" }}>Semaine du {formatDate(lundi).toLowerCase()}</strong>
            <Link className="bouton second" href={lien({ carte: carte.id, semaine: versISO(ajouterJours(lundi, 7)) })}>Semaine suivante →</Link>
            {composer && <form action={dupliquerSemaine} style={{ margin: 0 }}>
              <input type="hidden" name="lundi" value={versISO(lundi)} /><input type="hidden" name="carteId" value={carte.id} /><input type="hidden" name="retour" value={base} />
              <button className="second">Recopier sur la semaine suivante</button>
            </form>}
          </div>
          {(["MIDI", "SOIR"] as const).map((repas) => (
            <div key={repas}>
              <h3>{repas === "MIDI" ? "Midi" : "Soir"}</h3>
              <div className="semaine">
                {jours.map((d) => {
                  const m = menus.find((x) => versISO(x.date) === versISO(d) && x.repas === repas);
                  const plats = [...(m?.plats ?? [])].sort((a, b) => ordre(a.composante) - ordre(b.composante));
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
                          <span><span className="comp">{p.composante}</span>{p.recette.nom}{portion(p.recette)}</span>
                          <button className="danger" title="Retirer">×</button>
                        </form>
                        ) : <div key={p.id} className="plat-menu"><span><span className="comp">{p.composante}</span>{p.recette.nom}{portion(p.recette)}</span></div>
                      ))}
                      {composer && <form action={ajouterPlatMenu} style={{ marginTop: 6 }}>
                        {caches}
                        <select name="recetteId" style={{ width: "100%", fontSize: 12.5, padding: "6px 8px" }} required>
                          <option value="">+ ajouter un plat</option>
                          {recettes.map((r) => <option key={r.id} value={r.id}>{r.composante} · {r.nom}</option>)}
                        </select>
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
