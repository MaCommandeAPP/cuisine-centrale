import { MODULE_CUISINE, MODULES_GESTION } from "@/lib/modules";

export default function BadgesModules({ site }: { site: { accesCuisineCentrale: boolean; modules: string[] } }) {
  const tous = site.modules.length === MODULES_GESTION.length;
  return (
    <div className="badges-modules">
      {site.accesCuisineCentrale && <span className="badge bleu">{MODULE_CUISINE.libelle}</span>}
      {tous ? <span className="badge violet">Gestion complète</span> : MODULES_GESTION.filter((m) => site.modules.includes(m.cle)).map((m) => <span key={m.cle} className="badge gris">{m.libelle}</span>)}
      {!site.accesCuisineCentrale && site.modules.length === 0 && <span className="badge orange">aucun module</span>}
    </div>
  );
}
