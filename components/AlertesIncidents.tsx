// Problèmes signalés par les chauffeurs, avec l'estimation du retard (tableau de bord et plan de livraison)
import { incidentsEnCours, libelleIncident, TYPES_INCIDENT } from "@/lib/incidents";
import { resoudreIncident } from "@/lib/actions-livraisons";
import { FUSEAU } from "@/lib/dates";

const hm = (d: Date) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: FUSEAU }).format(d);

export default async function AlertesIncidents({ date, retour }: { date?: Date; retour: string }) {
  const liste = await incidentsEnCours(date);
  if (!liste.length) return null;
  return (
    <div className="incidents" role="alert">
      {liste.map((i) => {
        const tj = i.tourneeJour;
        return (
          <div key={i.id} className="incident">
            <div className="incident-tete">
              <strong>⚠ {tj.tournee.nom} : {libelleIncident(i.type)}</strong>
              <span>signalé à {hm(i.creeLe)}{tj.chauffeur && <> par {tj.chauffeur.nom}{tj.chauffeur.telephone && <> (<a href={`tel:${tj.chauffeur.telephone.replace(/\s/g, "")}`}>{tj.chauffeur.telephone}</a>)</>}</>}</span>
              <form action={resoudreIncident}><input type="hidden" name="incidentId" value={i.id} /><input type="hidden" name="retour" value={retour} /><button className="second">Marquer comme réglé</button></form>
            </div>
            <div>
              Retard estimé <strong>{i.retardEstime} min</strong> · prochain point : <strong>{i.prochainNom}</strong> vers <strong>{i.heureEstimee}</strong> au lieu de {i.heurePrevue}
              {i.trajetRestant !== null && <> · environ {i.trajetRestant} min de route restante</>}
              {i.latitude !== null && i.longitude !== null && <> · <a href={`https://www.google.com/maps/search/?api=1&query=${i.latitude},${i.longitude}`} target="_blank" rel="noopener noreferrer">voir la position</a></>}
            </div>
            {i.message && <div>« {i.message} »</div>}
            {i.clientsEnRetard.length > 0 && <div className="texte-alerte">Clients à prévenir (heure limite dépassée) : {i.clientsEnRetard.join(" ; ")}</div>}
            {TYPES_INCIDENT[i.type]?.conseil && <div>{TYPES_INCIDENT[i.type].conseil}</div>}
            {i.methode && <div className="methode">Calcul : {i.methode}</div>}
          </div>
        );
      })}
    </div>
  );
}
