import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { societeParId, adresseSociete, clientPour, hoteRequete } from "@/lib/societes";
import { statsSociete } from "@/lib/editeur-stats";
import { modifierSociete, changerStatutSociete, nouveauLienAdministrateur, changerLogoSociete } from "@/lib/actions-editeur";
import BoutonCopier from "@/components/BoutonCopier";
import ChoixModulesVendus from "@/components/ChoixModulesVendus";

export const dynamic = "force-dynamic";

const jour = (d: Date | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");
const dateIso = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : "");

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ creee?: string; lien?: string; envoye?: string; ok?: string; statut?: string; erreur?: string }>;
}) {
  const s = await societeParId(Number((await params).id));
  if (!s) notFound();
  const sp = await searchParams;
  const h = await headers();
  const hote = await hoteRequete();
  const url = adresseSociete(s, hote, h.get("x-forwarded-proto") ?? (hote?.includes("localhost") ? "http" : "https"));
  const [stats, admins, prmLogo] = await Promise.all([
    statsSociete(s),
    clientPour(s.urlBase).utilisateur.findMany({ where: { role: "ADMIN" }, select: { nom: true, email: true, actif: true, motDePasse: true, derniereConnexion: true }, orderBy: { id: "asc" } }).catch(() => []),
    clientPour(s.urlBase).parametres.findUnique({ where: { id: 1 }, select: { logo: true, logoType: true } }).catch(() => null),
  ]);
  // L'espace éditeur n'a pas l'adresse de la société : le logo est affiché directement
  const logo = prmLogo?.logo && prmLogo.logoType ? `data:${prmLogo.logoType};base64,${Buffer.from(prmLogo.logo).toString("base64")}` : null;

  return (
    <>
      <p className="muted"><Link href="/editeur">← Sociétés</Link></p>
      <h2>{s.nom} {s.statut === "ACTIVE" ? <span className="badge vert">Actif</span> : <span className="badge rouge">Suspendu</span>}</h2>
      <p className="sous">Adresse : <a href={url} target="_blank" rel="noreferrer">{url}</a> · créée le {jour(s.creeLe)}</p>

      {sp.creee && <div className="ok">{sp.creee === "existante" ? "Société enregistrée : sa base existante a été mise à jour, ses données sont gardées." : "Société créée : sa base est prête et vierge."}</div>}
      {sp.ok && <div className="ok">{sp.ok === "logo" ? "Logo enregistré." : "Modifications enregistrées."}</div>}
      {sp.statut === "SUSPENDUE" && <div className="alerte">Accès suspendu : plus personne de cette société ne peut se connecter. Ses données sont conservées.</div>}
      {sp.statut === "ACTIVE" && <div className="ok">Accès rétabli.</div>}
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.lien && (
        <div className="carte" style={{ borderColor: "var(--accent)" }}>
          <p><strong>Lien d&apos;accès de l&apos;administrateur</strong> (valable 7 jours, une seule fois){sp.envoye ? " : envoyé par e-mail." : " : copiez-le et envoyez-le-lui."}</p>
          <div className="ligne"><code style={{ wordBreak: "break-all" }}>{sp.lien}</code> <BoutonCopier texte={sp.lien} /></div>
          <p className="muted petit-texte">Il choisit son mot de passe, puis se connecte à tout moment sur {url}/connexion. Un assistant « Premiers pas » le guide à la première connexion.</p>
        </div>
      )}

      <div className="carte">
        {stats
          ? <p>{stats.comptes} compte{stats.comptes > 1 ? "s" : ""} actif{stats.comptes > 1 ? "s" : ""} · {stats.codes} code{stats.codes > 1 ? "s" : ""} de gestion (dont {stats.cuisines} cuisine{stats.cuisines > 1 ? "s" : ""} centrale{stats.cuisines > 1 ? "s" : ""}) · {stats.clients} client{stats.clients > 1 ? "s" : ""} livré{stats.clients > 1 ? "s" : ""} · dernière connexion : {jour(stats.derniereConnexion)}</p>
          : <p className="erreur">Base injoignable. Vérifiez que PostgreSQL tourne et que la base existe.</p>}
      </div>

      <h3>Logo</h3>
      <div className="carte formulaire-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {logo ? <img src={logo} alt="Logo de la société" /> : <span className="muted">Aucun logo.</span>}
        <form action={changerLogoSociete} className="ligne" style={{ margin: 0 }}>
          <input type="hidden" name="id" value={s.id} />
          <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" required />
          <button className="second">{logo ? "Remplacer" : "Ajouter"}</button>
        </form>
        {logo && <form action={changerLogoSociete} style={{ margin: 0 }}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="retirer" value="1" /><button className="lien-bouton danger">Retirer</button></form>}
      </div>

      <h3>Ouvrir un module (pour tester)</h3>
      <div className="carte ligne">
        {[["/admin", "Administration"], ["/", "Cuisine centrale"], ["/allotissement", "Allotissement"], ["/conditionnement", "Conditionnement"], ["/haccp/cuisine", "HACCP"], ["/commandes-fournisseurs", "Commandes fournisseurs"], ["/chauffeur", "Espace chauffeur"], ["/client", "Site de commande des clients"]].map(([c, l]) => (
          <a key={c} href={`${url}${c}`} target="_blank" rel="noreferrer" className="bouton second">{l}</a>
        ))}
      </div>
      <p className="muted petit-texte">S&apos;ouvre dans un nouvel onglet, à l&apos;adresse de la société (connectez-vous avec un compte de la société).</p>

      <h3>Administrateurs de la société</h3>
      <div className="carte">
        {admins.length ? (
          <ul>{admins.map((a) => <li key={a.email}>{a.nom} ({a.email}) · {!a.actif ? "désactivé" : a.motDePasse ? `mot de passe choisi, dernière connexion ${jour(a.derniereConnexion)}` : "lien pas encore utilisé"}</li>)}</ul>
        ) : <p className="muted">Aucun administrateur.</p>}
        <form action={nouveauLienAdministrateur} className="ligne">
          <input type="hidden" name="id" value={s.id} />
          <label className="champ">Adresse e-mail<input name="email" type="email" required defaultValue={admins[0]?.email ?? s.contactEmail ?? ""} /></label>
          <label className="champ">Nom (nouveau compte)<input name="nom" defaultValue={s.contactNom ?? ""} /></label>
          {process.env.SMTP_URL && <label className="coche"><input type="checkbox" name="envoyer" defaultChecked /> Envoyer par e-mail</label>}
          <button className="second">Nouveau lien d&apos;accès</button>
        </form>
        <p className="muted petit-texte">Mot de passe oublié ou lien expiré : un nouveau lien annule le précédent. Une adresse inconnue crée un nouvel administrateur.</p>
      </div>

      <h3>Fiche et abonnement</h3>
      <form action={modifierSociete} className="carte" style={{ maxWidth: 760, display: "grid", gap: 14 }}>
        <input type="hidden" name="id" value={s.id} />
        <label className="champ plein">Nom de la société<input name="nom" defaultValue={s.nom} required /></label>
        <div className="ligne">
          <label className="champ">Contact<input name="contactNom" defaultValue={s.contactNom ?? ""} /></label>
          <label className="champ">E-mail<input name="contactEmail" type="email" defaultValue={s.contactEmail ?? ""} /></label>
          <label className="champ">Téléphone<input name="telephone" defaultValue={s.telephone ?? ""} /></label>
        </div>
        <div className="ligne">
          <label className="champ">Fin d&apos;abonnement<input name="finAbonnement" type="date" defaultValue={dateIso(s.finAbonnement)} /></label>
          <label className="champ">Domaine propre (facultatif)<input name="domaine" defaultValue={s.domaine ?? ""} placeholder="ex. commandes.dupont.fr" /></label>
        </div>
        <span className="muted" style={{ marginTop: -8 }}>Identifiant : <code>{s.identifiant}</code> (non modifiable). Un domaine propre doit pointer vers votre serveur.</span>
        <ChoixModulesVendus coches={s.modules} />
        <label className="coche"><input type="checkbox" name="reglagesEditeur" defaultChecked={s.reglagesEditeur} /> Peut utiliser mon serveur d&apos;e-mails et ma clé IA (fichier .env) tant qu&apos;elle n&apos;a pas les siens</label>
        <label className="champ plein">Notes<textarea name="notes" rows={3} defaultValue={s.notes ?? ""} /></label>
        <div><button>Enregistrer</button></div>
      </form>

      <h3>Accès</h3>
      <form action={changerStatutSociete} className="carte">
        <input type="hidden" name="id" value={s.id} />
        {s.statut === "ACTIVE" ? (
          <>
            <p>Suspendre l&apos;accès (impayé, fin de contrat) : plus personne de la société ne peut se connecter ni commander. Les données restent intactes et l&apos;accès se rétablit en un clic.</p>
            <input type="hidden" name="statut" value="SUSPENDUE" />
            <button className="danger">Suspendre l&apos;accès</button>
          </>
        ) : (
          <>
            <p>L&apos;accès est suspendu.</p>
            <input type="hidden" name="statut" value="ACTIVE" />
            <button>Rétablir l&apos;accès</button>
          </>
        )}
      </form>
    </>
  );
}
