import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { idsClientsVisibles } from "@/lib/contexte";
import { lireLocal, cuisineAllot, clientsAllot, etatAllot, clientsAControler } from "@/lib/allotissement";
import { libellePlace } from "@/lib/allotissement-calcul";
import { enregistrerClientsAllot } from "@/lib/actions-allotissement";
import FiltreTableau from "@/components/FiltreTableau";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const u = await exigerDroit("allotissement");
  const sp = await searchParams;
  const l = await lireLocal(await cuisineAllot(u));
  const [clients, etat, visibles, ctrl] = await Promise.all([clientsAllot(l), etatAllot(l.cuisineId), idsClientsVisibles(u), clientsAControler(l)]);
  const numero = new Map(etat.emplacements.map((p) => [p.etablissementId, p.numero]));
  const liste = clients.filter((c) => !visibles || visibles.has(c.allot.id)).sort((a, b) => b.allot.caisses - a.allot.caisses || a.etab.nom.localeCompare(b.etab.nom));

  return (
    <>
      <Link href="/allotissement" className="ec-retour">← Plan d&apos;allotissement</Link>
      <h2>Clients à l&apos;allotissement</h2>
      <p className="sous">L&apos;agrément (nombre de berceaux pour une crèche, couverts pour les autres clients) donne le nombre de caisses : {l.couvertsParCaisse} couverts par caisse. Sans agrément saisi, il est estimé d&apos;après les commandes des 4 dernières semaines (~). Les plus gros clients vont en bas des étagères.</p>
      {sp.ok && <div className="ok">Enregistré. Pour appliquer les nouvelles tailles, recalculez la répartition sur le plan ou placez les nouveaux clients un par un.</div>}
      <form action={enregistrerClientsAllot}>
        <FiltreTableau cible="allot-clients" placeholder="Rechercher un client…" filtres={[{ valeur: "sans-place", libelle: "Sans place" }, { valeur: "rouge", libelle: "En rouge" }, { valeur: "estime", libelle: "Agrément à saisir" }]} />
        <div className="tableau" id="allot-clients">
          <table>
            <thead><tr><th>Client</th><th>Type</th><th className="n">Agrément (berceaux / couverts)</th><th className="n">Caisses</th><th>Place</th><th className="n">NC ouvertes</th>{l.controleClients && <th>À recontrôler</th>}</tr></thead>
            <tbody>
              {liste.map((c) => {
                const place = etat.places.get(c.allot.id);
                const nc = ctrl.nc.get(c.allot.id) ?? 0;
                return (
                  <tr key={c.allot.id} className={ctrl.rouges.has(c.allot.id) ? "allot-rouge" : undefined} data-texte={`${c.etab.nom} ${c.etab.type}`.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "")} data-filtre={[!place && "sans-place", ctrl.rouges.has(c.allot.id) && "rouge", c.estime && "estime"].filter(Boolean).join(" ")}>
                    <td><input type="hidden" name="id" value={c.allot.id} /><strong>{c.etab.nom}</strong></td>
                    <td>{c.etab.type}</td>
                    <td className="n"><input name={`berceaux_${c.allot.id}`} type="number" min={0} defaultValue={c.etab.berceaux ?? ""} placeholder={c.estime ? `~${c.convives}` : ""} /></td>
                    <td className="n">{c.allot.caisses}</td>
                    <td>{place ? <>n° {numero.get(c.allot.id)} · {libellePlace(place)}</> : <Link href={`/allotissement/ouverture?client=${c.allot.id}`}>Trouver une place</Link>}</td>
                    <td className="n">{nc ? <span className={`badge${ctrl.rouges.has(c.allot.id) ? " rouge" : ""}`}>{nc}</span> : ""}</td>
                    {l.controleClients && <td><input type="checkbox" name={`recontrole_${c.allot.id}`} defaultChecked={c.etab.allotRecontrole} /></td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="barre-actions"><button>Enregistrer</button></div>
      </form>
    </>
  );
}
