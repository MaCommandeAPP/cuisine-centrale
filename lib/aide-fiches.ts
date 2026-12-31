// Fiches du tchat d'aide (marmite en bas à droite) : ce que le tchat sait du logiciel.
// Le tchat répond avec la fiche la plus proche de la question, sans IA (recherche dans lib/aide.ts).
// N'y mettre que le fonctionnement du logiciel, jamais de données d'une société. À compléter quand un écran change.
import { NOM_LOGICIEL } from "./logiciel";
import { MODULE_CUISINE, MODULES_GESTION } from "./modules";
import { METIERS, QUESTIONS, SOLUTIONS } from "./site-vitrine";

const MODULES = [MODULE_CUISINE, ...MODULES_GESTION];

/** À qui parle le tchat : décidé par le serveur d'après l'adresse et la connexion, jamais par le navigateur. */
export type PublicAide = "visiteur" | "connexion" | "equipe" | "client" | "chauffeur" | "editeur";

export type FicheAide = {
  id: string;
  publics: PublicAide[];
  question: string;
  /** Autres mots que les gens emploient, pour la recherche */
  mots: string;
  reponse: string;
  /** Page concernée ; « :id » vaut pour n'importe quel site (/gestion/:id/achats) */
  page?: string;
};

const equipe: PublicAide[] = ["equipe"];

