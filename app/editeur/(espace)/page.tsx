import Link from "next/link";
import { headers } from "next/headers";
import { compteEditeur } from "@/lib/editeur";
import { listerSocietes, adresseSociete, hoteRequete } from "@/lib/societes";
import { statsSociete } from "@/lib/editeur-stats";
import { domainePrincipal } from "@/lib/hote";
import { MODULES_VENDABLES } from "@/lib/modules-vendus";

export const dynamic = "force-dynamic";

const jour = (d: Date | null) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");

export default async function Page() {
  const societes = await listerSocietes(true);
  const stats = await Promise.all(societes.map(statsSociete));
  const h = await headers();
  const hote = await hoteRequete();
  const proto = h.get("x-forwarded-proto") ?? (hote?.includes("localhost") ? "http" : "https");
  const aujourdhui = new Date(new Date().toDateString());
  return (
    <>
      <div className="ligne" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h2>Sociétés clientes</h2>
          <p className="sous">Chaque société a sa base de données et son adresse (<code>identifiant.{domainePrincipal()}</code>). Elle ne voit que ses propres données.</p>
        </div>
        <Link href="/editeur/nouvelle" className="bouton">+ Nouvelle société</Link>
      </div>
      {!(await compteEditeur())?.secretCode && <div className="carte"><p><strong>Protégez votre accès.</strong> <Link href="/editeur/securite">Activez le code sur votre téléphone</Link> : un mot de passe volé ne suffira plus.</p></div>}
      {societes.length === 0 ? (
        <div className="carte"><p>Aucune société pour l&apos;instant. <Link href="/editeur/nouvelle">Créez la première</Link> : sa base vierge est prête en quelques secondes et vous obtenez le lien à envoyer à son administrateur.</p></div>
      ) : (
        <div className="tableau">
          <table>
            <thead><tr><th>Société</th><th>Adresse</th><th>Accès</th><th>Modules vendus</th><th>Fin d&apos;abonnement</th><th>Comptes</th><th>Codes de gestion</th><th>Clients livrés</th><th>Dernière connexion</th></tr></thead>
            <tbody>
              {societes.map((s, i) => {
                const st = stats[i];
                const echu = s.finAbonnement && new Date(s.finAbonnement) < aujourdhui;
                const url = adresseSociete(s, hote, proto);
                return (
                  <tr key={s.id}>
                    <td><Link href={`/editeur/societes/${s.id}`}><strong>{s.nom}</strong></Link>{s.contactNom && <div className="muted">{s.contactNom}</div>}</td>
                    <td><a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, "")}</a></td>
                    <td>{s.statut === "ACTIVE" ? <span className="badge vert">Actif</span> : <span className="badge rouge">Suspendu</span>}</td>
                    <td className="petit-texte">{s.modules ? MODULES_VENDABLES.filter((m) => s.modules!.includes(m.cle)).map((m) => m.libelle).join(", ") || "aucun" : "tous"}</td>
                    <td>{jour(s.finAbonnement)} {echu && <span className="badge orange">échu</span>}</td>
                    <td>{st ? st.comptes : <span className="badge rouge">base injoignable</span>}</td>
                    <td>{st ? `${st.codes}${st.cuisines ? ` (dont ${st.cuisines} cuisine${st.cuisines > 1 ? "s" : ""} centrale${st.cuisines > 1 ? "s" : ""})` : ""}` : "—"}</td>
                    <td>{st?.clients ?? "—"}</td>
                    <td>{jour(st?.derniereConnexion ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
