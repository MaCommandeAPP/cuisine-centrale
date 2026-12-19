import { exigerEspaceHaccp, parametresHaccp, TYPES_EQUIPEMENT, FREQUENCES } from "@/lib/haccp";
import { enregistrerParametresHaccp, enregistrerEquipement, enregistrerTache } from "@/lib/actions-haccp";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ ok?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  const p = await parametresHaccp(ctx.espace);
  const [equipements, taches] = await Promise.all([
    db.haccpEquipement.findMany({ where: { espace: ctx.espace }, orderBy: [{ actif: "desc" }, { ordre: "asc" }] }),
    db.haccpTache.findMany({ where: { espace: ctx.espace }, orderBy: [{ actif: "desc" }, { zone: "asc" }, { ordre: "asc" }] }),
  ]);
  const b = `/haccp/${ctx.espace}`;
  const cache = (_?: string) => <><input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="retour" value={`${b}/parametres`} /></>;
  const n = (name: string, label: string, v: number, unite: string) => (
    <label className="champ">{label}<span style={{ display: "flex", alignItems: "center", gap: 4 }}><input name={name} defaultValue={v} inputMode="decimal" style={{ width: 80 }} /> {unite}</span></label>
  );
  const zones = [...new Set([...p.zonesNettoyage, ...taches.map((t) => t.zone)])];
  return (
    <>
      <h2>Paramétrage HACCP</h2>
      <p className="sous">Tout est réglable pour {ctx.nom} : seuils de température, durées, listes de contrôle, enceintes à surveiller et plan de nettoyage. Les valeurs proposées par défaut suivent la réglementation française (arrêté du 21 décembre 2009) et le GBPH restauration collective.</p>
      {sp.ok && <div className="ok">Paramétrage enregistré.</div>}

      <form action={enregistrerParametresHaccp} className="carte">
        {cache("")}
        <h3 style={{ marginTop: 0 }}>Seuils et durées</h3>
        <div className="form-compact">
          {n("tReceptionFrais", "Réception produits frais ≤", p.tReceptionFrais, "°C")}
          {n("tReceptionSurgele", "Réception surgelés ≤", p.tReceptionSurgele, "°C")}
          {n("tCuissonMin", "Cuisson à cœur ≥", p.tCuissonMin, "°C")}
          {n("tRefroidDebut", "Refroidissement de", p.tRefroidDebut, "°C")}
          {n("tRefroidFin", "à moins de", p.tRefroidFin, "°C")}
          {n("dureeRefroidMax", "en moins de", p.dureeRefroidMax, "min")}
          {n("tRemiseMin", "Remise en température ≥", p.tRemiseMin, "°C")}
          {n("dureeRemiseMax", "en moins de", p.dureeRemiseMax, "min")}
          {n("tMaintienChaudMin", "Maintien au chaud ≥", p.tMaintienChaudMin, "°C")}
          {ctx.cuisine && n("tLivraisonMax", "Livraison (liaison froide) ≤", p.tLivraisonMax, "°C")}
          {n("joursPlatTemoin", "Conservation des plats témoins", p.joursPlatTemoin, "jours")}
          {n("alerteDlcJours", "Alerte DLC", p.alerteDlcJours, "jours avant")}
          {n("tauxHuileMax", "Huile de friture ≤", p.tauxHuileMax, "% polaires")}
        </div>
        <div className="grille-2" style={{ marginTop: 12 }}>
          <label className="champ">Points vérifiés à la réception (un par ligne)<textarea name="pointsReception" rows={6} defaultValue={p.pointsReception.join("\n")} /></label>
          <label className="champ">Types de contrôles périodiques (un par ligne)<textarea name="typesControles" rows={6} defaultValue={p.typesControles.join("\n")} /></label>
          <label className="champ">Zones du plan de nettoyage (une par ligne)<textarea name="zonesNettoyage" rows={6} defaultValue={p.zonesNettoyage.join("\n")} /></label>
        </div>
        <button>Enregistrer les paramètres</button>
      </form>

      <h3 id="equipements">Enceintes et équipements surveillés</h3>
      <div className="tableau"><table className="table-haccp">
        <thead><tr><th>Nom</th><th>Type</th><th>T° min</th><th>T° max</th><th>Relevés / jour</th><th>Actif</th><th></th></tr></thead>
        <tbody>
          {equipements.map((e) => (
            <tr key={e.id} className={e.actif ? "" : "muted"}>
              <td colSpan={7}>
                <form action={enregistrerEquipement} className="form-compact">
                  {cache("")}<input type="hidden" name="id" value={e.id} />
                  <input name="nom" defaultValue={e.nom} required style={{ flex: 2 }} aria-label="Nom" />
                  <select name="type" defaultValue={e.type} aria-label="Type">{Object.entries(TYPES_EQUIPEMENT).map(([k, v]) => <option key={k} value={k}>{v.libelle}</option>)}</select>
                  <input name="tMin" defaultValue={e.tMin ?? ""} inputMode="decimal" style={{ width: 70 }} aria-label="T° min" />
                  <input name="tMax" defaultValue={e.tMax ?? ""} inputMode="decimal" style={{ width: 70 }} aria-label="T° max" />
                  <input name="relevesParJour" defaultValue={e.relevesParJour} inputMode="numeric" style={{ width: 60 }} aria-label="Relevés par jour" />
                  <label className="case"><input type="checkbox" name="actif" defaultChecked={e.actif} /> actif</label>
                  <button className="second petit-bouton">Enregistrer</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <form action={enregistrerEquipement} className="carte form-compact">
        {cache("")}
        <label className="champ" style={{ flex: 2 }}>Nouvel équipement<input name="nom" required placeholder="ex. Chambre froide BOF" /></label>
        <label className="champ">Type<select name="type">{Object.entries(TYPES_EQUIPEMENT).map(([k, v]) => <option key={k} value={k}>{v.libelle}</option>)}</select></label>
        <label className="champ">T° min<input name="tMin" inputMode="decimal" style={{ width: 70 }} placeholder="auto" /></label>
        <label className="champ">T° max<input name="tMax" inputMode="decimal" style={{ width: 70 }} placeholder="auto" /></label>
        <label className="champ">Relevés / jour<input name="relevesParJour" defaultValue={2} inputMode="numeric" style={{ width: 60 }} /></label>
        <button>Ajouter</button>
      </form>

      <h3 id="nettoyage">Plan de nettoyage et désinfection</h3>
      <div className="tableau"><table className="table-haccp">
        <tbody>
          {taches.map((t) => (
            <tr key={t.id} className={t.actif ? "" : "muted"}>
              <td>
                <form action={enregistrerTache} className="form-compact">
                  {cache("")}<input type="hidden" name="id" value={t.id} />
                  <select name="zone" defaultValue={t.zone} aria-label="Zone">{zones.map((z) => <option key={z}>{z}</option>)}</select>
                  <input name="element" defaultValue={t.element} required style={{ flex: 2 }} aria-label="Élément" />
                  <select name="frequence" defaultValue={t.frequence} aria-label="Fréquence">{Object.entries(FREQUENCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                  <input name="produit" defaultValue={t.produit ?? ""} placeholder="Produit" aria-label="Produit" />
                  <input name="methode" defaultValue={t.methode ?? ""} placeholder="Méthode" style={{ flex: 2 }} aria-label="Méthode" />
                  <label className="case"><input type="checkbox" name="actif" defaultChecked={t.actif} /> actif</label>
                  <button className="second petit-bouton">Enregistrer</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <form action={enregistrerTache} className="carte form-compact">
        {cache("")}
        <label className="champ">Zone<select name="zone">{zones.map((z) => <option key={z}>{z}</option>)}</select></label>
        <label className="champ" style={{ flex: 2 }}>Nouvel élément à nettoyer<input name="element" required placeholder="ex. Trancheuse" /></label>
        <label className="champ">Fréquence<select name="frequence">{Object.entries(FREQUENCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="champ">Produit<input name="produit" /></label>
        <label className="champ" style={{ flex: 2 }}>Méthode<input name="methode" /></label>
        <button>Ajouter</button>
      </form>
    </>
  );
}
