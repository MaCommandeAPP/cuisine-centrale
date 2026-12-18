import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerVehicule } from "@/lib/actions-livraisons";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  await exigerRole("ADMIN");
  const sp = await searchParams;
  const vehicules = await db.vehicule.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }], include: { _count: { select: { tournees: true } } } });
  const champs = (v?: (typeof vehicules)[number]) => (
    <>
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <label className="champ">Nom<input name="nom" defaultValue={v?.nom} placeholder="Camion 1" required /></label>
      <label className="champ">Immatriculation<input name="immatriculation" defaultValue={v?.immatriculation} placeholder="AB-123-CD" required className="moyen" /></label>
      <label className="champ">Type<select name="type" defaultValue={v?.type ?? "Frigorifique"}><option>Frigorifique</option><option>Isotherme</option><option>Autre</option></select></label>
      <label className="champ">Capacité (bacs)<input name="capacite" type="number" min="0" defaultValue={v?.capacite ?? ""} className="petit" /></label>
      {v && <label className="coche"><input type="checkbox" name="actif" defaultChecked={v.actif} /> Actif</label>}
    </>
  );
  return (
    <>
      <h2>Véhicules</h2>
      <p className="sous">Les véhicules sont affectés aux tournées. Le relevé de température du caisson est demandé au chauffeur à chaque départ.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok && <div className="ok">Enregistré.</div>}
      <form action={enregistrerVehicule} className="carte ligne">{champs()}<button>Ajouter</button></form>
      {vehicules.map((v) => (
        <form key={v.id} action={enregistrerVehicule} className={`carte ligne${v.actif ? "" : " inactif"}`}>
          {champs(v)}
          <span className="muted">{v._count.tournees} tournée(s) type</span>
          <button className="second">Enregistrer</button>
        </form>
      ))}
    </>
  );
}
