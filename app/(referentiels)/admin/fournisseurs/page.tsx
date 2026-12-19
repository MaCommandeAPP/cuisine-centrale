import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerFournisseur } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function Page() {
  await exigerRole("ADMIN", "CUISINE");
  const fournisseurs = await db.fournisseur.findMany({ orderBy: { nom: "asc" }, include: { _count: { select: { produits: true } } } });
  const champs = (f?: (typeof fournisseurs)[number]) => (
    <>
      <input type="hidden" name="id" value={f?.id ?? 0} />
      <label className="champ">Nom<input name="nom" defaultValue={f?.nom} required /></label>
      <label className="champ">Contact<input name="contact" defaultValue={f?.contact ?? ""} /></label>
      <label className="champ">E-mail<input name="email" type="email" defaultValue={f?.email ?? ""} /></label>
      <label className="champ">Téléphone<input name="telephone" defaultValue={f?.telephone ?? ""} /></label>
      <label className="champ">Délai (jours)<input name="delaiJours" type="number" defaultValue={f?.delaiJours ?? 2} className="petit" /></label>
    </>
  );
  return (
    <>
      <h2>Fournisseurs</h2>
      <p className="sous">Les besoins calculés dans le plan de production sont regroupés par fournisseur pour préparer les commandes d'achat.</p>
      <form action={enregistrerFournisseur} className="carte ligne">{champs()}<button>Ajouter</button></form>
      {fournisseurs.map((f) => (
        <form key={f.id} action={enregistrerFournisseur} className="carte ligne">
          {champs(f)}
          <span className="muted">{f._count.produits} produit(s)</span>
          <button className="second">Enregistrer</button>
        </form>
      ))}
    </>
  );
}
