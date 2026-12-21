import { MODULES_VENDABLES } from "@/lib/modules-vendus";

// Espace éditeur : modules vendus à une société (elle ne pourra ouvrir que ceux-là sur ses codes de gestion)
export default function ChoixModulesVendus({ coches }: { coches: string[] | null }) {
  return (
    <fieldset className="coches modules-code">
      <legend>Modules vendus <span className="muted">(la société ne voit et n&apos;active que ceux-là)</span></legend>
      {MODULES_VENDABLES.map((m) => (
        <label key={m.cle} className="coche module">
          <input type="checkbox" name="modulesVendus" value={m.cle} defaultChecked={!coches || coches.includes(m.cle)} />
          <span><strong>{m.libelle}</strong><small>{m.detail}</small></span>
        </label>
      ))}
    </fieldset>
  );
}
