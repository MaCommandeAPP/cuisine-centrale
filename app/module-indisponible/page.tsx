import Link from "next/link";
import { MODULES_VENDABLES } from "@/lib/modules-vendus";

// Module que la société n'a pas acheté (mode plusieurs sociétés)
export default async function Page({ searchParams }: { searchParams: Promise<{ module?: string }> }) {
  const { module } = await searchParams;
  const m = MODULES_VENDABLES.find((x) => x.cle === module);
  return (
    <div style={{ maxWidth: 560, margin: "12vh auto", padding: 24 }} className="carte">
      <h2>Module non inclus dans votre abonnement</h2>
      <p className="sous">{m ? <>Le module <strong>{m.libelle}</strong> n&apos;est pas ouvert pour votre entreprise.</> : "Ce module n'est pas ouvert pour votre entreprise."} Contactez votre éditeur pour l&apos;ajouter.</p>
      <Link href="/profil" className="bouton">Revenir à mon espace</Link>
    </div>
  );
}
