import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { lireParametres } from "@/lib/parametres";
import { enregistrerVehicule } from "@/lib/actions-livraisons";
import FormVehicule from "@/components/FormVehicule";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  await exigerRole("ADMIN", "CUISINE");
  const sp = await searchParams;
  const [vehicules, prm] = await Promise.all([
    db.vehicule.findMany({ orderBy: [{ actif: "desc" }, { nom: "asc" }], include: { _count: { select: { tournees: true } } } }),
    lireParametres(),
  ]);
  return (
    <>
      <h2>Véhicules</h2>
      <p className="sous">Choisissez un modèle courant (Renault Master, Iveco Daily, Ducato…) en configuration L/H pour préremplir les dimensions, ou saisissez les dimensions intérieures de la caisse. La capacité en conteneurs isothermes est calculée et sert à vérifier le chargement de chaque tournée. Les dimensions du catalogue sont indicatives : vérifiez-les sur la fiche de votre carrossier.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok && <div className="ok">Enregistré.</div>}
      <FormVehicule action={enregistrerVehicule} portionsParConteneur={prm.portionsParConteneur} />
      {vehicules.map((v) => (
        <FormVehicule key={v.id} v={v} action={enregistrerVehicule} portionsParConteneur={prm.portionsParConteneur}>
          <span className="muted">{v._count.tournees} tournée(s) type</span>
        </FormVehicule>
      ))}
    </>
  );
}
