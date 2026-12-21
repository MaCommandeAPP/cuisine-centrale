import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { lireFormats } from "@/lib/conditionnement";
import { initialiserContenants, GROUPES_CONTENANT } from "@/lib/conditionnements";
import { enregistrerContenant, supprimerContenant } from "@/lib/actions-conditionnements";
import OngletsCondi from "@/components/OngletsCondi";

export const dynamic = "force-dynamic";

const nb = (n: number | null) => (n === null ? "" : String(n));

// Mes conditionnements : les contenants de la cuisine et leurs poids (vide, minimum, maximum de produit)
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  await exigerDroit("production");
  await initialiserContenants();
  const sp = await searchParams;
  const [contenants, formats] = await Promise.all([
    db.contenant.findMany({ orderBy: [{ actif: "desc" }, { groupe: "asc" }, { ordre: "asc" }, { libelle: "asc" }], include: { _count: { select: { modeles: true } } } }),
    lireFormats(),
  ]);
  const gns = formats.filter((f) => f.actif).flatMap((f) => f.profondeurs.map((p) => ({ v: `${f.id}|${p}`, l: `GN ${f.code} · ${p} mm` })));
  const ligne = (c?: (typeof contenants)[number]) => {
    const id = c ? `c${c.id}` : "nouveau";
    return (
      <tr key={id} className={c && !c.actif ? "inactif" : ""}>
        <td><select name="groupe" form={id} defaultValue={c?.groupe ?? "GN"}>{GROUPES_CONTENANT.map((g) => <option key={g}>{g}</option>)}</select></td>
        <td><input name="libelle" form={id} defaultValue={c?.libelle ?? ""} placeholder="ex. GN 1/2." required /></td>
        <td><input name="libelleSite" form={id} defaultValue={c?.libelleSite ?? ""} placeholder="ex. GN 1/2" /></td>
        <td><select name="gn" form={id} defaultValue={c?.formatId ? `${c.formatId}|${c.profondeur ?? ""}` : ""}><option value="">—</option>{gns.map((g) => <option key={g.v} value={g.v}>{g.l}</option>)}</select></td>
        <td className="c"><input type="checkbox" name="consigne" form={id} defaultChecked={c?.consigne ?? false} /></td>
        <td className="c"><input type="checkbox" name="recyclable" form={id} defaultChecked={c?.recyclable ?? false} /></td>
        <td className="c"><input type="checkbox" name="lavageClient" form={id} defaultChecked={c?.lavageClient ?? false} /></td>
        <td><select name="type" form={id} defaultValue={c && !c.collectif ? "individuel" : "collectif"}><option value="collectif">Collectif</option><option value="individuel">Individuel</option></select></td>
        <td><input name="poidsVide" form={id} defaultValue={nb(c?.poidsVide ?? null)} inputMode="decimal" className="court" /></td>
        <td><input name="poidsMin" form={id} defaultValue={nb(c?.poidsMin ?? null)} inputMode="decimal" className="court" /></td>
        <td><input name="poidsMax" form={id} defaultValue={nb(c?.poidsMax ?? null)} inputMode="decimal" className="court" /></td>
        <td className="c">{c ? <input type="checkbox" name="actif" form={id} defaultChecked={c.actif} /> : ""}</td>
        <td style={{ whiteSpace: "nowrap" }}>
          <form id={id} action={enregistrerContenant} style={{ display: "inline" }}>{c && <input type="hidden" name="id" value={c.id} />}<button className={c ? "second petit-bouton" : "petit-bouton"}>{c ? "Enregistrer" : "Ajouter"}</button></form>
          {c && c._count.modeles === 0 && <form action={supprimerContenant} style={{ display: "inline", marginLeft: 4 }}><input type="hidden" name="id" value={c.id} /><button className="lien-bouton danger" title="Supprimer">×</button></form>}
        </td>
      </tr>
    );
  };
  return (
    <>
      <h2>Conditionnement</h2>
      <OngletsCondi actif="/conditionnement/contenants" />
      {sp.ok && <div className="ok">Enregistré.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <p className="sous">Poids en grammes. Le poids maximum est le remplissage maximal du contenant : au-delà, le calcul passe au bac suivant. Un même bac peut avoir plusieurs variantes de remplissage (ex. « GN 1/2 » et « GN 1/2. »).</p>
      <div className="tableau tableau-condi">
        <table>
          <thead><tr><th>Groupe</th><th>Libellé</th><th>Libellé site</th><th>Bac GN</th><th className="c">Consigné</th><th className="c">Recyclable</th><th className="c">Lavage client</th><th>Type</th><th>Poids vide</th><th>Poids min.</th><th>Poids max.</th><th className="c">Actif</th><th></th></tr></thead>
          <tbody>
            {contenants.map((c) => ligne(c))}
            {ligne()}
          </tbody>
        </table>
      </div>
    </>
  );
}
