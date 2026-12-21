import Link from "next/link";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { lireParametres } from "@/lib/parametres";
import { premiersPasEntreprise, premiersPasConvives, terminerPremiersPas } from "@/lib/actions-societe";
import { reglagesEmail } from "@/lib/reglages-societe";
import { iaConfiguree } from "@/lib/ia-recettes";
import { estVendu } from "@/lib/modules-vendus";

export const dynamic = "force-dynamic";

const SUGGESTIONS_CONVIVES = ["Crèche", "Maternelle", "Élémentaire", "Collège", "Adulte", "Personne âgée (EHPAD)"];

// Assistant de premier paramétrage d'une nouvelle société : entreprise, cuisine et agrément, convives, codes de gestion, comptes
export default async function Page({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const moi = await exigerRole("ADMIN");
  const { ok } = await searchParams;
  const p = await lireParametres();
  const [convives, codes, codesCuisine, comptes, clients, email, ia] = await Promise.all([
    db.typeConvive.findMany({ orderBy: { ordre: "asc" }, select: { nom: true } }),
    db.siteGestion.count(),
    db.siteGestion.count({ where: { accesCuisineCentrale: true } }),
    db.utilisateur.count({ where: { role: { in: ["ADMIN", "DIRECTEUR", "CUISINE"] }, id: { not: moi.id } } }),
    db.etablissement.count(),
    reglagesEmail(),
    iaConfiguree(),
  ]);
  const cuisineVendue = estVendu(moi.vendus, "cuisine");
  const faits = {
    entreprise: Boolean(p.nomSociete),
    convives: convives.length > 0,
    codes: codes > 0,
    comptes: comptes > 0,
    clients: clients > 0 || !cuisineVendue, // sans cuisine centrale, pas de clients livrés
    reglages: Boolean(email.smtpUrl),
  };
  const nbFaits = Object.values(faits).filter(Boolean).length;
  const Etat = ({ fait }: { fait: boolean }) => (fait ? <span className="badge vert">Fait</span> : <span className="badge orange">À faire</span>);
  const existants = new Set(convives.map((c) => c.nom.toLowerCase()));

  return (
    <>
      <h2>Premiers pas</h2>
      <p className="sous">Bienvenue ! Ces six étapes préparent l&apos;espace de votre entreprise. Vous pouvez les faire dans l&apos;ordre que vous voulez, les reprendre plus tard (menu Réglages › Premiers pas) et tout modifier ensuite. {nbFaits} étape{nbFaits > 1 ? "s" : ""} sur 6 faite{nbFaits > 1 ? "s" : ""}.</p>
      {ok && <div className="ok">Enregistré.</div>}

      <div className="carte" style={{ maxWidth: 820 }}>
        <h3 style={{ marginTop: 0 }}>1. Votre entreprise <Etat fait={faits.entreprise} /></h3>
        <form action={premiersPasEntreprise} style={{ display: "grid", gap: 12 }}>
          <label className="champ plein">Raison sociale<input name="nomSociete" defaultValue={p.nomSociete ?? ""} required placeholder="ex. Restauration Dupont SAS" /></label>
          <label className="champ plein">Adresse<input name="adresse" defaultValue={p.adresse ?? ""} /></label>
          <label className="champ plein">Téléphone<input name="telephone" defaultValue={p.telephone ?? ""} /></label>
          <div><button>Enregistrer</button></div>
        </form>
      </div>

      <div className="carte" style={{ maxWidth: 820 }} id="convives">
        <h3 style={{ marginTop: 0 }}>2. Vos types de convives <Etat fait={faits.convives} /></h3>
        <p className="muted">Ils servent aux grammages des fiches recettes, aux commandes des clients et à la saisie des effectifs.{convives.length ? <> Déjà créés : <strong>{convives.map((c) => c.nom).join(", ")}</strong>.</> : null}</p>
        <form action={premiersPasConvives} style={{ display: "grid", gap: 12 }}>
          <fieldset className="coches"><legend>Cochez ceux que vous servez</legend>
            {SUGGESTIONS_CONVIVES.filter((n) => !existants.has(n.toLowerCase())).map((n) => <label key={n} className="coche"><input type="checkbox" name="suggestion" value={n} /> {n}</label>)}
          </fieldset>
          <label className="champ plein">Autres types (un par ligne)<textarea name="autres" rows={3} placeholder={"ex. Portage à domicile\nRestaurant d'entreprise"} /></label>
          <div><button>Ajouter</button> <Link href="/admin/convives" className="bouton second">Gérer la liste</Link></div>
        </form>
      </div>

      <div className="carte" style={{ maxWidth: 820 }} id="codes">
        {cuisineVendue ? <>
          <h3 style={{ marginTop: 0 }}>3. Vos clients (établissements livrés) <Etat fait={faits.clients} /></h3>
          <p>Créez les établissements qui commandent (crèches, écoles, EHPAD…), avec leurs jours de service et leur heure limite de commande. {clients > 0 && <strong>{clients} établissement{clients > 1 ? "s" : ""} créé{clients > 1 ? "s" : ""}.</strong>}</p>
          <Link href="/admin/etablissements" className="bouton">Ouvrir les établissements</Link>
        </> : <h3 style={{ marginTop: 0 }}>3. Clients livrés <span className="badge gris">Sans objet : module cuisine centrale non inclus</span></h3>}

        <h3>4. Vos codes de gestion <Etat fait={faits.codes} /></h3>
        <p>Un code par cuisine ou par site en gestion, autant que nécessaire. Si l&apos;un d&apos;eux est une cuisine qui produit et livre, cochez le module <strong>Cuisine centrale</strong> : le nom de la cuisine et son numéro d&apos;agrément vous sont alors demandés, puis restent modifiables dans ses <em>Réglages du site</em>. {codes > 0 && <strong>{codes} code{codes > 1 ? "s" : ""}, dont {codesCuisine} cuisine{codesCuisine > 1 ? "s" : ""} centrale{codesCuisine > 1 ? "s" : ""}.</strong>}</p>
        <Link href="/admin/gestion" className="bouton">Créer un code de gestion</Link>

        <h3>5. Les comptes de votre équipe <Etat fait={faits.comptes} /></h3>
        <p>Directeurs, chefs de cuisine, chefs gérants, chargés de clientèle : créez leur compte sans mot de passe, l&apos;application donne un lien à leur transmettre pour qu&apos;ils choisissent le leur.</p>
        <Link href="/admin/utilisateurs" className="bouton">Créer les comptes</Link>

        <h3>6. Envoi des e-mails et assistant IA <Etat fait={faits.reglages} /></h3>
        <p>Votre serveur d&apos;e-mails (pour envoyer les liens de connexion et les bons de commande) et, si vous le souhaitez, votre clé de l&apos;API Claude pour rédiger les fiches recettes. {ia ? <span className="badge vert">IA branchée</span> : <span className="badge gris">IA facultative</span>}</p>
        <Link href="/admin/parametres#emails" className="bouton">Ouvrir les paramètres</Link>
      </div>

      <form action={terminerPremiersPas}><button>{nbFaits === 6 ? "Terminer et ouvrir le tableau de bord" : "Masquer l'assistant et ouvrir le tableau de bord"}</button></form>
    </>
  );
}
