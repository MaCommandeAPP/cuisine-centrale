"use server";
// Site du logiciel (domaine principal) : ouvre l'espace de la société indiquée par le client
import { redirect } from "next/navigation";
import { lireSaisieSociete, multiSocietes, SOUS_DOMAINE_EDITEUR } from "./hote";
import { adresseEditeur, adresseWeb, societePourHote } from "./societes";

export type EtatOuverture = { erreur?: string; saisie?: string };

export async function ouvrirEspaceClient(_: EtatOuverture, f: FormData): Promise<EtatOuverture> {
  const saisie = String(f.get("societe") ?? "").trim().slice(0, 200);
  if (!multiSocietes()) return { saisie, erreur: "Le mode plusieurs sociétés n'est pas activé." };
  if (!saisie) return { erreur: "Indiquez l'identifiant de votre société." };
  // Le propriétaire du logiciel passe par le même champ ; son espace reste protégé par sa propre connexion
  if (saisie.toLowerCase() === SOUS_DOMAINE_EDITEUR) redirect(`${await adresseEditeur()}/editeur/connexion`);
  const hote = lireSaisieSociete(saisie);
  const s = hote && (await societePourHote(hote));
  if (!s) return { saisie, erreur: "Aucun espace à ce nom. L'identifiant est le début de l'adresse reçue dans votre message d'accueil." };
  // Les sites en gestion se connectent avec leur code, sur leur propre page
  redirect(`${await adresseWeb(s)}${f.get("acces") === "gestion" ? "/gestion/connexion" : "/connexion"}`);
}
