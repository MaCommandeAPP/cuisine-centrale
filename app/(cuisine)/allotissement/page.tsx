import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { idsClientsVisibles } from "@/lib/contexte";
import { lireLocal, cuisineAllot, configDe, etatAllot, clientsAllot, tourneesAllot, clientsAControler } from "@/lib/allotissement";
import { OUVERTURES, degagement, libellePlace, type Cellule } from "@/lib/allotissement-calcul";
import { recalculerTout } from "@/lib/actions-allotissement";
import Allot3D, { type Bloc3D } from "@/components/Allot3D";
import Onglets from "@/components/Onglets";
import BoutonImprimer from "@/components/BoutonImprimer";

export const dynamic = "force-dynamic";

const MESSAGES: Record<string, string> = {
  implantation: "Implantation des étagères recalculée d'après le local, clients répartis.",
  repartition: "Répartition des clients recalculée.",
  place: "Place enregistrée.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string; client?: string }> }) {
  const u = await exigerDroit("allotissement");
  const sp = await searchParams;
  const l = await lireLocal(await cuisineAllot(u));
  const [etat, clients, tournees, visibles, ctrl] = await Promise.all([etatAllot(l.cuisineId), clientsAllot(l), tourneesAllot(l.cuisineId), idsClientsVisibles(u), clientsAControler(l)]);
  const cfg = configDe(l);
  const tourneeDe = new Map(tournees.map((t) => [t.id, t]));
  const parId = new Map(clients.map((c) => [c.allot.id, c]));
  const voit = (id: number) => !visibles || visibles.has(id);
  const etatClient = (id: number): Bloc3D["etat"] => (ctrl.rouges.has(id) ? "rouge" : ctrl.coches.has(id) ? "orange" : "normal");

  const lignes = etat.emplacements
    .map((p) => ({ p, c: parId.get(p.etablissementId), place: { etagere: p.etagere.numero, cellules: p.cellules as Cellule[] } }))
    .filter((x) => x.c)
    .sort((a, b) => a.p.numero - b.p.numero);
  const blocs: Bloc3D[] = lignes.flatMap(({ p, c, place }) => {
    const vu = voit(p.etablissementId);
    const t = c!.etab.tourneeId ? tourneeDe.get(c!.etab.tourneeId) : null;
    return place.cellules.map((ce) => ({
      clientId: p.etablissementId, etagere: ce.etagere ?? place.etagere, niveau: ce.niveau, debut: ce.debut, nb: ce.nb, numero: p.numero,
      couleur: vu ? (t?.couleur ?? "#475569") : "#94a3b8", nom: vu ? c!.etab.nom : "Autre client",
      detail: vu ? `${p.caisses} caisse(s) · ${libellePlace(place)}${t ? ` · ${t.nom}` : ""}${ctrl.nc.get(p.etablissementId) ? ` · ${ctrl.nc.get(p.etablissementId)} NC chargement` : ""}` : libellePlace(place),
      etat: vu ? etatClient(p.etablissementId) : "normal",
    }));
  });
  const nonPlaces = clients.filter((c) => !etat.places.has(c.allot.id) && voit(c.allot.id));
  const capacite = etat.etageres.reduce((s, e) => s + e.capacite * e.niveaux, 0);
  const occupees = etat.emplacements.reduce((s, p) => s + p.caisses, 0);
  const aControler = lignes.filter(({ p }) => voit(p.etablissementId) && (ctrl.rouges.has(p.etablissementId) || ctrl.coches.has(p.etablissementId))).length;
  const zoneDe = new Map<number, { nom: string; couleur: string }>();
  for (const e of etat.etageres) if (e.tourneeId && tourneeDe.get(e.tourneeId)) zoneDe.set(e.numero, tourneeDe.get(e.tourneeId)!);

  const planParEtagere = (
    <div className="allot-plan">
      {etat.etageres.map((e) => <CarteEtagere key={e.numero} e={e} lignes={lignes} z={zoneDe.get(e.numero)} voit={voit} etatClient={etatClient} tourneeDe={tourneeDe} />)}
    </div>
  );

  const liste = (
    <div className="tableau">
      <table>
        <thead><tr><th className="n">N°</th><th>Client</th><th>Place</th><th className="n">Agrément</th><th className="n">Caisses</th><th>Tournée</th><th className="n">Arrivée chauffeur</th><th>Contrôle</th></tr></thead>
        <tbody>
          {lignes.filter(({ p }) => voit(p.etablissementId)).map(({ p, c, place }) => {
            const t = c!.etab.tourneeId ? tourneeDe.get(c!.etab.tourneeId) : null;
            const st = etatClient(p.etablissementId);
            return (
              <tr key={p.id} className={st === "rouge" ? "allot-rouge" : undefined}>
                <td className="n"><strong>{p.numero}</strong></td>
                <td>{c!.etab.nom} <span className="muted">{c!.etab.type}</span></td>
                <td>{libellePlace(place)}</td>
                <td className="n">{c!.convives}{c!.estime && <span className="muted" title="Agrément non saisi : estimé d'après les commandes"> ~</span>}</td>
                <td className="n">{p.caisses}</td>
                <td>{t ? <span className="badge" style={{ background: t.couleur + "22", color: t.couleur }}>{t.nom}</span> : <span className="muted">—</span>}</td>
                <td className="n">{t?.heureArrivee ?? ""}</td>
                <td>{st === "rouge" ? <span className="badge rouge">{ctrl.nc.get(p.etablissementId)} NC · à contrôler</span> : st === "orange" ? <span className="badge orange">À recontrôler</span> : ctrl.nc.get(p.etablissementId) ? <span className="badge">{ctrl.nc.get(p.etablissementId)} NC</span> : null}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Allotissement {l.mode === "NUMERO" ? "au numéro" : "normal"}</h2>
          <p className="sous">
            {l.mode === "NUMERO" ? "Chaque client a une place fixe et un numéro sur les étagères : gros clients en bas, micro-crèches et petits clients en haut." : "Les caisses sont rangées par tournée, sans place fixe par client."}
            {l.parTournee && " Chaque tournée a son bloc d'étagères, les chauffeurs qui arrivent le plus tôt au plus près de la porte sectionnelle."}
          </p>
        </div>
        <div className="ligne no-print">
          <Link className="bouton second" href="/allotissement/local">Paramétrer le local</Link>
          <Link className="bouton second" href="/allotissement/ouverture">Placer une nouvelle ouverture</Link>
          <BoutonImprimer libelle="Imprimer le plan" />
        </div>
      </div>
      {sp.ok && MESSAGES[sp.ok] && <div className="ok">{MESSAGES[sp.ok]}</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {l.alertes.map((a) => <div key={a} className="alerte">{a}</div>)}

      {!etat.etageres.length ? (
        <div className="carte">
          <h3>Commencez par décrire le local</h3>
          <p>Indiquez ses dimensions, la porte sectionnelle, l&apos;accès à la production et l&apos;accès à la plonge, puis le format des étagères. L&apos;application calcule l&apos;implantation des étagères et la place de chaque client.</p>
          <Link className="bouton" href="/allotissement/local">Paramétrer le local</Link>
        </div>
      ) : (
        <>
          <div className="grille" style={{ marginBottom: 16 }}>
            <div className="carte"><div className="stat">{etat.etageres.length}</div><div className="stat-titre">étagères de {l.etagereNiveaux} niveaux ({cfg.longueur} × {cfg.largeur} m)</div></div>
            <div className="carte"><div className="stat">{capacite ? Math.round((occupees / capacite) * 100) : 0} %</div><div className="stat-titre">{occupees} caisses placées sur {capacite} places</div></div>
            <div className="carte"><div className="stat">{lignes.filter(({ p }) => voit(p.etablissementId)).length}</div><div className="stat-titre">clients placés{nonPlaces.length ? `, ${nonPlaces.length} sans place` : ""}</div></div>
            <div className="carte"><div className="stat" style={aControler ? { color: "var(--rouge)" } : undefined}>{aControler}</div><div className="stat-titre"><Link href="/allotissement/controle">client(s) à contrôler en fin d&apos;allotissement</Link></div></div>
          </div>

          {nonPlaces.length > 0 && (
            <div className="alerte">
              <div><strong>{nonPlaces.length} client(s) sans place :</strong> {nonPlaces.slice(0, 12).map((c, i) => <span key={c.allot.id}>{i ? ", " : ""}<Link href={`/allotissement/ouverture?client=${c.allot.id}`}>{c.etab.nom}</Link> ({c.allot.caisses} c.)</span>)}{nonPlaces.length > 12 && "…"}. Cliquez sur un client pour lui trouver une place.</div>
            </div>
          )}

          <Allot3D
            local={{ longueur: cfg.longueur, largeur: cfg.largeur, hauteur: cfg.hauteur }}
            hauteurEtagere={l.etagereHauteur}
            etageres={etat.etageres.map((e) => ({ ...e, zoneCouleur: zoneDe.get(e.numero)?.couleur ?? null, zoneNom: zoneDe.get(e.numero)?.nom ?? null }))}
            blocs={blocs}
            ouvertures={cfg.ouvertures.map((o) => ({ ...o, couleur: OUVERTURES[o.type].couleur, libelle: OUVERTURES[o.type].libelle.split(" (")[0], degagement: degagement(o, cfg) }))}
            surligne={sp.client ? Number(sp.client) : null}
          />
          <div className="allot-legende">
            {tournees.map((t) => <span key={t.id}><i style={{ background: t.couleur }} />{t.nom} · chauffeur {t.heureArrivee}</span>)}
            <span><i style={{ background: "#475569" }} />Sans tournée</span>
            <span><i style={{ background: "#dc2626" }} />{l.seuilNc} NC au chargement ou plus : à contrôler</span>
            {l.controleClients && <span><i style={{ background: "#f59e0b" }} />Client à recontrôler</span>}
            {visibles && <span><i style={{ background: "#94a3b8" }} />Clients d&apos;autres codes</span>}
          </div>

          <Onglets onglets={[
            { id: "etageres", titre: "Plan par étagère", contenu: planParEtagere },
            { id: "numeros", titre: l.mode === "NUMERO" ? "Liste au numéro" : "Liste des clients", badge: lignes.filter(({ p }) => voit(p.etablissementId)).length, contenu: liste },
          ]} />

          {(
            <form action={recalculerTout} className="carte no-print">
              <h3>Recalculer</h3>
              <p className="muted">La répartition complète replace tous les clients (les numéros changent). Pour une nouvelle ouverture, préférez « Placer une nouvelle ouverture », qui ne bouge qu&apos;un client au plus.</p>
              <div className="ligne">
                <div className="coches"><label><input type="checkbox" name="etageres" value="1" /> Recalculer aussi l&apos;implantation des étagères</label></div>
                <button className="second">Recalculer la répartition</button>
              </div>
              {l.calculeLe && <p className="muted">Dernier calcul : {l.calculeLe.toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</p>}
            </form>
          )}
        </>
      )}
    </>
  );
}

type Ligne = { p: { id: number; etablissementId: number; numero: number; caisses: number }; c: { etab: { nom: string; tourneeId: number | null } } | undefined; place: { etagere: number; cellules: Cellule[] } };
function CarteEtagere({ e, lignes, z, voit, etatClient, tourneeDe }: {
  e: { numero: number; niveaux: number; capacite: number; zone: string }; lignes: Ligne[]; z?: { nom: string; couleur: string };
  voit: (id: number) => boolean; etatClient: (id: number) => Bloc3D["etat"]; tourneeDe: Map<number, { couleur: string }>;
}) {
        const grille: (Ligne | null)[][] = Array.from({ length: e.niveaux }, () => Array(e.capacite).fill(null));
        for (const x of lignes) for (const ce of x.place.cellules) if ((ce.etagere ?? x.place.etagere) === e.numero) for (let i = 0; i < ce.nb; i++) grille[ce.niveau - 1][ce.debut + i] = x;
        return (
          <div key={e.numero} className="allot-etagere" style={z ? { borderTop: `4px solid ${z.couleur}` } : undefined}>
            <h4><span>E{e.numero}</span><span className="muted">{z ? z.nom : e.zone}</span></h4>
            {[...grille].reverse().map((niv, k) => {
              const n = e.niveaux - k;
              const cases: { x: Ligne | null; nb: number }[] = [];
              for (const x of niv) { const der = cases[cases.length - 1]; if (der && der.x && x && der.x.p.id === x.p.id) der.nb++; else cases.push({ x, nb: 1 }); }
              return (
                <div key={n} className="allot-niveau" style={{ gridTemplateColumns: cases.map((c) => `${c.nb}fr`).join(" ") }} title={`Niveau ${n}`}>
                  {cases.map((c, i) => {
                    if (!c.x) return <div key={i} className="allot-case vide">N{n}</div>;
                    const id = c.x.p.etablissementId, vu = voit(id);
                    const t = c.x.c!.etab.tourneeId ? tourneeDe.get(c.x.c!.etab.tourneeId) : null;
                    const st = etatClient(id);
                    return <div key={i} className={`allot-case${vu && st === "rouge" ? " rouge" : ""}`} style={{ background: !vu ? "#94a3b8" : st === "orange" ? "#f59e0b" : (t?.couleur ?? "#475569") }} title={vu ? `${c.x.c!.etab.nom} · ${c.x.p.caisses} caisse(s)` : "Autre client"}><strong>{c.x.p.numero}</strong> {vu ? c.x.c!.etab.nom : ""}</div>;
                  })}
                </div>
              );
            })}
          </div>
        );
}
