import Link from "next/link";
import { notFound } from "next/navigation";
import { exigerDroit } from "@/lib/auth";
import { filtreClients, filtreCuisine } from "@/lib/contexte";
import { db } from "@/lib/db";
import { enregistrerTournee } from "@/lib/actions-livraisons";
import ListeOrdonnable from "@/components/ListeOrdonnable";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const u = await exigerDroit("livraisons");
  const fClients = await filtreClients(u); // seulement les clients de ses codes de gestion
  const { id } = await params;
  const sp = await searchParams;
  const fCuisine = await filtreCuisine(u);
  const t = await db.tournee.findFirst({ where: { id: Number(id) || 0, ...fCuisine }, include: { etablissements: { where: { ...fClients, actif: true }, orderBy: { ordreTournee: "asc" } } } });
  if (!t) notFound();
  const [chauffeurs, vehicules, tous] = await Promise.all([
    db.chauffeur.findMany({ where: { actif: true, ...fCuisine }, orderBy: { nom: "asc" } }),
    db.vehicule.findMany({ where: { actif: true, ...fCuisine }, orderBy: { nom: "asc" } }),
    db.etablissement.findMany({ where: { ...fClients, actif: true }, include: { tournee: true }, orderBy: { nom: "asc" } }),
  ]);
  const vue = (e: { id: number; nom: string; type: string; adresse: string | null }) => ({ id: e.id, nom: e.nom, type: e.type, adresse: e.adresse });
  return (
    <>
      <p><Link href="/admin/tournees">← Tournées</Link></p>
      <h2 className="titre-tournee" style={{ "--couleur": t.couleur } as React.CSSProperties}>{t.nom}</h2>
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <div className="deux-colonnes">
        <div className="carte">
          <h3>Ordre de passage</h3>
          <p className="muted">Glissez les lignes pour changer l'ordre. Chaque modification est enregistrée immédiatement et s'applique aux plans de livraison à venir.</p>
          <ListeOrdonnable tourneeId={t.id} initiale={t.etablissements.map(vue)} disponibles={tous.filter((e) => e.tourneeId !== t.id).map((e) => ({ ...vue(e), tournee: e.tournee?.nom ?? null }))} />
        </div>
        <form action={enregistrerTournee} className="carte formulaire">
          <h3>Réglages</h3>
          <input type="hidden" name="id" value={t.id} />
          <label className="champ">Nom<input name="nom" defaultValue={t.nom} required /></label>
          <label className="champ">Couleur<input name="couleur" type="color" defaultValue={t.couleur} /></label>
          <label className="champ">Heure de départ<input name="heureDepart" type="time" defaultValue={t.heureDepart} /></label>
          <label className="champ">Temps de trajet moyen entre deux arrêts (min)<input name="dureeTrajet" type="number" min="0" defaultValue={t.dureeTrajet} className="petit" /></label>
          <label className="champ">Durée d'un arrêt (min)<input name="dureeArret" type="number" min="0" defaultValue={t.dureeArret} className="petit" /></label>
          <label className="champ">Chauffeur habituel<select name="chauffeurId" defaultValue={t.chauffeurId ?? ""}><option value="">—</option>{chauffeurs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
          <label className="champ">Véhicule habituel<select name="vehiculeId" defaultValue={t.vehiculeId ?? ""}><option value="">—</option>{vehicules.map((v) => <option key={v.id} value={v.id}>{v.nom} ({v.immatriculation})</option>)}</select></label>
          <label className="coche"><input type="checkbox" name="sansPeage" defaultChecked={t.sansPeage} /> Itinéraire sans péage</label>
          <label className="coche"><input type="checkbox" name="actif" defaultChecked={t.actif} /> Tournée active</label>
          <button>Enregistrer</button>
        </form>
      </div>
    </>
  );
}
