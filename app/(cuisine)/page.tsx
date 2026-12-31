import { estVendu, exigerModuleVendu } from "@/lib/modules-vendus";
import { exigerDroit, peut } from "@/lib/auth";
import { espaceCourant } from "@/lib/espaces";
import Accueil, { type CarteApercu } from "@/components/Accueil";
import { filtreCommandesClients, perimetreLivraisons, cuisineCourante } from "@/lib/contexte";
import { espaceCuisine } from "@/lib/stock";
import { redirect } from "next/navigation";
import { aDroitCuisine, DROITS_MODULES } from "@/lib/droits";
import Link from "next/link";
import { db } from "@/lib/db";
import { verrouillerCommandesEchues } from "@/lib/production";
import { aujourdhuiISO, versDate, ajouterJours, versISO, jourSemaine, formatDate } from "@/lib/dates";
import Icone from "@/components/Icone";
import Actualisation from "@/components/Actualisation";
import AlertesIncidents from "@/components/AlertesIncidents";
import { planLivraisons } from "@/lib/livraisons";
import { LIBELLE_STATUT } from "@/lib/constantes";
import { FUSEAU } from "@/lib/dates";

const hm = (d: Date) => new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d);

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ refuse?: string }> }) {
  const u = await exigerDroit();
  const espace = await espaceCourant(u);
  // Accueil du compte (ses apps d'abord), ou « Tableau de bord cuisine » d'une app
  const accueil = espace.accueil === "/";
  // Compte sans la cuisine centrale (ex. diététicienne) : ses apps seules, sans la journée de la cuisine
  const sansCuisine = (u.role === "CUISINE" || u.role === "DIRECTEUR") && (!aDroitCuisine(u.droits) || (u.droits.includes("menus") && !u.droits.includes("production")));
  if (accueil && u.role === "CUISINE" && (sansCuisine || !estVendu(u.vendus, "cuisine"))) return (
    <Accueil espace={espace} titre={`Bonjour ${u.nom.split(" ")[0]}`} sous="Choisissez une app pour commencer." />
  );
  if (sansCuisine && !accueil) redirect(espace.accueil);
  await exigerModuleVendu("cuisine");
  const { refuse } = await searchParams;
  const refuseLib = refuse !== undefined ? DROITS_MODULES.find((d) => d.cle === refuse)?.libelle ?? "cette page" : null;
  await verrouillerCommandesEchues();
  const demain = ajouterJours(versDate(aujourdhuiISO()), 1);
  // Seuls les clients rattachés aux codes de gestion de la personne
  const fCommandes = await filtreCommandesClients(u);
  const [etabs, cmdDemain, sansIngredient, attendus] = await Promise.all([
    db.etablissement.count({ where: { ...((fCommandes.etablissement as object) ?? {}), actif: true } }),
    db.commande.findMany({ where: { ...fCommandes, date: demain }, include: { lignes: true, etablissement: true } }),
    db.recette.count({ where: { actif: true, ingredients: { none: {} } } }),
    db.serviceEtablissement.findMany({ where: { jour: jourSemaine(demain), etablissement: { ...((fCommandes.etablissement as object) ?? {}), actif: true } }, include: { etablissement: true } }),
  ]);
  const aujourdhui = versDate(aujourdhuiISO());
  const [livraisons, activite] = await Promise.all([
    (async () => { const per = await perimetreLivraisons(u); return planLivraisons(aujourdhui, per.visibles, per.filtre); })(),
    db.commande.findMany({ where: { ...fCommandes, statut: { not: "BROUILLON" } }, orderBy: { majLe: "desc" }, take: 8, include: { etablissement: true, lignes: true } }),
  ]);
  const [ncHaccp, lotsDlc] = await Promise.all([
    db.haccpNonConformite.count({ where: { espace: espaceCuisine(await cuisineCourante(u)), statut: "OUVERTE" } }),
    db.haccpLot.count({ where: { espace: espaceCuisine(await cuisineCourante(u)), restant: { gt: 0 }, dlc: { lt: demain } } }),
  ]);
  const tourneesActives = livraisons.tournees.filter((t) => t.arrets.length);
  const portions = cmdDemain.reduce((s, c) => s + c.lignes.reduce((t, l) => t + l.quantite, 0), 0);
  const manquantes = attendus.filter((a) => !cmdDemain.some((c) => c.etablissementId === a.etablissementId && c.repas === a.repas && c.statut !== "BROUILLON"));
  const tuiles = [
    { t: "Commandes pour demain", v: `${cmdDemain.filter((c) => c.statut !== "BROUILLON").length} / ${attendus.length}`, l: `/commandes?date=${versISO(demain)}`, i: "commandes" },
    { t: "Portions pour demain", v: portions.toLocaleString("fr-FR"), l: `/production?date=${versISO(demain)}`, i: "production" },
    { t: "Établissements actifs", v: etabs, l: "/admin/etablissements", i: "etablissements" },
    { t: "Livrés aujourd'hui", v: `${livraisons.tournees.reduce((n, t) => n + t.livres, 0)} / ${livraisons.tournees.reduce((n, t) => n + t.arrets.length, 0)}`, l: "/livraisons", i: "livraison" },
  ];
  // Sur l'accueil du compte, ces chiffres sont à côté des apps
  const livres = tuiles[3];
  const apercu: CarteApercu[] = [
    { titre: "Pour demain", lignes: [{ titre: "Commandes reçues", valeur: tuiles[0].v as string, href: tuiles[0].l }, { titre: "Portions à préparer", valeur: portions.toLocaleString("fr-FR"), href: tuiles[1].l }, { titre: "Établissements actifs", valeur: String(etabs), href: tuiles[2].l }] },
    { titre: "Livraisons du jour", lignes: [
      { titre: "Livrés", valeur: livres.v as string, href: livres.l },
      ...tourneesActives.slice(0, 4).map((t) => ({ titre: t.tournee.nom, valeur: `${t.livres} / ${t.arrets.length}`, href: "/livraisons", detail: `${t.chauffeur?.nom ?? "Sans chauffeur"} · ${t.statut === "TERMINEE" ? "terminée" : t.statut === "EN_COURS" ? "en route" : `départ ${t.heureDepart}`}` })),
    ] },
  ];
  // Les chiffres d'abord, puis les alertes et le détail
  const tableau = (
    <>
      {!accueil && <div className="grille">
        {tuiles.map((x) => (
          <Link key={x.t} href={x.l} className="carte">
            <div className="tuile-icone"><Icone nom={x.i} /></div>
            <div className="stat">{x.v}</div><div className="stat-titre">{x.t}</div>
          </Link>
        ))}
      </div>}
      <AlertesIncidents retour="/" />
      {peut(u, "haccp") && (ncHaccp > 0 || lotsDlc > 0) && (
        <div className="alerte">HACCP : {ncHaccp > 0 && <>{ncHaccp} non-conformité(s) à traiter. </>}{lotsDlc > 0 && <>{lotsDlc} lot(s) en stock à DLC dépassée ou du jour. </>}
          <Link href="/haccp/cuisine">Ouvrir le tableau de bord HACCP</Link></div>
      )}
      {sansIngredient > 0 && u.role === "ADMIN" && <div className="alerte">{sansIngredient} fiche(s) recette sans ingrédient. <Link href="/admin/recettes">Les compléter</Link></div>}
      <div className="deux-colonnes">
        <section>
          <h3>Livraisons d'aujourd'hui <Link href="/livraisons" className="lien-titre">Ouvrir le plan</Link></h3>
          {!tourneesActives.length ? <div className="carte muted">Aucune livraison prévue aujourd'hui.</div> : (
            <div className="suivi-tournees">
              {tourneesActives.map((t) => (
                <Link key={t.id} href="/livraisons" className="carte suivi-tournee" style={{ "--couleur": t.tournee.couleur } as React.CSSProperties}>
                  <div className="ligne-entre"><strong>{t.tournee.nom}</strong><span className={`badge ${t.statut === "TERMINEE" ? "vert" : t.statut === "EN_COURS" ? "bleu" : "gris"}`}>{t.statut === "TERMINEE" ? "Terminée" : t.statut === "EN_COURS" ? "En route" : `Départ ${t.heureDepart}`}</span></div>
                  <div className="progression"><span style={{ width: `${(t.livres / t.arrets.length) * 100}%` }} /></div>
                  <div className="ligne-entre muted"><span>{t.chauffeur?.nom ?? "Sans chauffeur"}</span><span>{t.livres} / {t.arrets.length} livrés</span></div>
                  {t.reserves > 0 && <div className="badge rouge">{t.reserves} réserve(s) ou alerte température</div>}
                </Link>
              ))}
            </div>
          )}
        </section>
        <section>
          <h3>Dernières commandes</h3>
          <ul className="fil-activite carte">
            {activite.map((c) => (
              <li key={c.id}>
                <Link href={`/commandes/${c.etablissementId}/${versISO(c.date)}/${c.repas}`}><strong>{c.etablissement.nom}</strong> · {formatDate(c.date)} {c.repas === "MIDI" ? "midi" : "soir"}</Link>
                <span className="muted">{c.lignes.reduce((s, l) => s + l.quantite, 0)} portions · {LIBELLE_STATUT[c.statut]}{c.modifApresLimite && " · corrigée"} · {hm(c.majLe)}</span>
              </li>
            ))}
            {!activite.length && <li className="muted">Aucune commande pour l'instant.</li>}
          </ul>
        </section>
      </div>
      <h3>Commandes non reçues pour demain</h3>
      {manquantes.length === 0 ? <div className="ok">Toutes les commandes attendues sont arrivées.</div> : (
        <div className="tableau"><table>
          <thead><tr><th>Établissement</th><th>Repas</th><th>Contact</th><th></th></tr></thead>
          <tbody>{manquantes.map((m) => (
            <tr key={m.id}><td>{m.etablissement.nom}</td><td>{m.repas === "MIDI" ? "Midi" : "Soir"}</td><td>{m.etablissement.contact ?? ""} {m.etablissement.email && <a href={`mailto:${m.etablissement.email}`}>{m.etablissement.email}</a>}</td>
              <td><Link href={`/commandes/${m.etablissementId}/${versISO(demain)}/${m.repas}`}>Saisir</Link></td></tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
  const titre = `Bonjour ${u.nom.split(" ")[0]}`, sous = `Livraisons du ${formatDate(aujourdhui).toLowerCase()} et préparation du ${formatDate(demain).toLowerCase()}.`;
  const refus = refuseLib && <div className="erreur">Votre compte n&apos;a pas le droit « {refuseLib} ». Demandez à l&apos;administrateur de l&apos;ajouter si besoin.</div>;
  if (accueil) return <Accueil espace={espace} titre={titre} sous={sous} actions={<Actualisation />} avis={refus} apercu={apercu}>{tableau}</Accueil>;
  return (
    <>
      <div className="entete-page">
        <div><h2>{titre}</h2><p className="sous">{sous}</p></div>
        <Actualisation />
      </div>
      {refus}
      {tableau}
    </>
  );
}
