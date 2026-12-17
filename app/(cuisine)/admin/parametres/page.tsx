import { exigerRole } from "@/lib/auth";
import { lireParametres } from "@/lib/parametres";
import { enregistrerParametres } from "@/lib/actions";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await exigerRole("ADMIN");
  const { ok } = await searchParams;
  const p = await lireParametres();
  return (
    <>
      <h2>Paramètres de la cuisine</h2>
      <p className="sous">Ces informations apparaissent sur les étiquettes et les documents imprimés.</p>
      {ok && <div className="ok">Paramètres enregistrés.</div>}
      <form action={enregistrerParametres} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <label className="champ plein">Nom de la cuisine centrale<input name="nomCuisine" defaultValue={p.nomCuisine} required /></label>
        <label className="champ plein">Adresse<input name="adresse" defaultValue={p.adresse ?? ""} /></label>
        <label className="champ plein">Téléphone<input name="telephone" defaultValue={p.telephone ?? ""} /></label>
        <label className="champ plein">Numéro d'agrément sanitaire (estampille)<input name="numeroAgrement" defaultValue={p.numeroAgrement ?? ""} placeholder="FR 75.056.001 CE" /></label>
        <span className="muted" style={{ marginTop: -8 }}>Format habituel : FR, numéro du département, de la commune (INSEE) et de l'établissement, puis CE. Il s'affiche dans l'ovale sanitaire de chaque étiquette.</span>
        <label className="champ plein">Conditions de conservation<input name="conservation" defaultValue={p.conservation} /></label>
        <label className="champ plein">Mention libre en bas d'étiquette<input name="mentionEtiquette" defaultValue={p.mentionEtiquette ?? ""} placeholder="ex. À consommer après remise en température à cœur à 63 °C minimum" /></label>
        <div><button>Enregistrer</button></div>
      </form>
    </>
  );
}
