import Link from "next/link";
import { db } from "@/lib/db";
import { exigerDroit } from "@/lib/auth";
import ImportMercuriale from "@/components/ImportMercuriale";

export const dynamic = "force-dynamic";

// Import d'un tarif fournisseur (Excel ou CSV) dans le catalogue produits et la mercuriale
export default async function Page() {
  await exigerDroit("referentiels");
  const fournisseurs = await db.fournisseur.findMany({ orderBy: { nom: "asc" }, select: { id: true, nom: true } });
  return (
    <>
      <div className="entete-page">
        <div><h2>Importer une mercuriale</h2><p className="sous">Mettez à jour les prix (et créez les nouveaux produits) à partir du tarif envoyé par le fournisseur, sans tout ressaisir. Rien n&apos;est modifié avant l&apos;aperçu et votre validation.</p></div>
        <Link className="bouton second" href="/commandes-fournisseurs/mercuriale">← Mercuriale</Link>
      </div>
      <ImportMercuriale fournisseurs={fournisseurs} />
    </>
  );
}
