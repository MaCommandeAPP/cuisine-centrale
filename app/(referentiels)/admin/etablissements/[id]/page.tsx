import { exigerDroit } from "@/lib/auth";
import { db } from "@/lib/db";
import { enregistrerEtablissement, ajouterAccesEmail, retirerAccesEmail, regenererLien } from "@/lib/actions";
import { lienAcces, urlBase, smtpConfigure } from "@/lib/acces";
import BoutonCopier from "@/components/BoutonCopier";
import { JOURS, TYPES_ETABLISSEMENT } from "@/lib/constantes";
import { redirect } from "next/navigation";
import { codesClients, exigerClient, filtreCuisine } from "@/lib/contexte";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ cree?: string; acces?: string; nouveauLien?: string }> }) {
  const u = await exigerDroit("clients");
  const { id } = await params;
  const sp = await searchParams;
  if (id !== "nouveau") await exigerClient(u, Number(id));
  // Codes de gestion proposés pour le rattachement : ceux de la personne (tous pour l'administrateur)
  const codes = await codesClients(u);
  if (codes !== null && codes.length === 0) redirect("/admin/etablissements");
  const choixCodes = codes ?? await db.siteGestion.findMany({ where: { actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } });
  const e = id === "nouveau" ? null : await db.etablissement.findUnique({ where: { id: Number(id) }, include: { services: true, convives: true, acces: { orderBy: { email: "asc" } } } });
  const url = e ? `${await urlBase()}/acces/${await lienAcces(e.id)}` : "";
  const autresSites = e ? await db.accesEtablissement.groupBy({ by: ["email"], where: { email: { in: e.acces.map((a) => a.email) } }, _count: true }) : [];
  const convives = await db.typeConvive.findMany({ where: { actif: true }, orderBy: { ordre: "asc" } });
  // Cuisines centrales (codes de gestion « cuisine centrale ») qui peuvent livrer ce client
  const cuisines = await db.siteGestion.findMany({ where: { accesCuisineCentrale: true, actif: true }, orderBy: { code: "asc" }, select: { id: true, code: true, nom: true } });
  const choixCodesCuisine = new Set(choixCodes.map((c) => c.id));
  const cuisineDefaut = e ? e.cuisineId : (choixCodes.find((c) => cuisines.some((k) => k.id === c.id) && (codes === null || choixCodesCuisine.has(c.id)))?.id ?? (cuisines.length === 1 ? cuisines[0].id : null));
  // Tournées proposées : celles de la cuisine qui livre ce client (toutes si elle n'est pas encore choisie)
  const tournees = await db.tournee.findMany({ where: { actif: true, ...(e?.cuisineId ? { cuisineId: e.cuisineId } : await filtreCuisine(u)) }, include: { cuisine: { select: { code: true } } }, orderBy: { nom: "asc" } });
  const cartes = await db.carteMenu.findMany({ where: { actif: true }, orderBy: [{ ordre: "asc" }, { id: "asc" }] });
  const a = (jour: number, repas: string) => e ? e.services.some((s) => s.jour === jour && s.repas === repas) : jour <= 5 && repas === "MIDI";
  return (
    <>
      <h2>{e ? e.nom : "Nouvel établissement"}</h2>
      {sp.cree && <div className="ok">Établissement créé. Son lien d'accès client est prêt : ajoutez ci-dessous les adresses e-mail autorisées.</div>}
      {e && (
        <div className="carte" id="acces">
          <h3 style={{ marginTop: 0 }}>Accès client</h3>
          <p className="muted" style={{ marginTop: -6 }}>Envoyez ce lien à l'établissement. Seules les adresses ci-dessous peuvent s'en servir : elles reçoivent un lien de connexion par e-mail, sans mot de passe.</p>
          {sp.nouveauLien && <div className="ok">Nouveau lien généré : l'ancien ne fonctionne plus.</div>}
          {!(await smtpConfigure()) && <div className="alerte">Aucun serveur d'e-mail configuré (Paramètres › Envoi des e-mails) : en test, le lien de connexion s'affiche à l'écran au lieu d'être envoyé.</div>}
          <div className="lien-acces"><code>{url}</code><BoutonCopier texte={url} />
            <form action={regenererLien}><input type="hidden" name="etablissementId" value={e.id} /><button className="second">Générer un nouveau lien</button></form>
          </div>
          <h4 style={{ margin: "18px 0 8px" }}>Adresses autorisées ({e.acces.length})</h4>
          {sp.acces && <div className="ok">{sp.acces} adresse(s) ajoutée(s).</div>}
          <div className="liste-emails">
            {e.acces.map((a) => {
              const n = autresSites.find((x) => x.email === a.email)?._count ?? 1;
              return (
                <form key={a.email} action={retirerAccesEmail} className="email-autorise">
                  <input type="hidden" name="etablissementId" value={e.id} /><input type="hidden" name="email" value={a.email} />
                  <span>{a.email}</span>{n > 1 && <span className="badge bleu">{n} sites</span>}
                  <button className="danger" title="Retirer l'accès">Retirer</button>
                </form>
              );
            })}
            {e.acces.length === 0 && <span className="muted">Aucune adresse pour l'instant.</span>}
          </div>
          <form action={ajouterAccesEmail} className="ligne" style={{ marginTop: 12 }}>
            <input type="hidden" name="etablissementId" value={e.id} />
            <label className="champ" style={{ flex: 1 }}>Ajouter une ou plusieurs adresses (séparées par des virgules ou des espaces)<input name="emails" placeholder="direction@ecole.fr, cuisine@ecole.fr" style={{ width: "100%" }} required /></label>
            <button>Autoriser</button>
          </form>
        </div>
      )}
      <form action={enregistrerEtablissement} className="carte">
        <input type="hidden" name="id" value={e?.id ?? 0} />
        <div className="ligne">
          <label className="champ large">Nom<input name="nom" defaultValue={e?.nom} required /></label>
          <label className="champ">Type<select name="type" defaultValue={e?.type}>{TYPES_ETABLISSEMENT.map((t) => <option key={t}>{t}</option>)}</select></label>
          {codes !== null && codes.length === 1
            ? <label className="champ">Code de gestion<input type="hidden" name="siteId" value={codes[0].id} /><span className="badge bleu" style={{ alignSelf: "start" }}>{codes[0].code} · {codes[0].nom}</span></label>
            : <label className="champ">Code de gestion<select name="siteId" defaultValue={e?.siteId ?? (codes ? codes[0].id : "")} required={codes !== null}>{codes === null && <option value="">Aucun</option>}{choixCodes.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.nom}</option>)}{e?.siteId && !choixCodes.some((c) => c.id === e.siteId) && <option value={e.siteId}>Code inactif</option>}</select></label>}
          <label className="champ">Cuisine qui livre<select name="cuisineId" defaultValue={cuisineDefaut ?? ""}><option value="">{cuisines.length ? "À choisir" : "Cuisine par défaut"}</option>{cuisines.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.nom}</option>)}</select></label>
          <label className="champ">Tournée<select name="tourneeId" defaultValue={e?.tourneeId ?? ""}><option value="">Aucune</option>{tournees.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>
        </div>
        <div className="ligne">
          <label className="champ large">Adresse<input name="adresse" defaultValue={e?.adresse ?? ""} /></label>
          <label className="champ">Contact<input name="contact" defaultValue={e?.contact ?? ""} /></label>
          <label className="champ">E-mail<input name="email" type="email" defaultValue={e?.email ?? ""} /></label>
        </div>
        <div className="ligne">
          <label className="champ">Réception à partir de<input name="livrerApres" type="time" defaultValue={e?.livrerApres ?? ""} /></label>
          <label className="champ">Livrer avant<input name="livrerAvant" type="time" defaultValue={e?.livrerAvant ?? ""} /></label>
          <label className="champ">Fermé de<input name="fermeDebut" type="time" defaultValue={e?.fermeDebut ?? ""} /></label>
          <label className="champ">à<input name="fermeFin" type="time" defaultValue={e?.fermeFin ?? ""} /></label>
        </div>
        <p className="muted" style={{ margin: "-4px 0 8px" }}>Horaires de réception : l&apos;assistant de tournées et le plan de livraison les respectent (attente si le camion arrive trop tôt ou pendant la fermeture, alerte si l&apos;heure limite est dépassée).</p>
        <div className="ligne">
          <label className="champ">Déchargement (min)<input name="dureeArret" type="number" min="1" max="120" defaultValue={e?.dureeArret ?? 10} className="petit" /></label>
          <label className="champ">Latitude<input name="latitude" inputMode="decimal" defaultValue={e?.latitude?.toString() ?? ""} placeholder="calculée" className="moyen" /></label>
          <label className="champ">Longitude<input name="longitude" inputMode="decimal" defaultValue={e?.longitude?.toString() ?? ""} placeholder="calculée" className="moyen" /></label>
          <span className="muted" style={{ alignSelf: "end" }}>{e?.latitude != null ? "Position GPS connue." : "La position est calculée depuis l'adresse à l'enregistrement."}</span>
        </div>
        <div className="ligne">
          <label className="champ large">Consignes de livraison<input name="consignesLivraison" defaultValue={e?.consignesLivraison ?? ""} placeholder="Code portail, horaires de réception, quai, personne à appeler…" /></label>
        </div>

        <h3>Facturation</h3>
        <p className="muted" style={{ margin: "-4px 0 8px" }}>Facture mensuelle des repas livrés, préparée par la cuisine centrale qui livre. Laissez vide pour facturer au nom et à l&apos;adresse du client.</p>
        <div className="ligne">
          <label className="champ large">Facturer à<input name="factureNom" defaultValue={e?.factureNom ?? ""} placeholder="Mairie de…, association…" /></label>
          <label className="champ large">Adresse de facturation<input name="factureAdresse" defaultValue={e?.factureAdresse ?? ""} /></label>
        </div>
        <div className="ligne">
          <label className="champ">SIRET<input name="factureSiret" defaultValue={e?.factureSiret ?? ""} /></label>
          <label className="champ">TVA intracom.<input name="factureTva" defaultValue={e?.factureTva ?? ""} /></label>
        </div>

        <h3>Jours et repas servis</h3>
        <table style={{ width: "auto" }}>
          <thead><tr><th></th>{JOURS.map((j) => <th key={j}>{j}</th>)}</tr></thead>
          <tbody>
            {["MIDI", "SOIR"].map((r) => (
              <tr key={r}><th>{r === "MIDI" ? "Midi" : "Soir"}</th>
                {JOURS.map((j, i) => <td key={j} style={{ textAlign: "center" }}><input type="checkbox" name="services" value={`${i + 1}_${r}`} defaultChecked={a(i + 1, r)} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>

        <h3>Règles de commande</h3>
        <div className="ligne">
          <label className="champ">Menu proposé<select name="carteId" defaultValue={e?.carteId ?? ""}><option value="">{cartes[0] ? `${cartes[0].nom} (par défaut)` : "Menu par défaut"}</option>{cartes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}</select></label>
          <label className="champ">Commande verrouillée à J-<input name="joursAvance" type="number" min="0" defaultValue={e?.joursAvance ?? 2} className="petit" /></label>
          <label className="champ">à (heure)<input name="heureLimite" type="time" defaultValue={e?.heureLimite ?? "10:00"} /></label>
          <label className="champ">Plats au choix max par composante<input name="nbChoixMax" type="number" min="1" defaultValue={e?.nbChoixMax ?? 2} className="petit" /></label>
          <label className="champ">Coefficient de portion<input name="coefficient" type="number" step="0.05" defaultValue={e?.coefficient ?? 1} className="petit" /></label>
        </div>

        <h3>Types de convives servis</h3>
        <div className="coches">{convives.map((c) => <label key={c.id}><input type="checkbox" name="convives" value={c.id} defaultChecked={e?.convives.some((x) => x.typeConviveId === c.id)} /> {c.nom}</label>)}</div>
        {e && <p><label><input type="checkbox" name="actif" defaultChecked={e.actif} /> Établissement actif</label></p>}
        <p><button>Enregistrer</button></p>
      </form>
    </>
  );
}