const FICHES_APPLICATION: FicheAide[] = [
  /* ----- Se connecter et se repérer ----- */
  { id: "connexion-equipe", publics: ["connexion", "equipe"], question: "Comment me connecter ?", mots: "connexion login identifiant accès entrer session compte",
    reponse: "Les comptes de l'équipe se connectent avec leur adresse e-mail et leur mot de passe. Un site en gestion se connecte sur la page « Espace gestion » avec son code de gestion (GES-0000) et son mot de passe. Les établissements clients n'ont pas de mot de passe : ils ouvrent le lien d'accès envoyé par la cuisine centrale. Les chauffeurs scannent leur QR code." },
  { id: "mot-de-passe-oublie", publics: ["connexion", "equipe"], question: "J'ai oublié mon mot de passe, que faire ?", mots: "perdu réinitialiser changer nouveau code perdu bloqué essais oublier", page: "/admin/utilisateurs",
    reponse: "Demandez à votre administrateur. Pour un compte de l'équipe, il ouvre Réglages › Utilisateurs, puis « Lien pour changer de mot de passe » : le lien est valable 7 jours et ne sert qu'une fois. Pour un code de gestion, il clique sur « Nouveau mot de passe » dans Codes et modules. Après 5 essais ratés, la connexion est bloquée 15 minutes." },
  { id: "client-connexion", publics: ["connexion", "client", "equipe"], question: "Je suis un client : comment ouvrir ma page de commande ?", mots: "établissement école crèche lien accès e-mail recevoir expiré 15 minutes pas reçu connecter connexion arrive pas",
    reponse: "Ouvrez le lien d'accès envoyé par votre cuisine centrale, tapez votre adresse e-mail professionnelle, puis « Recevoir mon lien de connexion ». Le lien reçu par e-mail est valable 15 minutes et ne sert qu'une fois ; vous pouvez en redemander un. S'il n'arrive pas, regardez dans les courriers indésirables, puis vérifiez avec la cuisine que votre adresse est autorisée." },
  { id: "changer-mot-de-passe", publics: equipe, question: "Comment changer mon mot de passe ?", mots: "modifier mon compte profil sécurité", page: "/compte",
    reponse: "Ouvrez « Mon compte » : saisissez le mot de passe actuel, puis le nouveau deux fois (10 caractères minimum) et enregistrez. Le mot de passe d'un code de gestion est délivré par l'administrateur." },
  { id: "accueil-apps", publics: equipe, question: "Comment trouver une page rapidement ?", mots: "recherche menu apps tuiles onglets accueil naviguer raccourci ctrl k chercher retrouver",
    reponse: "L'accueil présente vos modules sous forme de tuiles, avec une recherche au-dessus. Chaque module ouvert garde un onglet en haut de l'écran, avec ses pages en onglets juste en dessous ; le bouton « + » en ouvre un autre. Pour aller droit à une page, utilisez « Aller à une page… » en haut, ou les touches Ctrl + K (⌘ + K sur Mac)." },
  { id: "page-absente", publics: equipe, question: "Pourquoi je ne vois pas un module ou une page ?", mots: "manque absent disparu accès refusé droit bloqué indisponible module non ouvert invisible trouve pas trouver introuvable",
    reponse: "Un compte ne voit que ce que l'administrateur lui a ouvert. Trois causes possibles : le droit n'est pas coché sur votre compte, le module n'est pas coché sur le code de gestion, ou votre société n'a pas pris ce module. Pour les saisies d'un site (effectifs, achats, compte du mois…), il faut d'abord ouvrir la gestion de ce site." },
  { id: "ouvrir-gestion", publics: equipe, question: "Comment ouvrir la gestion d'un site et revenir à mon profil ?", mots: "changer établissement code de gestion mes gestions quitter fermer basculer", page: "/gestion",
    reponse: "Choisissez le site dans « Mes gestions » (ou « Vos sites » sur l'accueil du siège), vérifiez le code de gestion et cliquez sur « Ouvrir la gestion ». Tous les modules ne concernent alors que ce site. « Mon profil », en haut de l'écran, referme la gestion." },

  { id: "parler-humain", publics: ["connexion", "equipe", "client", "chauffeur"], question: "Comment parler à quelqu'un ?", mots: "humain personne contact téléphone appeler joindre support assistance conseiller aide robot",
    reponse: "Je suis un assistant automatique et je ne peux pas transmettre de message. Pour une commande ou une livraison, appelez votre cuisine centrale. Pour un accès ou un réglage, adressez-vous à l'administrateur de votre société." },
  { id: "telephone", publics: equipe, question: "L'application marche-t-elle sur téléphone et tablette ?", mots: "mobile smartphone ipad installer navigateur écran écran d'accueil",
    reponse: "Oui, elle s'ouvre dans le navigateur, sans rien installer. Sur téléphone, les apps principales sont dans la barre du bas, son bouton « Menu » ouvre toutes vos apps, et les pages de l'app sont en onglets en haut. Pour l'avoir avec une icône et en plein écran, ajoutez-la à l'écran d'accueil." },
  { id: "installer-telephone", publics: ["connexion", "equipe", "client", "chauffeur"], question: "Comment ajouter l'application à l'écran d'accueil ?", mots: "installer icône raccourci iphone android safari chrome plein écran app store play store télécharger",
    reponse: "Ouvrez votre espace dans le navigateur, puis ajoutez-le à l'écran d'accueil. Sur iPhone et iPad, dans Safari : bouton Partager, puis « Sur l'écran d'accueil ». Sur Android, dans Chrome : menu ⋮, puis « Ajouter à l'écran d'accueil » ou « Installer l'application ». L'icône rouvre cet espace en plein écran. Il n'y a rien à télécharger dans un magasin d'applications." },

  /* ----- Administration ----- */
  { id: "premiers-pas", publics: equipe, question: "Par quoi commencer pour préparer l'application ?", mots: "démarrer premiers pas installation paramétrage début configurer commencer", page: "/admin/premiers-pas",
    reponse: "Suivez l'assistant « Premiers pas » (Réglages). Ses six étapes sont : votre entreprise, vos types de convives, vos clients, vos codes de gestion, les comptes de l'équipe, puis les e-mails et l'IA. L'ordre est libre et tout se modifie ensuite." },
  { id: "creer-compte", publics: equipe, question: "Comment créer un compte pour quelqu'un de l'équipe ?", mots: "utilisateur ajouter collaborateur droits fonction inviter invitation lien supprimer désactiver chef gérant directeur", page: "/admin/utilisateurs",
    reponse: "Dans Réglages › Utilisateurs, saisissez le nom et l'e-mail et choisissez la fonction : elle précoche des droits que vous ajustez. Attribuez un ou plusieurs codes de gestion si besoin. Laissez le mot de passe vide pour obtenir un lien de connexion (valable 7 jours, une seule fois) à remettre à la personne. Pour une absence, décochez « Compte actif » plutôt que de supprimer le compte." },
  { id: "creer-code", publics: equipe, question: "Comment créer un code de gestion ?", mots: "nouveau site restaurant ajouter ouvrir modules cocher suspendre ges", page: "/admin/gestion",
    reponse: "L'administrateur ouvre Codes de gestion, puis « + Nouveau site en gestion » : nom, type de site, types de convives, services, et modules à ouvrir. Un directeur de secteur fait de même pour son secteur, dans son espace Direction. Le mot de passe n'est affiché qu'une fois : notez-le. Si le site produit et livre des repas, cochez Cuisine centrale : son nom et son numéro d'agrément sont alors demandés." },
  { id: "logo-entreprise", publics: equipe, question: "Comment mettre le logo de mon entreprise ?", mots: "image raison sociale adresse coordonnées personnaliser", page: "/admin/parametres",
    reponse: "Dans Réglages › Paramètres, e-mails et IA, partie « Votre entreprise » : choisissez un logo PNG, JPEG ou WebP de 1 Mo maximum, puis « Enregistrer »." },
  { id: "emails", publics: equipe, question: "Pourquoi les e-mails ne partent pas ?", mots: "mail smtp serveur envoi expéditeur lien client pas reçu", page: "/admin/parametres",
    reponse: "L'envoi demande un serveur d'e-mails. L'administrateur le règle dans Réglages › Paramètres, e-mails et IA : l'expéditeur et l'adresse du serveur d'envoi (SMTP), donnée par votre fournisseur d'e-mails. Tant que le badge indique « Aucun serveur », aucun e-mail ne part." },
  { id: "ia", publics: equipe, question: "À quoi sert l'IA et comment la brancher ?", mots: "intelligence artificielle claude clé api coût prix assistant anthropic", page: "/admin/parametres",
    reponse: "L'IA rédige des fiches recettes, lit les factures à la demande et donne un avis d'allotissement. L'administrateur colle une clé de l'API Claude (créée sur platform.claude.com, paiement à l'usage) dans Réglages › Paramètres, e-mails et IA. Sans clé, le reste de l'application fonctionne normalement. Ce tchat n'utilise pas l'IA : il répond avec des fiches d'aide." },
  { id: "taux", publics: equipe, question: "Où régler les taux de charges, la TVA et les catégories ?", mots: "urssaf cotisations familles rubriques pourcentage profil", page: "/admin/gestion/parametres",
    reponse: "Dans Codes de gestion › Taux de charges et TVA. Vous y réglez les profils de charges, les taux de TVA, les familles de denrées, les rubriques de frais et les catégories de ventes, communs à tous les sites. Faites valider les taux par votre expert-comptable." },
  { id: "convives", publics: equipe, question: "Comment ajouter un type de convive ?", mots: "maternelle élémentaire adulte personne âgée crèche bébé catégorie", page: "/admin/convives",
    reponse: "Dans Fiches et référentiels › Types de convives, tapez le nom et cliquez sur « Ajouter ». Pensez ensuite à saisir ses grammages dans les fiches recettes et à le cocher sur la fiche des clients concernés." },
  { id: "controle-envois", publics: equipe, question: "Comment contrôler les factures envoyées par les sites ?", mots: "viser valider renvoyer correction décade siège export csv comptable comptabilité sites directeur contrôle", page: "/admin/gestion/envois",
    reponse: "Dans Factures des sites, ouvrez chaque envoi : le directeur le vise, puis le siège le contrôle, ou chacun le renvoie au site avec un commentaire. L'administrateur peut télécharger toutes les factures avec « Exporter le mois (CSV) »." },
  { id: "vider", publics: equipe, question: "Comment effacer les données de démonstration ?", mots: "vider base supprimer tout repartir zéro reset", page: "/admin/vider",
    reponse: "Réglages › Vider la base, réservé à l'administrateur. C'est définitif : clients, recettes, menus, commandes, codes de gestion et HACCP sont supprimés, seuls les comptes administrateur restent. Faites une sauvegarde avant, puis tapez VIDER pour confirmer." },
  { id: "mise-a-jour", publics: equipe, question: "Comment mettre l'application à jour ?", mots: "version nouveauté installer update", page: "/admin/mise-a-jour",
    reponse: "Si la page Réglages › Mise à jour existe dans votre menu, cliquez sur « Mettre à jour maintenant » : les données sont gardées. Si elle n'y est pas, c'est l'éditeur du logiciel qui installe les mises à jour pour toutes les sociétés." },

  /* ----- Clients et commandes ----- */
  { id: "creer-client", publics: equipe, question: "Comment ajouter un établissement client ?", mots: "école ehpad crèche nouveau client créer adresse jours repas heure limite coefficient nouveau", page: "/admin/etablissements",
    reponse: "Dans Clients › Établissements clients, cliquez sur « Nouvel établissement ». Indiquez le code de gestion, la cuisine qui livre, la tournée, les horaires de réception, les jours et repas servis, l'heure limite de commande, les types de convives et le menu proposé." },
  { id: "acces-client", publics: equipe, question: "Comment donner à un client l'accès aux commandes ?", mots: "lien autoriser adresse e-mail partager envoyer", page: "/admin/etablissements",
    reponse: "Ouvrez la fiche du client, partie « Accès client » : copiez le lien et envoyez-le-lui, puis ajoutez ses adresses e-mail dans « Adresses autorisées ». Seules ces adresses reçoivent un lien de connexion, sans mot de passe. « Générer un nouveau lien » annule l'ancien." },
  { id: "passer-commande", publics: ["client", "equipe"], question: "Comment passer une commande ?", mots: "commander repas quantité envoyer client saisir brouillon texture portions",
    reponse: "Sur la page de commande, choisissez un jour marqué « À commander ». Saisissez les quantités par plat, texture et type de convive, puis « Envoyer la commande ». « Enregistrer le brouillon » garde votre saisie sans l'envoyer : la cuisine ne la compte pas encore, pensez à l'envoyer avant l'heure limite." },
  { id: "modifier-commande", publics: ["client"], question: "Puis-je modifier ou annuler une commande envoyée ?", mots: "changer corriger erreur heure limite verrouillée clos retard trop tard supprimer",
    reponse: "Oui, jusqu'à l'heure limite affichée en haut de la commande : cliquez sur « Modifier », changez les quantités et renvoyez. Après l'heure limite, la commande est verrouillée : contactez directement la cuisine centrale." },
  { id: "commande-oubliee", publics: ["client"], question: "J'ai oublié de commander, que faire ?", mots: "oubli retard trop tard heure limite dépassée passée urgence",
    reponse: "Si le jour est encore marqué « À commander », envoyez votre commande maintenant : elle est prise en compte jusqu'à l'heure limite. S'il est marqué « Clos », appelez la cuisine centrale : elle peut encore saisir la commande à votre place." },
  { id: "menu-pas-publie", publics: ["client"], question: "Pourquoi je ne peux pas commander un jour ?", mots: "menu à venir pas publié clos indisponible bloqué impossible",
    reponse: "« Menu à venir » : la cuisine n'a pas encore publié le menu de ce repas. « Clos » : l'heure limite est passée. Si un jour manque, c'est qu'il n'est pas prévu dans vos jours de service : voyez avec la cuisine centrale." },
  { id: "menus-client", publics: ["client"], question: "Où voir et imprimer les menus et les allergènes ?", mots: "allergie pdf semaine affichage gluten lait imprimer",
    reponse: "Les allergènes et les régimes sont affichés sous chaque plat au moment de commander. La page des menus permet d'imprimer la semaine, avec les allergènes en option. Pour un cas d'allergie, confirmez toujours avec la cuisine centrale." },
  { id: "commandes-recues", publics: equipe, question: "Comment suivre et corriger les commandes reçues ?", mots: "statut verrouiller corriger modifier après heure limite non reçues relancer manquantes saisir à la place combien nombre commandes aujourd'hui jour", page: "/commandes",
    reponse: "Commandes reçues liste les clients du jour, avec des filtres comme « Non reçues ». Cliquez sur « Ouvrir » pour corriger une commande, ou « Saisir » pour la passer à la place du client. Les commandes se verrouillent seules à l'heure limite de chaque client ; la cuisine peut encore corriger ensuite, et la correction est signalée." },
  { id: "previsionnel", publics: equipe, question: "À quoi sert le prévisionnel ?", mots: "prévision prévi réel estimer avance semaine passée générer", page: "/commandes",
    reponse: "Il permet de produire et d'acheter avant d'avoir reçu les commandes. Dans Commandes reçues, « Générer le prévisionnel » reprend les commandes d'un jour ou d'une semaine passés. Le plan de production, les conditionnements et les besoins d'achats se calculent ensuite au choix sur le réel ou sur le prévisionnel. Les livraisons et les factures restent sur le réel." },

  /* ----- Menus, recettes, production ----- */
  { id: "menus", publics: equipe, question: "Comment créer et publier un menu ?", mots: "semaine plat composer dépublier recopier imprimer référence attribuer cycle", page: "/admin/menus",
    reponse: "Dans Menus, choisissez le menu et la semaine, ajoutez les plats par composante, puis publiez : les clients ne voient que les menus publiés. « Recopier sur la semaine suivante » évite de tout ressaisir. Chaque client commande sur le menu choisi dans sa fiche. Les menus de référence sont composés par l'administrateur, le directeur de secteur ou la diététicienne ; les gestions les reprennent." },
  { id: "recettes", publics: equipe, question: "Comment créer une fiche recette ?", mots: "recette plat grammage ingrédient coût allergènes modèle importer 1000 fiches ia sauce associée", page: "/admin/recettes",
    reponse: "Dans Fiches et référentiels › Fiches recettes, créez une fiche vide, partez d'un des 1 000 modèles (« Importer les 1 000 fiches »), ou choisissez « Créer une fiche guidée » pour la faire rédiger par l'IA et la relire. Chaque ingrédient a un grammage par type de convive. Le coût et les allergènes se calculent d'après le catalogue produits. Une fiche associée (sauce, jus…) est produite en même temps que le plat." },
  { id: "produits", publics: equipe, question: "Comment gérer les produits et leurs allergènes ?", mots: "catalogue matière première prix référence ean stock minimum", page: "/admin/produits",
    reponse: "Dans Fiches et référentiels › Catalogue produits : prix, unité, fournisseur, allergènes, référence et stock minimum de chaque produit. Les allergènes des recettes viennent de là, vérifiez-les donc sur les étiquettes des fournisseurs." },
  { id: "production", publics: equipe, question: "Comment sortir le plan de production ?", mots: "portions matières premières calcul étiquettes dlc lot imprimer fabrication enregistrer", page: "/production",
    reponse: "Dans Production › Plan de production, choisissez le jour, le repas et le calcul sur le réel ou le prévisionnel, puis « Calculer ». Les onglets donnent les portions, les matières premières, les achats par fournisseur, l'allotissement et les étiquettes. « Enregistrer ce plan » le fige : il reste consultable dans Plans enregistrés même si les recettes changent." },
  { id: "conditionnement", publics: equipe, question: "Comment calculer les bacs et conditionnements ?", mots: "gn gastronorme contenant barquette poids modèle bac atelier", page: "/conditionnement",
    reponse: "Dans Production › Générer la production, choisissez les dates, le service, l'atelier et les clients, puis « Générer la production » : le résultat est enregistré dans Plans enregistrés, avec une nouvelle version à chaque changement. « Aperçu sans enregistrer » montre seulement le résultat. « Au conditionnement » calcule les bacs, « au poids » laisse la cuisine choisir les siens. Les contenants, les modèles et les règles par grammage se règlent dans l'app Conditionnement." },
  { id: "agrement", publics: equipe, question: "Où changer le numéro d'agrément et les étiquettes ?", mots: "estampille mention conservation nom cuisine étiquette sanitaire", page: "/gestion/:id/reglages",
    reponse: "Ouvrez la gestion de la cuisine centrale, puis Réglages du site, partie « Cuisine centrale de ce code » : nom, numéro d'agrément et mentions imprimées sur les étiquettes, les plans de production et les bons de commande." },

  /* ----- Livraisons et allotissement ----- */
  { id: "livraisons", publics: equipe, question: "Comment organiser les livraisons du jour ?", mots: "plan tournée chauffeur glisser déposer horaires camion feuille de route bon de livraison imprimer livraison livrer", page: "/livraisons",
    reponse: "Le Plan de livraison montre les tournées du jour ; on livre la veille de la consommation. Glissez un client d'une tournée à l'autre ou changez l'ordre : les horaires se recalculent. Affectez le chauffeur et le véhicule, puis imprimez les feuilles de route et les bons de livraison." },
  { id: "assistant-tournees", publics: equipe, question: "Comment optimiser les tournées ?", mots: "assistant itinéraire kilomètres temps péage gain capacité optimisation", page: "/livraisons/assistant",
    reponse: "L'Assistant de tournées calcule l'ordre le plus court à partir des adresses, en respectant la durée maximale (7 h par défaut), les horaires de réception et la capacité des camions. Vous pouvez éviter les péages. Rien ne change tant que vous n'avez pas cliqué sur « Appliquer »." },
  { id: "chauffeur-qr", publics: equipe, question: "Comment un chauffeur se connecte-t-il ?", mots: "qr code téléphone créer chauffeur imprimer scanner smartphone", page: "/admin/chauffeurs",
    reponse: "Dans Livraisons › Chauffeurs, créez le chauffeur et son QR code, puis imprimez-le. Il le scanne avec l'appareil photo de son téléphone et arrive sur ses tournées, sans mot de passe. L'adresse de l'application doit être joignable depuis le téléphone (Paramètres › Adresse de l'application pour les téléphones)." },
  { id: "vehicules", publics: equipe, question: "Comment ajouter un véhicule ?", mots: "camion capacité conteneur modèle frigorifique dimensions immatriculation", page: "/admin/vehicules",
    reponse: "Dans Livraisons › Véhicules, choisissez un modèle courant pour préremplir les dimensions, ou saisissez-les. La capacité en conteneurs isothermes est calculée et sert à vérifier le chargement des tournées." },
  { id: "chauffeur-tournee", publics: ["chauffeur", "equipe"], question: "Comment démarrer ma tournée et valider une livraison ?", mots: "je pars température caisson arrivé réceptionnaire réserve terminer corriger",
    reponse: "Ouvrez votre tournée, saisissez la température du caisson et appuyez sur « Je pars ». À chaque arrêt : « Je suis arrivé », puis la température des produits, le nom de la personne qui réceptionne, les réserves éventuelles et « Valider la livraison ». Une fois tout livré, appuyez sur « Terminer la tournée ». « Corriger » permet de revenir sur un arrêt." },
  { id: "chauffeur-probleme", publics: ["chauffeur", "equipe"], question: "Comment signaler un problème pendant la tournée ?", mots: "retard bouchon accident panne caisse manquante chargement non-conformité signaler il manque manquant",
    reponse: "Sur la route (bouchon, panne, accident), ouvrez « Signaler un problème sur la route » : la cuisine est prévenue avec une estimation du retard. Au chargement, pour une caisse manquante ou en trop, ouvrez « Contrôle au chargement », choisissez le client et le type de problème, puis « Signaler »." },
  { id: "chauffeur-gps", publics: ["chauffeur"], question: "Comment lancer le GPS vers un client ?", mots: "navigation maps waze itinéraire adresse carte route consignes",
    reponse: "Sur chaque arrêt, les boutons « Google Maps » et « Waze » lancent la navigation vers l'adresse. Les consignes de livraison et le contact du client sont affichés juste en dessous." },
  { id: "chauffeur-temperature", publics: ["chauffeur"], question: "Que faire si la température est trop haute ?", mots: "chaud 3 degrés dépassement alerte froid",
    reponse: "Les produits froids doivent être à 3 °C maximum à la livraison. Au-dessus, saisissez la vraie température : l'écart est signalé à la cuisine. Notez-le aussi dans les réserves et appelez la cuisine, qui décide de la suite." },
  { id: "allotissement", publics: equipe, question: "Comment fonctionne l'allotissement ?", mots: "étagère place numéro allot caisse local 3d plan chargement contrôle non conformité", page: "/allotissement",
    reponse: "Décrivez d'abord le local et les étagères (Local et étagères), puis le nombre de caisses de chaque client. L'application attribue à chacun un numéro et une place, visibles en 3D et imprimables. Pour un nouveau client, « Nouvelle ouverture » propose la meilleure place. Un client qui dépasse le seuil d'erreurs signalées par les chauffeurs passe dans « Contrôle de fin d'allot »." },

  /* ----- Achats ----- */
  { id: "commander-fournisseur", publics: equipe, question: "Comment commander aux fournisseurs ?", mots: "bon de commande besoins proposition catalogue panier franco envoyer edi mail achat", page: "/commandes-fournisseurs",
    reponse: "Deux façons : « Calculer les besoins » (cuisine centrale) propose un bon par fournisseur d'après les commandes et les recettes, moins le stock ; « Commander dans le catalogue » vous laisse choisir les produits. Vous relisez chaque brouillon, puis l'envoyez selon la fiche du fournisseur : e-mail, fichier EDI, portail ou téléphone." },
  { id: "reception-commande", publics: equipe, question: "Comment réceptionner une livraison fournisseur ?", mots: "réception marchandise lot dlc refus stock prix quantité facture", page: "/commandes-fournisseurs/commandes",
    reponse: "Ouvrez le bon de commande, partie « Réception de la marchandise » : quantités, prix facturés, lots, DLC, température et refus, puis « Valider la réception ». Le stock et les prix se mettent à jour, les lots partent dans le HACCP et chaque refus ouvre une non-conformité." },
  { id: "mercuriale", publics: equipe, question: "Comment importer les tarifs d'un fournisseur ?", mots: "mercuriale excel csv prix fichier import mise à jour export", page: "/commandes-fournisseurs/mercuriale",
    reponse: "Dans Commandes fournisseurs › Mercuriale, cliquez sur « Importer un fichier Excel / CSV ». Les colonnes sont reconnues et corrigeables, et un aperçu montre chaque prix avant l'import. Rien ne change avant la validation. « Exporter » donne un fichier qui peut servir de modèle." },
  { id: "fournisseurs", publics: equipe, question: "Comment ajouter un fournisseur ?", mots: "grossiste franco délai jours de livraison edi gln contact nouveau créer fiche", page: "/admin/fournisseurs",
    reponse: "Dans Fiches et référentiels › Fournisseurs, « Ajouter » : contact, délai, jours de livraison, heure limite, franco et mode d'envoi des commandes. « Ajouter les grossistes » crée d'un coup les grands grossistes." },

  /* ----- Gestion d'un site ----- */
  { id: "effectifs", publics: equipe, question: "Comment saisir les effectifs ?", mots: "convives repas servis nombre jour service déjeuner reprendre", page: "/gestion/:id/effectifs",
    reponse: "Dans Ma gestion › Saisies › Effectifs, il y a un onglet par service et une colonne par type de convive. Laissez vides les jours sans service, puis enregistrez. « Reprendre depuis les commandes » remplit les cases d'après les commandes quand le site en a. Dans le compte du mois, la case verte « Jours servis » se modifie : le total des repas est divisé par ce nombre pour donner les repas par jour. Les effectifs servent au coût du repas et à la facture mensuelle." },
  { id: "corriger-facture", publics: equipe, question: "Comment corriger une facture déjà envoyée ?", mots: "trompé erreur modifier supprimer rouvrir période close décade renvoyer", page: "/gestion/:id/achats",
    reponse: "Une fois la décade envoyée, ses factures ne se modifient plus. Demandez à votre directeur ou au siège de la renvoyer pour correction : elle se rouvre, vous corrigez dans Achats, puis vous l'envoyez de nouveau." },
  { id: "achats", publics: equipe, question: "Comment saisir et envoyer mes factures de denrées ?", mots: "achat facture fournisseur décade siège envoyer egalim bio ht ttc envoi", page: "/gestion/:id/achats",
    reponse: "Dans Ma gestion › Saisies › Achats, ajoutez chaque facture : fournisseur, famille, qualité EGalim, montant et TVA. À la fin de chaque décade (10, 20 et fin du mois), cliquez sur « Envoyer au siège » : la période est alors close. Le directeur puis le siège la contrôlent, ou vous la renvoient pour correction." },
  { id: "stocks", publics: equipe, question: "Comment faire l'inventaire ?", mots: "stock fin de mois produit quantité valeur consommation", page: "/gestion/:id/stocks",
    reponse: "Dans Ma gestion › Saisies › Stocks et inventaire, saisissez en fin de mois la quantité et le prix de chaque produit. La valeur du stock sert à calculer les denrées consommées : stock de début, plus achats, moins stock de fin." },
  { id: "axes-amelioration", publics: equipe, question: "Comment améliorer mon résultat ?", mots: "axes amélioration conseils économies gain rentabilité analyse tableau de bord points d'attention", page: "/gestion/:id",
    reponse: "Dans Ma gestion › Tableau de bord, « Axes d'amélioration du résultat » compare votre dernier mois fini à la moyenne des mois précédents : denrées, personnel, frais, prix de vente et nombre de repas. Pour une cuisine centrale, il s'appuie aussi sur les commandes et les fiches recettes : plats les plus chers, produits qui ont augmenté, écart entre recettes et achats, marge par client et petites livraisons. Chaque axe donne une action, un gain possible par mois quand il se calcule, et souvent un détail à ouvrir. Il faut des fiches recettes complètes et des prix de produits à jour. À partir du 10, le coût des denrées suit le mois en cours. L'application fait ce calcul à chaque ouverture, sans IA. Les points d'attention sont en bas de la page." },
  { id: "compte-du-mois", publics: equipe, question: "Comment lire le compte du mois ?", mots: "fdm résultat colonnes compte estimation fin de mois marge clôture bilan", page: "/gestion/:id/compte",
    reponse: "Trois colonnes : N-1 (même mois l'an dernier), FDM (votre estimation de fin de mois, provisions comprises) et Compte (montants contrôlés par le siège). Rien n'entre dans Compte sans ce contrôle : les factures sont contrôlées par décade, les autres lignes (chiffre d'affaires, stock, salaires, provisions, cessions, repas) une par une." },
  { id: "factures-frais", publics: equipe, question: "Comment ajouter une facture hors denrées ou une provision ?", mots: "frais généraux électricité pdf photo lecture automatique provision charge factur-x", page: "/gestion/:id/compte",
    reponse: "Dans Ma gestion › Compte du mois, « Ajouter une facture » : joignez le PDF ou la photo. Une facture électronique remplit les cases toute seule, les autres peuvent être lues par l'IA à votre demande. Vérifiez avant d'enregistrer. « Ajouter une provision » compte une charge attendue jusqu'à l'arrivée de sa facture. Les denrées se saisissent dans Achats." },
  { id: "acces-comptes", publics: equipe, question: "Comment choisir ce que voit chaque utilisateur ?", mots: "rôle fonction droits accès module consultation modifier contrôleur de gestion chef de production chef de cuisine comptable magasinier paie salaires cacher", page: "/admin/utilisateurs",
    reponse: "Dans Réglages › Utilisateurs, la fonction choisie (contrôleur de gestion, chef de production, chef de cuisine, comptable…) remplit les accès, que vous ajustez : aucun, voir ou modifier pour chaque module. Dans les gestions, « Choisir module par module » permet par exemple d'ouvrir les stocks sans montrer les salaires ni les résultats." },
  { id: "controle-comptes", publics: equipe, question: "Comment faire entrer les chiffres d'un site dans la colonne Compte ?", mots: "contrôler contrôle compte siège patron chiffre d'affaires ca salaires stock provision décade fdm", page: "/admin/gestion/controle",
    reponse: "Dans Contrôle de gestion › Contrôle des comptes, choisissez le mois et le site, puis contrôlez chaque ligne, un poste entier ou tout le compte. Les factures fournisseurs se contrôlent à part, par décade, dans Factures des sites. Un montant modifié après votre contrôle sort de Compte et revient à contrôler." },
  { id: "cloture", publics: equipe, question: "Comment clôturer un mois ?", mots: "terminer valider verrouiller fin de mois bloqué rouvrir siège directeur", page: "/gestion/:id/compte",
    reponse: "Une fois le mois fini, le site complète ce qui manque dans Ma gestion › Compte du mois puis clique sur « J'ai terminé ». Le directeur valide ou renvoie, puis le siège contrôle toutes les lignes du compte et clôture. Sous le compte, le panneau « Dates de clôture » est vert avant la date, jaune le jour même et rouge dès le lendemain si rien n'a été fait : décades, fin des saisies et clôture globale du compte. Le siège fixe ces deux dernières dates dans Clôture des mois. Un mois terminé reste lisible mais ne se modifie plus ; il servira de N-1 l'année suivante." },
  { id: "cessions", publics: equipe, question: "Comment transférer de la marchandise à un autre site ?", mots: "cession transfert prêt personnel refacturer accepter", page: "/gestion/:id/cessions",
    reponse: "Dans Cessions entre sites, choisissez le site qui reçoit, la rubrique et le montant HT au prix coûtant, puis « Envoyer ». La cession compte une fois acceptée par l'autre site. Une cession acceptée ne se retire plus : en cas d'erreur, l'autre site en renvoie une du même montant." },
  { id: "personnel", publics: equipe, question: "Comment gérer le personnel, l'intérim et la paie ?", mots: "salarié masse salariale charges etp intérimaire mission prime heures journal de paie import", page: "/gestion/:id/personnel",
    reponse: "Dans Personnel et intérim, ajoutez chaque salarié avec son contrat, son profil de charges et son brut : la masse salariale chargée se calcule. Les missions d'intérim sont provisionnées, puis comparées à la facture de l'agence. Une fois la paie faite, importez le journal (Excel ou CSV) ou reportez ses totaux : ils remplacent le calcul." },
  { id: "ventes", publics: equipe, question: "Comment saisir les ventes ?", mots: "recette encaissement chiffre d'affaires repas vendus tva subvention", page: "/gestion/:id/ventes",
    reponse: "Dans Ma gestion › Saisies › Ventes, indiquez la catégorie, puis le nombre de repas et le prix unitaire TTC, ou un montant global. Le HT et la TVA sont calculés. N'y saisissez pas les repas déjà facturés dans Factures : ils comptent déjà dans le chiffre d'affaires." },
  { id: "facturation", publics: equipe, question: "Comment facturer mes clients ?", mots: "facture mensuelle, un avoir, annuler émettre tarif prix mad mise à disposition exceptionnelle numéro", page: "/gestion/:id/factures",
    reponse: "Dans Ma gestion › Saisies › Factures et MAD, réglez d'abord les tarifs. Une cuisine centrale prépare une facture par client livré, d'après ses commandes ; un site qui sert sur place prépare la facture mensuelle de son client, d'après les effectifs. Vous pouvez aussi créer une facture exceptionnelle ou une mise à disposition de personnel. Vérifiez le brouillon avant de l'émettre : une facture émise ne se modifie plus, on l'annule par un avoir." },
  { id: "devis", publics: equipe, question: "Comment faire un devis ?", mots: "proposition commerciale offre prix prospect chiffrer chiffrage estimation remise acompte buffet froid chaud cocktail plateau traiteur composer menu bon pour accord signature validité", page: "/gestion/:id/devis",
    reponse: "Dans l'app Devis, cliquez sur « Nouveau devis » : choisissez un client de la liste ou « Autre client » pour saisir un nom, ajoutez une prestation (buffet froid, cocktail, plateau-repas…) et composez son menu avec les fiches recettes, ou ajoutez des repas (nombre par jour × nombre de jours, au tarif du client) ou des lignes libres, puis enregistrez. « Imprimer / PDF » donne le document à envoyer, avec un cadre « Bon pour accord ». Marquez-le ensuite envoyé, puis accepté ou refusé. Un devis accepté peut devenir un brouillon de facture. L'app est sur l'accueil du profil et dans chaque gestion. Si elle n'apparaît pas : le module Devis doit être vendu à la société (espace éditeur), ouvert sur le code de gestion, et permis à l'utilisateur." },
  { id: "prix-clients", publics: equipe, question: "Comment fixer un prix de vente par client ?", mots: "tarif client crèche bébé moyen grand petite enfance nombre éléments prix entrée plat garniture dessert élément repas livré", page: "/gestion/:id/clients",
    reponse: "Dans Ma gestion › Clients, ouvrez un client puis choisissez comment le facturer : au repas, au nombre d'éléments (1, 2, 3 éléments… pour la petite enfance et les goûters, comptés d'après la commande), ou à l'élément (entrée, plat, garniture, laitage, dessert…), pour chaque service de la gestion. Indiquez un prix HT par type de convive et la TVA. Au repas, une case vide reprend le tarif général ; à l'élément, mettez 0 pour ce qui est offert. Les prix servent aux prochaines factures ; mettez à jour les brouillons déjà préparés." },
  { id: "chiffres-n-1", publics: equipe, question: "Comment remplir les chiffres de l'année dernière ?", mots: "n-1 année précédente historique importer excel reprise", page: "/gestion/:id/compte/n-1",
    reponse: "Dans Ma gestion › Compte du mois › Chiffres N-1, remplissez les cases ou importez le modèle Excel, avec une ligne par poste et une colonne par mois. Une case vide reprend les données de l'application, si elle en a." },
  { id: "budget", publics: equipe, question: "Où voir le coût du repas, le budget et le rapport ?", mots: "coût de revient seuil rentabilité rapport egalim ma cantine imprimer pilotage", page: "/gestion/:id/rapport",
    reponse: "Le tableau de bord du site donne le coût de revient par repas. Dans Ma gestion › Pilotage, Budget compare le prévu au réalisé et Rapport et EGalim s'imprime pour la période choisie, avec les chiffres utiles à la télédéclaration « ma cantine »." },
  { id: "analyse", publics: equipe, question: "Comment comparer tous mes sites ?", mots: "consolidé cumul synthèse secteur données plusieurs codes", page: "/gestion",
    reponse: "L'analyse consolidée (sur l'accueil, ou dans « Mes gestions ») cumule vos codes de gestion ou les montre un par un, au mois ou depuis janvier. « Données des gestions » donne le détail de toutes les saisies. Pour modifier une saisie, il faut ouvrir la gestion du site." },

  /* ----- HACCP ----- */
  { id: "haccp", publics: equipe, question: "Que faut-il relever chaque jour pour l'HACCP ?", mots: "pms température nettoyage relevé enceinte frigo chambre froide hygiène quotidien", page: "/haccp/:id",
    reponse: "Le tableau de bord HACCP montre ce qui manque aujourd'hui : températures des enceintes, nettoyages, cuissons et refroidissements, plats témoins, réceptions. Une valeur hors limites ouvre automatiquement une non-conformité. Les seuils et le plan de nettoyage se règlent dans Paramétrage HACCP." },
  { id: "seuils", publics: equipe, question: "Quelles sont les températures à respecter ?", mots: "seuil limite degrés froid chaud cuisson refroidissement surgelé congélateur maintien remise en température liaison réglementation quelle température cuire degré", page: "/haccp/:id/parametres",
    reponse: "Valeurs proposées par défaut dans l'application :\n- produits frais à réception : 4 °C maximum ;\n- surgelés : -18 °C maximum ;\n- cuisson à cœur, remise en température et maintien au chaud : 63 °C minimum ;\n- refroidissement : de 63 °C à 10 °C en moins de 2 heures.\n\nVotre plan de maîtrise sanitaire peut prévoir d'autres limites : elles se règlent dans Paramétrage HACCP." },
  { id: "temperatures", publics: equipe, question: "Comment saisir les températures des frigos ?", mots: "relevé enceinte chambre froide congélateur réfrigérateur matin soir", page: "/haccp/:id/temperatures",
    reponse: "Dans HACCP › Températures, saisissez la valeur de chaque enceinte et enregistrez. Hors limites, indiquez ce que vous avez fait (produits déplacés, technicien appelé…) : une non-conformité s'ouvre automatiquement. Les enceintes et leurs limites se règlent dans Paramétrage HACCP." },
  { id: "receptions", publics: equipe, question: "Comment enregistrer une réception dans l'HACCP ?", mots: "marchandise camion livraison fournisseur lot dlc emballage contrôle arrivage", page: "/haccp/:id/receptions",
    reponse: "Dans HACCP › Réception et lots, indiquez le fournisseur, la température du camion, les points vérifiés, puis les produits avec leur lot et leur DLC. Si vous passez par un bon de commande fournisseur, validez plutôt la réception sur ce bon : elle s'enregistre ici toute seule." },
  { id: "cuissons", publics: equipe, question: "Comment enregistrer une cuisson ou un refroidissement ?", mots: "cellule à cœur sonde réchauffe heure début fin", page: "/haccp/:id/cuissons",
    reponse: "Dans HACCP › Cuissons et refroidissement, choisissez la recette et l'étape, puis les températures et les heures de début et de fin. L'application compare aux seuils et ouvre une non-conformité en cas d'écart." },
  { id: "nettoyage", publics: equipe, question: "Comment suivre le plan de nettoyage ?", mots: "désinfection ménage tâche zone produit fréquence plonge", page: "/haccp/:id/nettoyage",
    reponse: "Dans HACCP › Nettoyage et désinfection, marquez chaque tâche du jour « Fait » ou « Non fait ». Les zones, les produits, les méthodes et les fréquences se règlent dans Paramétrage HACCP." },
  { id: "controles", publics: equipe, question: "Où noter l'huile de friture, les nuisibles et les analyses ?", mots: "contrôle périodique dératisation friteuse maintenance formation microbiologique échéance", page: "/haccp/:id/controles",
    reponse: "Dans HACCP › Contrôles périodiques : type, date, résultat, prestataire et date du prochain contrôle. Les échéances sont rappelées en haut de la page." },
  { id: "plats-temoins", publics: equipe, question: "Comment enregistrer les plats témoins ?", mots: "échantillon 5 jours conservation 80 g destruction", page: "/haccp/:id/plats-temoins",
    reponse: "Dans HACCP › Plats témoins, choisissez la date et le repas, cochez les plats prélevés et enregistrez. Il faut au moins 80 g de chaque plat, gardés 5 jours entre 0 et 3 °C. L'application signale ceux à détruire." },
  { id: "non-conformites", publics: equipe, question: "Comment traiter une non-conformité ?", mots: "nc écart action corrective clôturer ouverte refus", page: "/haccp/:id/non-conformites",
    reponse: "Dans HACCP › Non-conformités, ouvrez la fiche et décrivez l'action corrective pour la clôturer. Vous pouvez aussi en déclarer une à la main." },
  { id: "tracabilite", publics: equipe, question: "Comment retrouver où est parti un lot ?", mots: "traçabilité rappel produit alerte lot client livré ascendante descendante", page: "/haccp/:id/tracabilite",
    reponse: "Dans HACCP › Traçabilité, tapez le numéro de lot : vous obtenez les recettes concernées et les établissements livrés, avec l'heure et la température. La recherche marche aussi dans l'autre sens, d'un repas vers ses lots." },
  { id: "registre", publics: equipe, question: "Que montrer lors d'un contrôle sanitaire ?", mots: "registre ddpp inspection vétérinaire imprimer pdf services", page: "/haccp/:id/registre",
    reponse: "Dans HACCP › Registre imprimable, choisissez la période et les rubriques, puis « Imprimer / PDF »." },

  /* ----- Espace éditeur ----- */
  { id: "editeur-societe", publics: ["editeur"], question: "Comment ouvrir l'accès à une nouvelle société ?", mots: "créer client nouvelle base administrateur lien", page: "/editeur/nouvelle",
    reponse: "« Nouvelle société » : nom, identifiant (le début de son adresse), administrateur, fin d'abonnement et modules vendus. L'application crée une base vierge à part et affiche le lien d'accès de l'administrateur, valable 7 jours et une seule fois." },
  { id: "editeur-modules", publics: ["editeur"], question: "Comment changer les modules d'une société ou la suspendre ?", mots: "vendre abonnement impayé bloquer rétablir fiche", page: "/editeur",
    reponse: "Ouvrez la société dans la liste. Sa fiche permet de cocher les modules vendus, de changer la fin d'abonnement et de suspendre l'accès : plus personne ne se connecte, les données restent intactes et l'accès se rétablit en un clic." },
  { id: "editeur-lien", publics: ["editeur"], question: "L'administrateur d'une société a perdu son accès, que faire ?", mots: "mot de passe oublié lien expiré renvoyer", page: "/editeur",
    reponse: "Sur la fiche de la société, partie « Administrateurs de la société », cliquez sur « Nouveau lien d'accès ». Il annule le précédent." },
  { id: "editeur-ia", publics: ["editeur"], question: "Qui paie l'IA et les e-mails des sociétés ?", mots: "clé api claude smtp coût facturation",
    reponse: "Chaque société utilise sa propre clé et son serveur d'e-mails, réglés dans ses paramètres. Les vôtres (fichier .env) ne lui servent que si vous cochez « Peut utiliser mon serveur d'e-mails et ma clé IA » sur sa fiche." },
  { id: "editeur-maj", publics: ["editeur"], question: "Comment mettre à jour toutes les sociétés ?", mots: "version mise à jour installer base", page: "/editeur/mise-a-jour",
    reponse: "« Mise à jour » installe la nouvelle version, met à jour la base de chaque société, puis redémarre l'application." },
  { id: "editeur-securite", publics: ["editeur"], question: "Comment protéger mon accès éditeur ?", mots: "code 6 chiffres téléphone double authentification mot de passe", page: "/editeur/securite",
    reponse: "Dans « Sécurité », activez le code à 6 chiffres de votre téléphone. Si vous perdez le téléphone, la commande « npm run editeur -- acces » sur le serveur recrée l'accès sans code." },
];

