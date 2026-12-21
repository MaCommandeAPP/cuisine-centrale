import ChoixCuisine from "@/components/ChoixCuisine";
import { filtreCuisine } from "@/lib/contexte";
import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { genererQrChauffeur, enregistrerChauffeur } from "@/lib/actions-livraisons";
import Link from "next/link";
import { formatDateHeure } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string }> }) {
  const u = await exigerDroit("livraisons");
  const sp = await searchParams;
  const fCuisine = await filtreCuisine(u);
  const [chauffeurs, vehicules] = await Promise.all([
    db.chauffeur.findMany({ where: fCuisine, orderBy: [{ actif: "desc" }, { nom: "asc" }], include: { utilisateur: true, vehicule: true, _count: { select: { tournees: true } } } }),
    db.vehicule.findMany({ where: { actif: true, ...fCuisine }, orderBy: { nom: "asc" } }),
  ]);
  const champs = (c?: (typeof chauffeurs)[number]) => (
    <>
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label className="champ">Nom<input name="nom" defaultValue={c?.nom} required /></label>
      <label className="champ">Téléphone<input name="telephone" type="tel" defaultValue={c?.telephone ?? ""} className="moyen" /></label>
      <label className="champ">Permis<input name="permis" defaultValue={c?.permis ?? ""} placeholder="B, C…" className="petit" /></label>
      <label className="champ">Véhicule habituel<select name="vehiculeId" defaultValue={c?.vehiculeId ?? ""}><option value="">—</option>{vehicules.map((v) => <option key={v.id} value={v.id}>{v.nom}</option>)}</select></label>
      <label className="champ">E-mail de connexion<input name="email" type="email" defaultValue={c?.utilisateur?.actif && !c.utilisateur.email.endsWith("@qr.local") ? c.utilisateur.email : ""} placeholder="facultatif" /></label>
      <label className="champ">{c?.utilisateur ? "Nouveau mot de passe" : "Mot de passe provisoire"}<input name="motDePasse" type="password" autoComplete="new-password" placeholder={c?.utilisateur ? "inchangé" : "10 caractères min."} className="moyen" /></label>
      {c && <label className="coche"><input type="checkbox" name="actif" defaultChecked={c.actif} /> Actif</label>}
    </>
  );
  return (
    <>
      <h2>Chauffeurs</h2>
      <p className="sous">Le plus simple : donnez à chaque chauffeur son QR code. Il le scanne avec l&apos;appareil photo de son téléphone et arrive directement sur ses tournées, sans mot de passe. Il peut aussi se connecter avec une adresse e-mail et un mot de passe.</p>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.ok && <div className="ok">Enregistré.</div>}
      <form action={enregistrerChauffeur} className="carte ligne">{champs()}<ChoixCuisine u={u} /><label className="coche"><input type="checkbox" name="qr" defaultChecked /> Créer son QR code</label><button>Ajouter</button></form>
      {chauffeurs.map((c) => (
        <form key={c.id} action={enregistrerChauffeur} className={`carte ligne${c.actif ? "" : " inactif"}`}>
          {champs(c)}
          <span className="muted">
            {c.jetonAcces ? <span className="badge vert">QR code actif</span> : c.utilisateur?.actif ? <span className="badge vert">Accès téléphone</span> : <span className="badge gris">Sans accès</span>}
            {c.utilisateur?.derniereConnexion && <> · vu le {formatDateHeure(c.utilisateur.derniereConnexion)}</>}
          </span>
          <button className="second">Enregistrer</button>
          {c.jetonAcces
            ? <Link className="bouton second" href={`/admin/chauffeurs/${c.id}/qr`}>QR code téléphone</Link>
            : <button formAction={genererQrChauffeur} className="second">Créer le QR code</button>}
        </form>
      ))}
    </>
  );
}
