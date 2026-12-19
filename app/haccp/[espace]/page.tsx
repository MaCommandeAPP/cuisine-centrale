import Link from "next/link";
import { exigerEspaceHaccp, tableauDeBordHaccp } from "@/lib/haccp";
import { formatDate, versDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ espace: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const t = await tableauDeBordHaccp(ctx);
  const b = `/haccp/${ctx.espace}`;
  const aFaire = t.relevesManquants.length + t.nettoyageAFaire.length + (t.recettes.liste.length > 0 && t.temoinsJour === 0 ? 1 : 0);
  return (
    <>
      <h2>HACCP · {ctx.nom}</h2>
      <p className="sous">{formatDate(versDate(t.jour))}. Plan de maîtrise sanitaire : enregistrements du jour, alertes et traçabilité.{ctx.cuisine && t.recettes.liste.length > 0 && ` Production du jour pour la consommation du ${formatDate(versDate(t.recettes.consommation)).toLowerCase()}.`}</p>

      <div className="gs-kpis">
        <div className={`gs-kpi ${aFaire ? "alerte" : "bon"}`}><span className="gs-kpi-titre">À faire aujourd&apos;hui</span><strong>{aFaire}</strong><span className="muted">relevés, nettoyages, plats témoins</span></div>
        <div className={`gs-kpi ${t.ncOuvertes.length ? "alerte" : "bon"}`}><span className="gs-kpi-titre">Non-conformités ouvertes</span><strong>{t.ncOuvertes.length}</strong><Link href={`${b}/non-conformites`}>Voir</Link></div>
        <div className={`gs-kpi ${t.lotsAlerte.length ? "alerte" : "bon"}`}><span className="gs-kpi-titre">Lots à DLC proche ou dépassée</span><strong>{t.lotsAlerte.length}</strong><span className="muted">sous {t.p.alerteDlcJours} jour(s)</span></div>
        <div className="gs-kpi"><span className="gs-kpi-titre">Conformité sur 30 jours</span><strong>{t.depuis30.taux === null ? "—" : `${t.depuis30.taux.toLocaleString("fr-FR")} %`}</strong><span className="muted">{t.depuis30.total} enregistrement(s)</span></div>
      </div>

      <div className="grille-2">
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Températures des enceintes</h3>
          {t.equipements.length === 0 && <p className="muted">Aucun équipement : ajoutez-les dans le <Link href={`${b}/parametres`}>paramétrage</Link>.</p>}
          <ul className="liste-haccp">
            {t.equipements.map((e) => (
              <li key={e.id}>
                <span>{e.nom}</span>
                <span>{e.releves[0] ? <span className={`badge ${e.releves[0].conforme ? "vert" : "rouge"}`}>{e.releves[0].valeur} °C</span> : <span className="badge orange">pas de relevé</span>} <span className="muted">{e.releves.length}/{e.relevesParJour}</span></span>
              </li>
            ))}
          </ul>
          <Link className="bouton second" href={`${b}/temperatures`}>Saisir les relevés</Link>
        </div>

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Nettoyage du jour</h3>
          {t.nettoyageAFaire.length === 0 ? <p><span className="badge vert">Tout est fait</span></p> : (
            <ul className="liste-haccp">{t.nettoyageAFaire.slice(0, 8).map((x) => <li key={x.id}><span>{x.zone} › {x.element}</span><span className="muted">{x.frequence === "APRES_SERVICE" ? "après service" : x.frequence.toLowerCase()}</span></li>)}</ul>
          )}
          {t.nettoyageAFaire.length > 8 && <p className="muted">… et {t.nettoyageAFaire.length - 8} autre(s)</p>}
          <Link className="bouton second" href={`${b}/nettoyage`}>Plan de nettoyage du jour</Link>
        </div>

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Production et plats témoins</h3>
          {t.recettes.liste.length === 0 ? <p className="muted">{ctx.cuisine ? "Aucune commande à produire aujourd'hui." : "Aucun menu attribué à ce site aujourd'hui."}</p> : (
            <p>{t.recettes.liste.length} recette(s) {ctx.cuisine ? "à produire" : "au menu"} · plats témoins prélevés : <strong>{t.temoinsJour}</strong></p>
          )}
          {t.temoinsADetruire > 0 && <div className="alerte">{t.temoinsADetruire} plat(s) témoin(s) à détruire (durée de conservation de {t.p.joursPlatTemoin} jours atteinte).</div>}
          <div className="ligne">
            <Link className="bouton second" href={`${b}/cuissons`}>Cuissons et refroidissement</Link>
            <Link className="bouton second" href={`${b}/plats-temoins`}>Plats témoins</Link>
            {ctx.cuisine && <Link className="bouton second" href={`${b}/tracabilite`}>Lots de la production</Link>}
          </div>
        </div>

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Alertes</h3>
          <ul className="liste-haccp">
            {t.horsLimites.map((h, i) => <li key={`h${i}`}><span>Température hors limites : {h.nom}</span><span className="badge rouge">{h.valeur} °C</span></li>)}
            {t.lotsAlerte.slice(0, 6).map((l) => <li key={`l${l.id}`}><span>{l.produitNom} · lot {l.numeroLot}</span><span className={`badge ${l.dlc && l.dlc < versDate(t.jour) ? "rouge" : "orange"}`}>DLC {l.dlc ? formatDate(l.dlc).toLowerCase() : "?"}</span></li>)}
            {t.livraisons.slice(0, 5).map((l, i) => <li key={`v${i}`}><span>Livraison {l.etablissement}</span><span className="badge rouge">{l.temperature} °C</span></li>)}
            {t.echeances.map((c) => <li key={`c${c.id}`}><span>Contrôle à prévoir : {c.type}</span><span className="badge orange">{c.prochain ? formatDate(c.prochain).toLowerCase() : ""}</span></li>)}
            {t.ncOuvertes.slice(0, 5).map((n) => <li key={`n${n.id}`}><span>{n.description}</span><span className="badge rouge">à traiter</span></li>)}
          </ul>
          {t.horsLimites.length + t.lotsAlerte.length + t.livraisons.length + t.echeances.length + t.ncOuvertes.length === 0 && <p><span className="badge vert">Aucune alerte</span></p>}
        </div>
      </div>
    </>
  );
}