/* ----- Site public : reprend les textes du site, pour ne rien promettre d'autre ----- */
const FICHES_SITE: FicheAide[] = [
  { id: "site-presentation", publics: ["visiteur"], question: `Que fait ${NOM_LOGICIEL} ?`, mots: "logiciel présentation quoi sert fonctionnalités c'est quoi découvrir",
    reponse: `${NOM_LOGICIEL} est un logiciel de gestion pour la restauration collective, cuisines centrales et restaurants sur place. Il couvre les commandes des clients, les menus et recettes, la production, les livraisons, l'HACCP, les achats et la gestion du site. Une commande saisie par un client sert ensuite à la production, aux achats, à la livraison et à la facture, sans être recopiée.` },
  { id: "site-modules", publics: ["visiteur"], question: "Quels sont les modules ?", mots: "liste module option carte choix",
    reponse: `Il y a ${MODULES.length} modules à la carte : ${MODULES.map((m) => m.libelle).join(", ")}. Vous ne prenez que ceux dont vous avez besoin.` },
  { id: "site-metiers", publics: ["visiteur"], question: `À qui s'adresse ${NOM_LOGICIEL} ?`, mots: "métier école crèche ehpad entreprise hôpital public cible",
    reponse: METIERS.map((m) => `${m.nom} : ${m.texte.replace(/^./, (c) => c.toLowerCase())}.`).join(" ") },
  { id: "site-connexion", publics: ["visiteur"], question: "Comment me connecter à l'espace de ma société ?", mots: "connexion login identifiant adresse espace client accès commander",
    reponse: "Allez à [Se connecter](#connexion) et tapez l'identifiant de votre société, c'est-à-dire le début de son adresse. Pour commander des repas, passez plutôt par le lien envoyé par votre cuisine." },
  { id: "site-prix", publics: ["visiteur"], question: "Combien ça coûte ?", mots: "prix tarif abonnement devis coût essai gratuit démonstration démo contact commercial",
    reponse: "Les tarifs ne sont pas publiés sur ce site et je ne peux pas vous en donner. Le logiciel se prend module par module, donc le prix dépend de ce que vous choisissez." },
  ...SOLUTIONS.map((s): FicheAide => ({ id: `site-${s.cle}`, publics: ["visiteur"], question: `Que propose la partie ${s.nom} ?`, mots: `${s.titre} ${s.points.join(" ")}`,
    reponse: `${s.texte} Vous y trouvez notamment : ${s.points.map((x) => x.replace(/^[A-ZÀ-Ü](?=[a-zà-ü])/, (c) => c.toLowerCase())).join(" ; ")}.` })),
  ...QUESTIONS.map((q, i): FicheAide => ({ id: `site-question-${i + 1}`, publics: ["visiteur"], question: q.question, mots: q.reponse, reponse: q.reponse })),
];

export const FICHES_AIDE: FicheAide[] = [...FICHES_APPLICATION, ...FICHES_SITE];

/** Questions proposées à l'ouverture du tchat. */
export const SUGGESTIONS: Record<PublicAide, string[]> = {
  visiteur: ["site-presentation", "site-modules", "site-question-1", "site-question-6"],
  connexion: ["connexion-equipe", "mot-de-passe-oublie", "client-connexion"],
  equipe: ["commandes-recues", "production", "commander-fournisseur", "haccp"],
  client: ["passer-commande", "modifier-commande", "menus-client"],
  chauffeur: ["chauffeur-tournee", "chauffeur-probleme", "chauffeur-gps"],
  editeur: ["editeur-societe", "editeur-modules", "editeur-ia"],
};
