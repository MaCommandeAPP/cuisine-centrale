import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerSiteGestion, SERVICES_GESTION, SERVICE_DU_REPAS } from "@/lib/gestion";
import { lignesDuService, MODES_FACTURATION } from "@/lib/repas";
import { enregistrerTarifsClient } from "@/lib/actions-gestion";

export const dynamic = "force-dynamic";
const nombre = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
const saisie = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

export default async function Page({ params, searchParams }: { params: Promise<{ site: string; etab: string }>; searchParams: Promise<{ ok?: string; erreur?: string }> }) {
  const { site: id, etab } = await params;
  const { site } = await exigerSiteGestion(Number(id) || 0, "prix_clients");
  const sp = await searchParams;
  const client = await db.etablissement.findFirst({ where: { id: Number(etab) || 0, cuisineId: site.id }, include: { tarifs: true, convives: { select: { typeConviveId: true } } } });
  if (!client) redirect(`/gestion/${site.id}/clients`);
  const [generaux, tva, types, commandes, repasCommandes, gouters] = await Promise.all([
    db.tarifRepas.findMany({ where: { siteId: site.id } }),
    db.tauxTva.findMany({ where: { actif: true }, orderBy: { taux: "asc" } }),
    db.typeConvive.findMany({ orderBy: { ordre: "asc" } }),
    db.ligneCommande.findMany({ where: { commande: { etablissementId: client.id, factureId: null } }, distinct: ["typeConviveId"], select: { typeConviveId: true } }),
    db.commande.findMany({ where: { etablissementId: client.id, factureId: null }, distinct: ["repas"], select: { repas: true } }),
    db.ligneCommande.count({ where: { recette: { composante: "Goûter" }, commande: { etablissementId: client.id, factureId: null } } }),
  ]);
  // Convives du client, plus ceux déjà tarifés ou commandés et pas encore facturés ; à défaut, tous
  const siens = types.filter((t) => client.convives.some((c) => c.typeConviveId === t.id) || commandes.some((c) => c.typeConviveId === t.id) || client.tarifs.some((x) => x.convive === t.nom));
  const convives = (siens.length ? siens : types.filter((t) => t.actif)).map((t) => t.nom);
  // Services servis par la gestion, plus ceux déjà commandés par le client
  const servicesCommandes = repasCommandes.map((c) => SERVICE_DU_REPAS[c.repas]);
  const services = SERVICES_GESTION.filter((s) => site.services.includes(s) || servicesCommandes.includes(s));
  // Seuls le midi, le soir et le goûter se commandent dans l'application
  const sansCommande = services.filter((s) => s === "Petit-déjeuner" || s === "Collation");
  const general = (s: string, c: string) => generaux.find((t) => t.service === s && t.convive === c);
  const tauxDe = (c: string) => (client.tarifs.find((t) => t.convive === c) ?? generaux.find((t) => t.convive === c))?.tauxTva ?? (/école|scolaire/i.test(client.type) ? 5.5 : 10);
  const taux = [...new Set([...tva.map((x) => x.taux), ...convives.map(tauxDe)])].sort((a, b) => a - b);
  const servis = [...services, ...(gouters && !services.includes("Goûter") ? ["Goûter"] : [])];
  const groupes = (mode: string) => servis.map((service) => { const elements = lignesDuService(mode, service); return { titre: elements.length > 1 ? service : null, elements }; });
  const grille = (mode: string, titre: string, groupes: { titre: string | null; elements: string[] }[]) => (
    <div className={`tableau grille-${mode.toLowerCase()}`}><table className="table-gestion">
      <thead><tr><th>{titre}</th>{convives.map((c) => <th key={c} className="n">{c}</th>)}</tr></thead>
      <tbody>{groupes.flatMap((g) => [
        ...(g.titre ? [<tr key={g.titre} className="groupe-service"><td colSpan={convives.length + 1}><strong>{g.titre}</strong></td></tr>] : []),
        ...g.elements.map((e) => (
        <tr key={e}><td>{g.titre ? e.split(" · ")[1] : <strong>{e}</strong>}</td>{convives.map((c) => (
          <td key={c} className="n"><input name={`prix|${mode}|${e}|${c}`} inputMode="decimal" className="petit" aria-label={`Prix ${e} ${c}`}
            defaultValue={saisie(client.tarifs.find((t) => t.mode === mode && t.element === e && t.convive === c)?.prixHT)}
            placeholder={mode === "REPAS" ? saisie(general(e, c)?.prixHT) : ""} /></td>
        ))}</tr>
      ))])}</tbody>
    </table></div>
  );
  return (
    <>
      <Link href={`/gestion/${site.id}/clients`}>← Clients</Link>
      <h2>{client.nom}</h2>
      <p className="sous">Prix de vente HT en euros, par type de convive. Ils servent aux factures à venir de ce client ; une facture déjà émise ne change pas.</p>
      {sp.ok && <div className="ok">Prix enregistrés. Si un brouillon de facture existe déjà, mettez-le à jour dans <Link href={`/gestion/${site.id}/factures#clients-livres`}>Factures</Link>.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      <form action={enregistrerTarifsClient} className="carte formulaire prix-client">
        <input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="etablissementId" value={client.id} />
        {convives.map((c) => <input key={c} type="hidden" name="convive" value={c} />)}
        <h3 style={{ margin: 0 }}>Comment facturer ce client ?</h3>
        <div className="ligne">
          {MODES_FACTURATION.map((m) => <label key={m.code} className="ligne"><input type="radio" name="facturation" value={m.code} defaultChecked={client.facturation === m.code} /> <span><strong>{m.libelle}</strong> <span className="muted">({m.detail})</span></span></label>)}
        </div>
        {grille("REPAS", "Prix par repas", [{ titre: null, elements: services }])}
        <p className="muted grille-repas" style={{ margin: 0 }}>Une case vide reprend le tarif général, affiché en gris quand il existe.{services.includes("Goûter") && " Sans prix de goûter, le goûter reste compris dans le déjeuner."}</p>
        {grille("NOMBRE", "Prix selon le nombre d'éléments", groupes("NOMBRE"))}
        <p className="muted grille-nombre" style={{ margin: 0 }}>Le nombre d&apos;éléments vient de la commande : 10 purées et 6 compotes font 6 repas à 2 éléments et 4 repas à 1 élément. Un légume et un féculent comptent pour deux ; le pain ne compte pas. Laissez vides les formules que ce client ne prend pas.</p>
        {grille("ELEMENT", "Prix par élément", groupes("ELEMENT"))}
        <p className="muted grille-element" style={{ margin: 0 }}>Chaque portion commandée est facturée à ce prix. Mettez 0 pour un élément offert : une case vide bloque la facture si l&apos;élément est commandé. Deux garnitures servies ensemble comptent une fois.</p>
        <p className="muted" style={{ margin: 0 }}>Les services proposés sont ceux de la gestion ; ils se choisissent dans <Link href={`/gestion/${site.id}/reglages`}>Réglages du site</Link>.{sansCommande.length > 0 && ` ${sansCommande.join(" et ")} : le prix est enregistré, mais ce service ne se commande pas encore dans l'application ; ajoutez-le à la main sur la facture.`}</p>
        <div className="ligne">
          {convives.map((c) => <label key={c} className="champ">TVA {c}<select name={`tva|${c}`} defaultValue={String(tauxDe(c))}>{taux.map((x) => <option key={x} value={x}>{nombre(x)} %</option>)}</select></label>)}
        </div>
        <button>Enregistrer les prix</button>
      </form>
    </>
  );
}
