import ChoixCuisine from "@/components/ChoixCuisine";
import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { filtreClients, filtreCuisine } from "@/lib/contexte";
import { db } from "@/lib/db";
import { enregistrerTournee } from "@/lib/actions-livraisons";
import { heurePrevue, heureAjoutee } from "@/lib/livraisons";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const u = await exigerDroit("livraisons");
  const sp = await searchParams;
  const fClients = await filtreClients(u); // seulement les clients de ses codes de gestion
  const [tournees, sansTournee] = await Promise.all([
    db.tournee.findMany({ where: await filtreCuisine(u), orderBy: [{ actif: "desc" }, { nom: "asc" }], include: { chauffeur: true, vehicule: true, etablissements: { where: { ...fClients, actif: true }, orderBy: { ordreTournee: "asc" } } } }),
    db.etablissement.findMany({ where: { ...fClients, actif: true, tourneeId: null }, orderBy: { nom: "asc" } }),
  ]);
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Tournées de livraison</h2>
          <p className="sous">Une tournée type fixe l'ordre de passage, l'heure de départ, le chauffeur et le véhicule habituels. Le plan de livraison de chaque jour en part, et reste modifiable.</p>
        </div>
        <div className="ligne"><Link className="bouton second" href="/admin/chauffeurs">Chauffeurs</Link><Link className="bouton second" href="/admin/vehicules">Véhicules</Link><Link className="bouton" href="/livraisons">Plan du jour</Link></div>
      </div>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sansTournee.length > 0 && <div className="alerte">{sansTournee.length} établissement(s) actif(s) sans tournée : {sansTournee.map((e) => e.nom).join(", ")}.</div>}
      <div className="grille-tournees">
        {tournees.map((t) => {
          const n = t.etablissements.length;
          const retour = n ? heureAjoutee(heurePrevue(t.heureDepart, n - 1, t.dureeTrajet, t.dureeArret), t.dureeArret + t.dureeTrajet) : t.heureDepart;
          return (
            <Link key={t.id} href={`/admin/tournees/${t.id}`} className={`carte carte-tournee${t.actif ? "" : " inactif"}`} style={{ "--couleur": t.couleur } as React.CSSProperties}>
              <div className="ct-tete"><strong>{t.nom}</strong>{!t.actif && <span className="badge gris">inactive</span>}</div>
              <div className="ct-horaire">{t.heureDepart} → {retour}</div>
              <div className="muted">{t.chauffeur?.nom ?? "Sans chauffeur"} · {t.vehicule?.nom ?? "sans véhicule"}</div>
              <ol className="ct-arrets">{t.etablissements.slice(0, 6).map((e) => <li key={e.id}>{e.nom}</li>)}{n > 6 && <li className="muted">et {n - 6} autre(s)</li>}</ol>
              {!n && <div className="muted">Aucun établissement</div>}
            </Link>
          );
        })}
      </div>
      <h3>Nouvelle tournée</h3>
      <form action={enregistrerTournee} className="carte ligne">
        <ChoixCuisine u={u} />
        <label className="champ">Nom<input name="nom" required placeholder="Tournée Nord" /></label>
        <label className="champ">Couleur<input name="couleur" type="color" defaultValue="#2563eb" /></label>
        <label className="champ">Départ<input name="heureDepart" type="time" defaultValue="07:00" /></label>
        <button>Créer</button>
      </form>
    </>
  );
}
