import { db } from "@/lib/db";
import { exigerRole } from "@/lib/auth";
import { genererInvitation, supprimerUtilisateur } from "@/lib/actions-auth";
import { urlBase, smtpConfigure } from "@/lib/acces";
import { formatDateHeure } from "@/lib/dates";
import { MODULE_CUISINE, MODULES_GESTION } from "@/lib/modules";
import { FONCTIONS, libelleDroit, libelleFonction } from "@/lib/droits";
import Depliable from "@/components/siege/Depliable";
import FormUtilisateur from "@/components/FormUtilisateur";
import FiltreTableau from "@/components/FiltreTableau";
import BoutonCopier from "@/components/BoutonCopier";

export const dynamic = "force-dynamic";

const MODULES = [MODULE_CUISINE, ...MODULES_GESTION].map((m) => ({ cle: m.cle, libelle: m.libelle }));
const sansAccent = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
const LIB_ROLE: Record<string, string> = { ADMIN: "Administrateur", DIRECTEUR: "Directeur", CUISINE: "Cuisine centrale" };

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; ok?: string; invitation?: string; pour?: string; envoye?: string; supprime?: string; filtre?: string }> }) {
  const moi = await exigerRole("ADMIN");
  const { erreur, ok, invitation, pour, envoye, supprime, filtre } = await searchParams;
  const [utilisateurs, nbClients] = await Promise.all([
    db.utilisateur.findMany({
      where: { role: { in: ["ADMIN", "DIRECTEUR", "CUISINE"] } }, orderBy: [{ actif: "desc" }, { nom: "asc" }],
      include: { invitations: { where: { utiliseLe: null, expireLe: { gt: new Date() } }, orderBy: { creeLe: "desc" }, take: 1 }, sitesAttribues: { select: { id: true, code: true, nom: true }, orderBy: { code: "asc" } }, sitesDiriges: { select: { id: true, code: true, nom: true } } },
    }),
    db.utilisateur.count({ where: { role: "ETABLISSEMENT" } }),
  ]);
  const sites = await db.siteGestion.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true, nom: true, actif: true, modules: true } });
  const sitesDe = (u: (typeof utilisateurs)[number]) => [...new Map([...u.sitesAttribues, ...u.sitesDiriges].map((x) => [x.id, x])).values()].sort((a, b) => a.code.localeCompare(b.code));
  const base = await urlBase();
  const smtp = await smtpConfigure();
  const lien = invitation ? `${base}/invitation/${invitation}` : null;
  const filtres = [...FONCTIONS.filter((f) => utilisateurs.some((u) => u.fonction === f.cle)).map((f) => ({ valeur: f.cle, libelle: f.libelle })), { valeur: "attente", libelle: "Non activés" }, { valeur: "inactif", libelle: "Désactivés" }];
  return (
    <>
      <h2>Utilisateurs</h2>
      <p className="sous">Comptes de l&apos;équipe. Choisissez la fonction (contrôleur de gestion, chef de production, chef de cuisine, comptable, magasinier…), puis ajustez module par module : aucun accès, consultation ou modification. Attribuez-lui un ou plusieurs codes de gestion. Laissez le mot de passe vide pour obtenir un lien de connexion à remettre à la personne. Les clients se connectent par le lien de leur établissement ({nbClients} personne(s) côté clients).</p>
      {erreur && <div className="erreur">{erreur}</div>}
      {ok && <div className="ok">Compte enregistré.</div>}
      {supprime && <div className="ok">Compte de {supprime} supprimé.</div>}
      <Depliable id="nouveau" titre="+ Nouveau compte" ouvert={!utilisateurs.length || Boolean(erreur)}><FormUtilisateur modules={MODULES} smtp={smtp} sites={sites} vendus={moi.vendus ?? null} /></Depliable>
      <h3>Comptes ({utilisateurs.length})</h3>
      <FiltreTableau cible="liste-utilisateurs" filtres={filtres} initial={filtre} placeholder="Rechercher un nom, une adresse, une fonction…" />
      <div id="liste-utilisateurs">
        {utilisateurs.map((u) => {
          const fonction = libelleFonction(u.fonction) ?? LIB_ROLE[u.role];
          const enAttente = !u.motDePasse;
          const inv = u.invitations[0];
          const ouvert = pour === String(u.id);
          return (
            <div key={u.id} id={`compte-${u.id}`} className="carte compte" style={{ opacity: u.actif ? 1 : 0.6 }}
              data-texte={sansAccent(`${u.nom} ${u.email} ${fonction} ${u.secteur ?? ""} ${sitesDe(u).map((x) => `${x.code} ${x.nom}`).join(" ")}`)}
              data-filtre={[u.fonction ?? "", enAttente ? "attente" : "", u.actif ? "" : "inactif"].filter(Boolean).join(" ")}>
              <div className="compte-entete">
                <div>
                  <strong>{u.nom}</strong> <span className="badge">{fonction}</span>
                  {enAttente && <span className="badge badge-attente">Non activé</span>}
                  {!u.actif && <span className="badge">Désactivé</span>}
                  <div className="muted">{u.email}{u.secteur ? ` · secteur ${u.secteur}` : ""} · dernière connexion : {u.derniereConnexion ? formatDateHeure(u.derniereConnexion) : "jamais"}</div>
                  <div className="puces-droits">{u.droits.map((d) => <span key={d} className="puce-droit">{(d.startsWith("g:") && d !== "g:limite" ? "Gestion · " : "") + (libelleDroit(d) ?? d)}</span>)}</div>
                  {sitesDe(u).length > 0 && <div className="puces-droits">{sitesDe(u).map((x) => <span key={x.id} className="code-gestion" title={x.nom}>{x.code}</span>)}</div>}
                </div>
                {u.id !== moi.id && (
                  <form action={genererInvitation} className="ligne">
                    <input type="hidden" name="id" value={u.id} />
                    {smtp && <label className="coche"><input type="checkbox" name="envoyer" /> par e-mail</label>}
                    <button className="second">{enAttente ? "Générer le lien de connexion" : "Lien pour changer de mot de passe"}</button>
                  </form>
                )}
              </div>
              {ouvert && lien && (
                <div className="ok lien-invitation">
                  <div><strong>Lien de connexion de {u.nom}</strong>{envoye ? " (envoyé aussi par e-mail)" : ""} : à lui remettre. Valable 7 jours, une seule fois. Il choisit son mot de passe puis arrive dans son espace.</div>
                  <div className="ligne"><input readOnly value={lien} className="champ-lien" aria-label="Lien de connexion" /><BoutonCopier texte={lien} /></div>
                </div>
              )}
              {!ouvert && inv && <p className="muted" style={{ margin: "6px 0 0" }}>Un lien de connexion est en cours de validité jusqu&apos;au {formatDateHeure(inv.expireLe)}. Pour le revoir, générez-en un nouveau (l&apos;ancien est alors annulé).</p>}
              <details className="modifier-compte">
                <summary>Modifier la fonction et les droits</summary>
                <FormUtilisateur u={{ id: u.id, nom: u.nom, email: u.email, fonction: u.fonction, droits: u.droits, secteur: u.secteur, modulesAutorises: u.modulesAutorises, actif: u.actif, sites: sitesDe(u).map((x) => x.id) }} estMoi={u.id === moi.id} modules={MODULES} smtp={smtp} sites={sites} vendus={moi.vendus ?? null} />
              </details>
              {u.id !== moi.id && (
                <details className="supprimer-compte">
                  <summary>Supprimer ce compte</summary>
                  <form action={supprimerUtilisateur} className="ligne">
                    <input type="hidden" name="id" value={u.id} />
                    <span className="muted">Suppression définitive : {u.nom} ne pourra plus se connecter.{u.role === "DIRECTEUR" ? " Ses codes de gestion restent, sans directeur." : ""} Pour une absence temporaire, décochez plutôt « Compte actif ».</span>
                    <button className="danger">Confirmer la suppression</button>
                  </form>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
