import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { idsClientsVisibles } from "@/lib/contexte";
import { lireLocal, cuisineAllot, clientsAllot, etatAllot, propositionPour } from "@/lib/allotissement";
import { libellePlace } from "@/lib/allotissement-calcul";
import { appliquerPlacement, demanderAvisIA } from "@/lib/actions-allotissement";
import { iaConfiguree } from "@/lib/ia-recettes";

export const dynamic = "force-dynamic";

const TITRES = {
  DIRECT: "Place libre trouvée",
  DEPLACEMENT: "Place trouvée en déplaçant un client plus petit",
  REORGANISATION: "Réorganisation nécessaire",
  IMPOSSIBLE: "Plus de place dans le local",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ client?: string; erreur?: string; avis?: string }> }) {
  const u = await exigerDroit("allotissement");
  const sp = await searchParams;
  const l = await lireLocal(await cuisineAllot(u));
  const [clients, etat, visibles] = await Promise.all([clientsAllot(l), etatAllot(l.cuisineId), idsClientsVisibles(u)]);
  const miens = clients.filter((c) => !visibles || visibles.has(c.allot.id));
  const sansPlace = miens.filter((c) => !etat.places.has(c.allot.id));
  const avecPlace = miens.filter((c) => etat.places.has(c.allot.id));
  const id = Number(sp.client) || 0;
  const r = id && miens.some((c) => c.allot.id === id) ? await propositionPour(l.cuisineId, id) : null;
  const p = r?.proposition;
  const ia = await iaConfiguree();

  return (
    <>
      <Link href="/allotissement" className="ec-retour">← Plan d&apos;allotissement</Link>
      <h2>Nouvelle ouverture : où placer le client ?</h2>
      <p className="sous">L&apos;assistant cherche la place libre la plus basse adaptée à la taille du client{l.parTournee ? ", dans le bloc de sa tournée" : ""}. Si un client plus petit occupe une place plus basse, il propose de le remonter pour respecter « gros en bas, petits en haut ». Saisissez d&apos;abord l&apos;agrément de la nouvelle crèche dans <Link href="/allotissement/clients">Clients</Link>.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {!etat.etageres.length && <div className="alerte">Aucune étagère : <Link href="/allotissement/local">paramétrez d&apos;abord le local</Link>.</div>}

      <form className="carte ligne" method="get">
        <label className="champ large">Client
          <select name="client" defaultValue={id || ""} required>
            <option value="">Choisir…</option>
            {sansPlace.length > 0 && <optgroup label="Sans place (nouvelles ouvertures)">{sansPlace.map((c) => <option key={c.allot.id} value={c.allot.id}>{c.etab.nom} · {c.convives} couv. · {c.allot.caisses} caisse(s)</option>)}</optgroup>}
            <optgroup label="Déjà placés (changer de place)">{avecPlace.map((c) => <option key={c.allot.id} value={c.allot.id}>{c.etab.nom} · {c.allot.caisses} caisse(s)</option>)}</optgroup>
          </select>
        </label>
        <button className="second">Calculer la place</button>
      </form>

      {r && p && (
        <div className="carte">
          <h3>{TITRES[p.type]} · {r.nouveau.etab.nom}</h3>
          <p className="muted">{r.nouveau.etab.type} · {r.nouveau.convives}{r.nouveau.estime ? " couverts estimés" : " berceaux / couverts"} · {r.nouveau.allot.caisses} caisse(s){r.nouveau.etab.tournee ? ` · tournée ${r.nouveau.etab.tournee.nom}` : " · sans tournée"}{etat.places.has(id) && ` · place actuelle : ${libellePlace(etat.places.get(id)!)}`}</p>
          {p.explications.map((e) => <p key={e}>{e}</p>)}
          {p.place && <p><strong>Place proposée : {libellePlace(p.place)}</strong></p>}
          {p.deplacements.length > 0 && (
            <div className="tableau">
              <table>
                <thead><tr><th>Client déplacé</th><th className="n">Caisses</th><th>De</th><th>Vers</th></tr></thead>
                <tbody>{p.deplacements.map((d) => <tr key={d.clientId}><td>{visibles && !visibles.has(d.clientId) ? "Autre client" : d.nom}</td><td className="n">{d.caisses}</td><td>{libellePlace(d.de)}</td><td>{libellePlace(d.vers)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
          {sp.avis && <div className="carte" style={{ background: "var(--primaire-clair)" }}><strong>Avis de l&apos;IA</strong><p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0" }}>{sp.avis}</p></div>}
          <div className="ligne">
            {p.type !== "IMPOSSIBLE" && (
              <form action={appliquerPlacement}><input type="hidden" name="clientId" value={id} /><button>{p.deplacements.length ? `Appliquer (${p.deplacements.length} client(s) déplacé(s))` : "Placer ici"}</button></form>
            )}
            {ia && <form action={demanderAvisIA}><input type="hidden" name="clientId" value={id} /><button className="second">Demander l&apos;avis de l&apos;IA</button></form>}
            {p.type === "IMPOSSIBLE" && <Link className="bouton second" href="/allotissement/local">Ajouter des étagères</Link>}
            <Link className="bouton second" href={`/allotissement?client=${id}`}>Voir en 3D</Link>
          </div>
          {!ia && <p className="muted">L&apos;avis de l&apos;IA est disponible quand l&apos;API Claude est branchée (clé dans Administration › Paramètres).</p>}
        </div>
      )}
    </>
  );
}
