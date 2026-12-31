# Repasto : gestion des commandes de cuisine centrale

Application web organisée en espaces :

- **Siège** (connexion principale, `/admin`) : établissements clients, codes de gestion et modules ouverts par chacun, fiches recettes et référentiels, utilisateurs, paramètres, mise à jour ; ouverture en un clic de la cuisine centrale ou de la gestion de chaque site.
- **Modules ouverts par un code de gestion** : *Cuisine centrale* (commandes, menus, production, livraisons, tournées, chauffeurs, véhicules, fiches recettes et référentiels), *HACCP* et modules de gestion (effectifs, achats et stocks, frais généraux, personnel et paie, ventes, facturation, budget et rapport), cochés par l'administrateur à la création du code.
- **Référentiels et cuisine** : types de convives, fournisseurs, catalogue produits, fiches recettes avec grammages par type de convive (rédaction assistée par IA, fiches associées comme la sauce d’un plat), établissements (jours et repas servis 7j/7 midi et soir, heure limite, nombre de plats au choix, coefficient de portion), menus, commandes reçues, plan de production.
- **Prévisionnel** (Commandes reçues) : colonnes « Prévi. » et « Réel » en nombre de repas par client. « Générer le prévisionnel » reprend les commandes réelles d'un jour passé, ou jour par jour celles d'une semaine passée, pour tous les clients ou les clients cochés, sur le jour affiché ou toute sa semaine. Le plan de production, les conditionnements et les besoins d'achats se calculent au choix sur le réel ou sur le prévisionnel : les repas prévus sont alors répartis sur les plats du menu d'après les habitudes du jour de référence (composantes prises, part végétarienne, options, textures). Les livraisons et les factures restent sur le réel. Les colonnes Épicerie, Stock de secours et Pique-nique sont en place, leur saisie viendra avec les autres prestations.
- **Menus multiples** : plusieurs menus (« Menu principal », « Menu EHPAD »…) gérés en onglets ; chaque menu peut être attribué à un code de gestion, qui le modifie alors lui-même depuis son espace (« Menus du site ») ; chaque établissement est rattaché au menu qu'il commande.
- **HACCP / plan de maîtrise sanitaire** (`/haccp/cuisine` pour la cuisine centrale, `/haccp/<site>` pour un site en gestion) : tableau de bord du jour (relevés manquants, nettoyages à faire, plats témoins, non-conformités, lots à DLC proche, conformité sur 30 jours) ; réception des marchandises (liste de contrôle paramétrable, température du camion et des produits, lots, DLC, origine, refus) qui crée les lots et alimente le stock ; relevés de températures des enceintes ; cuissons, refroidissements rapides, remises en température et maintien au chaud avec contrôle automatique des seuils ; plats témoins tirés de la production du jour (5 jours de conservation, alerte de destruction) ; plan de nettoyage et de désinfection par zone et fréquence ; contrôles périodiques (huile de friture, nuisibles, analyses, maintenance, formation) avec échéances ; températures de livraison saisies par les chauffeurs ; non-conformités ouvertes automatiquement à chaque écart, clôturées avec une action corrective ; registre imprimable par période pour les contrôles officiels ; tout est paramétrable (seuils, durées, enceintes, plan de nettoyage, listes).
- **Traçabilité** : les lots reçus sont affectés à la production du jour (calculée depuis les commandes passées sur les menus, consommation le lendemain), automatiquement par DLC la plus courte ou à la main ; recherche descendante (un lot → recettes → établissements livrés avec heure et température de livraison) et ascendante (un repas livré → lots utilisés).
- **Site de commande des établissements** (`/client`) : commande des quantités par plat, type de convive et texture, jusqu'à l'heure limite propre à chaque établissement.
- **Livraisons** (`/livraisons`, livraison la veille de la consommation) : assistant de tournées qui calcule les meilleures tournées à partir des adresses géolocalisées (7 h maximum du départ au retour, heures limites, capacité des camions, avec ou sans péage, gain affiché), assistant pour toutes les tournées ou une seule, horaires de réception de chaque client (à partir de, avant, fermeture), carte routière OpenStreetMap avec stations-service (prix des carburants) et bornes de recharge le long des trajets, fiche véhicule avec catalogue de modèles (Iveco Daily, Renault Master…), dimensions L × l × H, énergie et autonomie, tournées types, plan de livraison du jour en glisser-déposer (affectation chauffeur et véhicule, horaires recalculés, conflits signalés), feuilles de route et bons de livraison imprimables. Côté chauffeur : carte de la tournée avec sa position en direct, bouton « Signaler un problème » (bouchon, accident, panne…) avec estimation automatique du retard et alerte sur le tableau de bord de la cuisine.
- **Espace chauffeur** (`/chauffeur`, pensé pour téléphone, installable sur l'écran d'accueil) : connexion par QR code personnel sans mot de passe, navigation Google Maps / Waze par arrêt et itinéraire complet, départ avec relevé de température du caisson, validation de chaque livraison (température produits ≤ 3 °C, réceptionnaire, réserves), suivi en direct côté cuisine.
- **Interface cuisine en direct** : actualisation automatique, statut des commandes modifiable en un clic, recherche et filtres instantanés.
- **Espace gestion des sites en autogestion** (`/gestion`) : accès par code de gestion et mot de passe délivrés par l'administrateur ; saisie des effectifs (une colonne par type de convive et un onglet par service choisis à la création du code : petit-déjeuner, collation, déjeuner, goûter, dîner), des achats (factures fournisseurs, qualité EGalim) envoyés au siège à chaque décade avec contrôle par l'administrateur et export CSV, des stocks (inventaire détaillé par produit), un **compte du mois** à trois colonnes (N-1, FDM pour l'estimation de fin de mois, Compte pour les factures contrôlées par le siège) avec les factures hors denrées (PDF ou photo jointe, plusieurs rubriques ; cases remplies depuis une facture électronique Factur-X, UBL ou CII, ou par l'IA à la demande) et les provisions (un mois ou chaque mois) qu'une facture vient remplacer, les denrées par famille (stock, achats, cessions, consommation, jours de stock), les cessions entre sites ou depuis le siège (comptées une fois acceptées) et la clôture du mois (terminé par le site, validé par le directeur, verrouillé par le siège, il sert de N-1 l'année suivante), du personnel (masse salariale chargée selon des profils de taux de charges paramétrables, primes et heures réelles, missions d'intérim provisionnées puis comparées à la facture de l'agence, ETP, total du journal de paie, saisi ou importé d'un fichier Excel ou CSV, qui remplace le calcul une fois connu) et des ventes (TVA paramétrable) ; facture mensuelle des repas au client calculée d'après les effectifs (prix par service et type de convive), factures exceptionnelles et factures de mise à disposition (MAD) de personnel au coût horaire chargé, numérotées, imprimables en PDF, annulables par avoir et comptées dans le chiffre d'affaires ; option « cuisine centrale » donnant aussi accès à l'application cuisine ; tableau de bord, coût de revient complet du repas, seuil de rentabilité, budget, rapport imprimable et bilan EGalim ; vue consolidée de tous les sites pour l'administrateur.

À l'heure limite, les commandes se verrouillent automatiquement. Le plan de production calcule alors :

1. les portions à produire par recette, convive et texture ;
2. les besoins en matières premières (somme des portions × grammage × coefficient de l'établissement × (1 + taux de perte)) ;
3. les quantités à commander après déduction du stock, par fournisseur et en conditionnements ;
4. les bons d'allotissement par établissement, dans l'ordre des tournées ;
5. les étiquettes (estampille avec numéro d'agrément, lot, allergènes, date de fabrication, DLC).

« Générer la production » calcule les conditionnements et les poids d'un ou plusieurs jours et les **enregistre** dans « Plans enregistrés » (une nouvelle version seulement si quelque chose a changé). Le plan s'affiche aussi en onglets et peut être **enregistré** : il est figé tel quel (versions successives conservées) et reste consultable et imprimable dans « Plans enregistrés », même si les recettes ou les commandes changent ensuite. Le numéro d'agrément et les mentions d'étiquette se règlent dans Siège > Paramètres.

## Comptes et droits

| Rôle | Accès |
| --- | --- |
| Administrateur | Tout, dont la gestion des utilisateurs |
| Directeur de secteur, Chef de secteur (droit « Direction de secteur ») | Espace Direction (`/direction`) : crée et règle les codes de gestion de son secteur (dans la limite des modules que l'administrateur lui ouvre), ouvre la gestion de ses sites, analyse consolidée du secteur, vise les envois de factures avant le contrôle du siège ; ni cuisine centrale ni HACCP |
| Autres fonctions de l'équipe (contrôleur de gestion, comptable, gestionnaire de paie, chef de production, chef de cuisine, magasinier…) | Ce que l'administrateur choisit dans **Utilisateurs** : chaque module de la cuisine et chaque module des gestions en « aucun », « voir » ou « modifier », et le contrôle de gestion (factures des sites, contrôle des comptes, clôture, cessions). La fonction préremplit ces accès (`lib/droits.ts`) |
| Comptes cuisine centrale (Directeur de cuisine centrale, Chef de cuisine, Chef gérant, Chargé de clientèle…) | Uniquement les parties du module cuisine centrale cochées par l'administrateur : Production (commandes, menus, plans), Livraisons, Clients, Fiches et référentiels, HACCP |
| Chauffeur | Uniquement ses tournées, depuis son téléphone |
| Site en gestion | La gestion de son site, connexion par code de gestion ; plus l'application cuisine si l'option « cuisine centrale » est cochée |
| Établissement | Uniquement les commandes des sites auxquels son adresse e-mail est autorisée, jusqu'à l'heure limite |

**Fonctions et droits** (Siège › Utilisateurs) : l'administrateur choisit la fonction (Administrateur, Directeur de secteur, Chef de secteur, Directeur de cuisine centrale, Chef de cuisine, Chef gérant, Chargé de clientèle). Elle pré-coche des droits, que l'administrateur ajuste librement : Administration complète, Direction de secteur, Production, Livraisons, Clients, Fiches et référentiels, HACCP. Chaque page et chaque action vérifie le droit correspondant ; le menu n'affiche que les parties autorisées. Une barre de recherche et des filtres (par fonction, comptes non activés, désactivés) aident à retrouver un compte.

**Codes de gestion attribués** : à la création ou à la modification d'un compte, l'administrateur coche un ou plusieurs codes de gestion. Elle ne voit pas les autres codes. L'équipe d'une cuisine centrale arrive à la connexion sur ses apps et la journée de la cuisine ; un compte qui n'a que d'autres sites (chef gérant…) arrive sur ses apps et la synthèse de ses codes. Pour un directeur, les codes cochés sont ceux dont il devient le directeur. Le code de gestion du site ouvert est affiché en haut de l'accueil, puis en haut à gauche de l'écran dans chaque app (une liste permet d'en changer quand la personne en a plusieurs).

**Accueil en apps** : à la connexion, chaque personne arrive sur un fond d'écran : l'heure, les chiffres du jour, une recherche et une icône de couleur par module (Production, Livraisons, Clients, HACCP…). Le détail de son tableau de bord est en dessous. Trois pastilles changent le fond d'écran (bleu, gris nuit, vert) ; le choix est gardé sur l'appareil. Un clic ouvre l'app dans un onglet en haut de l'écran. La recherche rapide (Ctrl ou ⌘ + K) trouve les pages de toutes les apps. Les apps et leurs pages sont décrites dans `lib/espaces.ts`, selon le rôle, les droits, les codes de gestion et les modules vendus.

**Navigation par onglets** : tout est en haut de l'écran, sans menu à gauche. La première ligne a un onglet par app ouverte, qui garde sa dernière page ; « Accueil » ramène aux tuiles, le bouton « + » ouvre n'importe quelle app, et le compte et la déconnexion sont à droite. La deuxième ligne a un onglet par page de l'app ; celles qui ne tiennent pas dans la largeur sont sous « Plus ». Une app qui a beaucoup de pages (Ma gestion, HACCP) les range en parties, affichées avant les pages. Le code est dans `components/MenuApps.tsx`, `OngletsTravail.tsx` et `OngletsPages.tsx`.

**Ma gestion** : dans un code de gestion, le compte du mois, le pilotage et les saisies sont réunis dans une seule app, avec une partie pour chacun ; les onglets montrent les pages de la partie choisie. Une page rejoint une partie par son champ `onglet` dans `lib/espaces.ts`.

**Prix de vente par client** (Ma gestion › Clients, pour une cuisine centrale) : chaque client livré se facture au repas, au nombre d'éléments du repas (« Déjeuner · 2 éléments », pour la petite enfance et les goûters ; compté d'après la commande) ou à l'élément (entrée, plat, garniture… de chaque service), pour les services cochés dans les réglages du site, avec un prix HT par type de convive. Au repas, une case vide reprend le tarif général de Factures › Tarifs. Ces prix servent aux factures des clients livrés et au compte du mois.

**Devis** (app Devis d'un code de gestion, module `devis`) : devis adressé à un client existant ou à un prospect, avec des repas (nombre par jour × jours, au prix du client ou au tarif général), des lignes libres, une remise et un acompte en pourcentage. Les prestations (buffet froid, cocktail, plateau-repas…) sont dans `lib/prestations.ts` ; leur menu se compose par rubrique avec les fiches recettes (ou un plat libre), avec le coût matière par personne, jamais imprimé. Statuts : brouillon, envoyé, expiré (calculé d'après la date de validité), accepté, refusé. Un devis accepté peut préparer un brouillon de facture exceptionnelle du même montant. Calculs dans `lib/devis.ts`, actions dans `lib/actions-devis.ts`.

**Installation sur l'écran d'accueil** : chaque espace s'installe depuis le navigateur, sans App Store ni Play Store (Safari sur iPhone : Partager › Sur l'écran d'accueil ; Chrome sur Android : menu › Installer l'application). L'icône rouvre l'espace depuis lequel elle a été ajoutée, en plein écran : équipe et siège, client, chauffeur, gestion ou éditeur. L'adresse doit être en HTTPS. Les noms, pages d'ouverture et icônes sont dans `lib/installation.ts`.

**Menu sur téléphone** : la barre du bas donne l'accueil et les apps principales (nom court : `titreCourt` dans `lib/espaces.ts`). Son bouton « Menu », présent sur toutes les pages, ouvre un panneau avec toutes les apps et le compte. Les pages de l'app sont en onglets en haut, à faire défiler de côté. Sur tablette, la navigation est la même que sur ordinateur.

**Téléphone et tablette** : quand un tableau est plus large que l'écran, `components/TableauxMobiles.tsx` l'affiche en fiches (une par ligne) sur téléphone, ou le fait défiler de côté avec la première colonne figée. Sur tablette, seules les lignes à remplir passent en fiches. Pour garder un tableau en grille, ajoutez `data-tableau="defile"`. Les règles sont dans `lib/tableaux-mobiles.ts`.

**Ouverture d'une gestion et retour au profil** : pour entrer dans une gestion (depuis « Mes gestions », le siège, la direction ou la liste « Changer d'établissement »), une page demande de valider le code de gestion, pré-rempli. Tant que la gestion est ouverte, tous les modules (cuisine centrale, livraisons, fiches et référentiels, commandes fournisseurs, HACCP, saisies) sont les apps de cette gestion et ne concernent qu'elle. Le bouton « Mon profil », en haut de l'écran, referme la gestion et ramène au profil (siège, direction ou accueil de l'équipe) pour en choisir une autre. Le nom de l'onglet du navigateur reprend la page puis le code et le nom de la gestion ouverte (ou le nom du profil).

**Lien de connexion** : en créant un compte sans mot de passe, l'administrateur obtient un lien (`/invitation/…`, valable 7 jours, une seule fois) à remettre à la personne. Elle choisit son mot de passe et arrive directement dans son espace. Le même bouton sert pour un mot de passe oublié (un nouveau lien annule le précédent). « Supprimer ce compte » (avec confirmation) supprime définitivement un compte ; pour une absence temporaire, décochez plutôt « Compte actif ». Avec un serveur SMTP configuré, le lien peut aussi partir par e-mail.

## Module Commandes fournisseurs

Relié au module **Fiches et référentiels** (catalogue produits, fournisseurs, fiches recettes), au **HACCP** et aux **achats** des codes de gestion.

- **Besoins et propositions** (cuisine centrale) : commandes des clients × fiches recettes × grammages par type de convive (+ taux de perte), moins le stock et ce qui est déjà commandé, plus le réassort des produits sous leur stock minimum. Un bon de commande brouillon par fournisseur, avec la date de livraison calculée (délai, jours de livraison, heure limite, production à J-1) et l'alerte de franco.
- **Bons de commande** : création manuelle ou depuis les besoins, ajout de produits du catalogue, frais de port sous le franco, duplication, annulation, bon imprimable (PDF).
- **Envoi** selon la fiche fournisseur : e-mail avec le bon de commande (SMTP), **EDI** (fichier EDIFACT ORDERS D96A avec GLN et EAN, à déposer sur la plateforme EDI du fournisseur), portail ou téléphone. Accusé de réception du fournisseur (n° de confirmation, date confirmée).
- **Réception** : quantités et prix facturés, n° de lot, DLC, température, refus avec motif. Elle met à jour le stock et les prix du catalogue (historique : **mercuriale**), crée la réception et les lots dans le HACCP (traçabilité, non-conformité pour chaque refus) et, pour un code de gestion avec le module Achats, la facture d'achat de denrées (par famille, avec la catégorie EGalim).
- **Fiches et référentiels → commandes** : sur la fiche fournisseur, mode d'envoi, e-mail de commande, franco, frais de port, jours de livraison, heure limite, n° client, GLN ; sur la fiche produit, référence, EAN, TVA, stock minimum, plus l'historique des prix et des commandes.
- **Droits** : droit « Commandes fournisseurs » pour les comptes de l'équipe ; modules « Fiches et référentiels » et « Commandes fournisseurs » cochables sur chaque code de gestion (un site commande pour lui-même ; les besoins calculés restent à la cuisine centrale). GLN de la cuisine dans Siège › Paramètres.

Mots de passe hachés (scrypt), sessions de 14 jours en cookie `httpOnly`, blocage de 15 minutes après 5 essais ratés. Chaque page et chaque action vérifie le rôle côté serveur. Au premier lancement (base vide), la page de connexion crée le compte administrateur.

Les établissements n'ont pas de mot de passe : chaque établissement a un lien d'accès (`/acces/…`, régénérable). L'administrateur y autorise des adresses e-mail. Le client reçoit un lien de connexion à usage unique valable 15 minutes (envoi SMTP via `SMTP_URL` et `MAIL_FROM`). Une adresse peut être autorisée sur plusieurs sites. Chaque client est rattaché à un **code de gestion** : un compte de l'équipe ne voit et ne crée dans l'onglet Clients que les clients de ses codes attribués (ou de la gestion ouverte) ; sans code attribué, il ne voit aucun client. Il en va de même dans le module cuisine centrale : tableau de bord, commandes reçues, plan de production, plans enregistrés et livraisons (plan du jour, assistant, feuilles de route, tournées types) ne montrent que ses clients. Les tournées restent communes : leurs horaires sont calculés avec tous les arrêts, et les réorganisations de toutes les tournées restent réservées à l'administrateur. L'administrateur voit tous les clients et peut rattacher ceux qui n'ont pas encore de code. Les menus s'impriment en PDF depuis « Menus à imprimer », avec allergènes et produits en option.

## Module Allotissement (cuisine centrale et livraisons)

App **Allotissement** (droit Allotissement, et dans les apps des codes de gestion cuisine centrale) :

- **Local et étagères** : dimensions du local, porte sectionnelle, accès production, accès plonge, format des étagères et des caisses. L'application calcule l'implantation (rangées le long des murs, îlots dos à dos, allées, dégagement devant chaque porte, allée principale quai → production, étagères près de la plonge utilisées en dernier).
- **Au numéro** ou **normal** ; option « chaque tournée à une place précise » : les tournées dont le chauffeur arrive le plus tôt sont au plus près de la porte sectionnelle (heures dans *Tournées et chauffeurs*, 30 min avant le départ par défaut).
- **Clients et agréments** : berceaux / couverts → nombre de caisses. Gros clients en bas, micro-crèches et petits clients en haut.
- **Plan et vue 3D** : étagères et caisses de chaque client (cliquer, tourner, zoomer), plan imprimable par étagère et liste au numéro.
- **Nouvelle ouverture** : place proposée pour la nouvelle crèche ; si un client plus petit est plus bas, proposition de le remonter ; réorganisation complète si plus de place d'un seul tenant ; avis de l'IA (Claude) si la clé API est branchée.
- **Lien chauffeurs** : sur son téléphone, le chauffeur voit le numéro d'allot de chaque client et signale les non-conformités au chargement. Au seuil (3 par défaut), le client passe en rouge et doit être validé dans **Contrôle de fin d'allot** ; un contrôle conforme solde les NC. Option « client à recontrôler » cochée client par client.

## Technologies

- Next.js 15 (React 19, TypeScript), rendu serveur et « server actions »
- PostgreSQL 14 ou plus, via Prisma 6
- nodemailer pour l'envoi des liens de connexion

## Installation sur Mac

Guide pas à pas : [INSTALLATION-MAC.md](INSTALLATION-MAC.md).

## Installation (résumé)

Prérequis : Node.js 20 ou plus (22 LTS conseillé), PostgreSQL 14 ou plus. Sur Mac Intel, Homebrew n’est plus pris en charge : voir le guide Mac (installateur Node.js + Postgres.app).

```bash
npm install
cp .env.example .env          # puis renseigner DATABASE_URL
npx prisma migrate deploy     # crée les tables
npm run db:seed               # facultatif : données d'exemple (efface la base !)
npm run demarrer              # http://localhost:3000 (comme npm run dev, + redémarrage après « Mise à jour »)
```

Mise à jour : bouton **Réglages › Mise à jour** dans l'admin (git pull, npm install, migrations, redémarrage via `npm run demarrer`), ou `npm run mise-a-jour` à la main.

Fiches recettes par IA : `ANTHROPIC_API_KEY` dans `.env` (ou `ant auth login`), modèle `claude-opus-5-5` (repli automatique côté serveur si le modèle décline une demande). Environ 5 à 15 centimes par fiche.

## Tchat d'aide (la marmite en bas à droite)

Présent sur toutes les pages : site public, connexion, application, espaces client et chauffeur, espace éditeur.

- **Réponses automatiques sans IA** : le tchat donne la fiche d'aide la plus proche de la question (fautes de frappe et synonymes compris) et le lien vers la page. Aucune clé, aucun coût, rien n'est envoyé à l'extérieur.
- **Fiches d'aide** : `lib/aide-fiches.ts`, une par question, avec le public concerné (visiteur, équipe, client, chauffeur, éditeur). À compléter quand un écran change ou quand une question revient souvent.
- La conversation reste dans l'onglet du navigateur et s'efface quand une autre personne se connecte.

## Tests automatiques

- `npm test` : calculs sans base de données (dates de livraison et de consommation, heure limite de commande, comptage des repas facturés, totaux de facture et avoirs, implantation des étagères et répartition des clients de l'allotissement).
- `npm run test:base` : tests avec la base (`DATABASE_URL`) : stock par espace, commandes retenues pour une facture, prévisionnel. Les données de test sont supprimées à la fin.
- Sur GitHub, le workflow « Tests » lance à chaque modification : vérification des types, `npm test`, migrations sur une base PostgreSQL neuve, contrôle du schéma, données d'exemple et `npm run test:base`.

## Espace Siège

- **Accueil** (`/admin`) : « À traiter » (envois à contrôler, décades non envoyées, mois à clôturer, charges refusées, comptes jamais activés, fiches à compléter), puis l'analyse des sites. Elle s'ouvre sur le dernier mois fini et se règle par mois, trimestre ou année, par directeur, type ou site, avec comparaison à la période précédente, à l'année précédente ou au budget. Le tableau des sites se trie, se filtre, laisse choisir ses colonnes et s'exporte en CSV. « Personnaliser » masque des blocs ; ce choix est retenu dans le navigateur.
- **Contrôle de gestion** suit l'ordre du mois : Suivi des saisies, Factures, Cessions, Contrôle des comptes, Clôture. Le mois choisi est gardé d'une étape à l'autre.
- **Suivi des saisies** (`/admin/gestion/suivi`) : avancement de chaque site sur une seule page, avec un message de relance à copier. Ouvert aussi aux comptes qui ont le droit « Clôture des mois ».
- La recherche rapide (Ctrl/⌘ + K) ouvre directement un site par son nom ou son code.

## Mise en production

```bash
npm ci
npx prisma migrate deploy
npm run build
TZ=Europe/Paris npm start     # port 3000 par défaut (PORT=8080 pour changer)
# ou, avec redémarrage automatique après « Mise à jour » (recompile avant de relancer) :
TZ=Europe/Paris npm run demarrer -- --prod
```

Tâche planifiée de verrouillage (les pages cuisine verrouillent aussi à l'ouverture) :

```cron
*/5 * * * * cd /chemin/vers/app && npm run verrouillage >> /var/log/verrouillage.log 2>&1
```

## Organisation du code

| Dossier | Contenu |
| --- | --- |
| `prisma/schema.prisma` | Modèle de données |
| `prisma/seed.ts` | Données d'exemple |
| `lib/actions.ts` | Toutes les actions d'enregistrement (formulaires) |
| `lib/production.ts` | Verrouillage automatique, calcul de production, coût et allergènes des recettes |
| `lib/dates.ts` | Dates de service et heures limites (heure de Paris) |
| `lib/constantes.ts` | Allergènes, composantes, régimes, textures, types d'établissement |
| `app/admin/*` | Écrans du siège |
| `app/commandes`, `app/production` | Écrans cuisine |
| `app/client/*` | Site de commande des établissements |
| `components/FormCommande.tsx` | Formulaire de commande (client et correction cuisine) |

## Prochaines étapes prévues

- Envoi des e-mails (confirmation, relance des établissements sans commande).
- Gestion des stocks (entrées, sorties automatiques à la production) et bons de commande fournisseurs.
- Bons de livraison signés électroniquement.
- Facturation mensuelle et export comptable.

## Vendre l'application à plusieurs sociétés

Une seule installation sert plusieurs sociétés de restauration collective. **Chaque société a sa propre base de données** (aucun risque qu'une société voie les données d'une autre) et sa propre adresse : `dupont.macommande.fr`, `martin.macommande.fr`… Le code est le même pour toutes : une mise à jour les fait toutes passer à la nouvelle version.

Sans réglage, rien ne change : l'application reste une installation pour une seule société, comme avant.

### Mise en place (une fois)

1. Créez une base vide pour le registre : `createdb editeur`.
2. Dans `.env`, ajoutez :
   ```
   EDITEUR_DATABASE_URL="postgresql://UTILISATEUR:MOTDEPASSE@localhost:5432/editeur"
   DOMAINE_PRINCIPAL="macommande.fr"      # localhost pour essayer sur ce Mac
   ```
   L'utilisateur PostgreSQL doit avoir le droit de créer des bases (c'est le cas avec Postgres.app).
3. Créez votre accès éditeur : `npm run editeur -- acces` (adresse e-mail et mot de passe).
4. Relancez l'application (`npm run demarrer`, ou `npm run demarrer -- --prod` en production : elle est recompilée).
5. Ouvrez l'espace éditeur : `https://editeur.macommande.fr` (pour essayer : `http://editeur.localhost:3000`).

Pour servir des clients sur Internet, il faut un serveur et un nom de domaine dont **tous les sous-domaines** pointent vers ce serveur (enregistrement DNS `*.macommande.fr`) avec Caddy ou nginx en frontal, qui transmet l'en-tête `Host`. Avec Caddy, chaque nouvelle société obtient son certificat HTTPS toute seule, à la première visite : Caddy demande d'abord à l'application si l'adresse est connue (`/certificat`).

```
{
    on_demand_tls {
        ask http://localhost:3000/certificat
    }
}
macommande.fr, editeur.macommande.fr {
    reverse_proxy localhost:3000
}
https:// {
    tls {
        on_demand
    }
    reverse_proxy localhost:3000
}
```

Avec nginx, il faut un certificat « wildcard » (`*.macommande.fr`).

Votre installation actuelle peut devenir une société comme les autres : *Nouvelle société › Avancé : brancher une base qui existe déjà*, avec l'adresse `DATABASE_URL` actuelle. Ses données sont gardées.

### Le site du logiciel

Le domaine principal (`https://macommande.fr`, pour essayer : `http://localhost:3000`) affiche le site du logiciel, en une seule page : présentation, modules et un bouton « Se connecter ».

- **Espace client** : le client tape l'identifiant (ou l'adresse) de sa société et arrive sur sa page de connexion, ou sur celle des codes de gestion.
- **Vous (propriétaire du logiciel)** : aucun lien n'est affiché. Tapez `editeur` dans le même champ (ou ouvrez `editeur.<domaine>`), puis votre e-mail, votre mot de passe et, une fois activé dans *Sécurité*, le code à 6 chiffres de votre téléphone. Téléphone perdu : `npm run editeur -- acces` sur le serveur recrée l'accès sans code.

Le nom du logiciel se change dans `lib/logiciel.ts` (site et application), les textes du site dans `lib/site-vitrine.ts`, la page dans `components/SiteVitrine.tsx`, le logo et les images dans `public/site/`. Sans le mode plusieurs sociétés, le site n'apparaît pas.

### Donner l'accès à une nouvelle société

Espace éditeur › **Nouvelle société** : nom, identifiant (début de son adresse), nom et e-mail de son administrateur, fin d'abonnement. L'application crée une base vierge (aucune donnée de démonstration) et le compte de l'administrateur, puis affiche son **lien d'accès** (valable 7 jours, une fois), à lui envoyer (ou envoyé par e-mail si `SMTP_URL` est dans votre `.env`). Il choisit son mot de passe et l'assistant **Premiers pas** le guide : entreprise et agrément, types de convives, clients, codes de gestion (autant qu'il veut, cuisine centrale ou non, chaque cuisine centrale avec son propre agrément), comptes de l'équipe, e-mails et IA.

**Modules vendus** : à la création (et sur la fiche), cochez les modules achetés (cuisine centrale, allotissement, HACCP, effectifs, achats…). La société ne voit et n'active que ceux-là : menus, pages et cases des codes de gestion. Le nom de la cuisine et son agrément ne sont demandés qu'à la création d'un code de gestion avec le module cuisine centrale.

Dans la fiche d'une société : chiffres d'usage (comptes, codes de gestion, clients, dernière connexion), nouveau lien d'accès pour un administrateur (mot de passe oublié), fin d'abonnement, domaine propre facultatif (`commandes.dupont.fr`), et **Suspendre l'accès** : plus personne ne peut se connecter, les données restent intactes, l'accès se rétablit en un clic.

### E-mails et IA de chaque société

Si l'hébergeur bloque les ports d'envoi (c'est le cas des VPS OVHcloud en « Local Zone », comme Madrid), mettez `brevo://` suivi d'une clé API Brevo à la place de l'adresse SMTP : l'envoi passe alors par HTTPS.

Chaque société renseigne son serveur d'e-mails (SMTP) et sa clé de l'API Claude dans *Siège › Paramètres, e-mails et IA*. Ceux de votre `.env` ne servent à une société que si vous cochez « Peut utiliser mon serveur d'e-mails et ma clé IA » sur sa fiche.

### Mises à jour et tâches planifiées

- Espace éditeur › **Mise à jour** : installe la nouvelle version, met à jour la base de **chaque** société, redémarre. Le bouton « Mise à jour » disparaît du siège des sociétés.
- `npm run editeur -- migrer` met à niveau toutes les bases à la main ; `npm run editeur -- liste` liste les sociétés.
- `npm run verrouillage` (tâche cron) verrouille les commandes de toutes les sociétés actives.
- `npm run db:seed` refuse de tourner en mode plusieurs sociétés (sauf `-- --demo-confirmee`), pour ne jamais mettre de démonstration chez un client.

### Données de test dans une société

`npm run donnees-test -- <identifiant>` ajoute à une société, pour des essais ou une démonstration :

- 18 clients fictifs, 4 menus, trois tournées et un an de commandes (plus trois semaines à venir) ;
- le code de gestion `TEST-CC`, « Cuisine centrale (test) », avec un an de gestion : salariés, intérim, effectifs, inventaires de fin de mois, achats, frais, factures clients, budget, stock, bons de commande et 30 jours de HACCP. Il n'a pas de mot de passe : l'administrateur l'ouvre depuis *Codes de gestion*.

Rien n'est effacé, et aucun client n'a d'adresse e-mail. Seuls les produits sans prix en reçoivent un. Le mois dernier reste à facturer et l'inventaire du mois en cours reste à faire, pour s'exercer.

`npm run donnees-test -- <identifiant> --retirer` retire tout cela, y compris ce que vous avez saisi pour ces clients et dans ce code ; les fiches recettes, produits, prix, fournisseurs et types de convives restent.

## Vider la base (repartir d'une application vierge)

Siège › Réglages › **Vider la base** : tapez `VIDER` puis validez. Tout est supprimé (clients, recettes, produits, fournisseurs, menus, commandes, tournées, codes de gestion, HACCP, comptes non administrateur), sauf les comptes administrateur (même mot de passe) et les taux de TVA / charges par défaut.

En ligne de commande, dans le dossier de l'application : `npm run db:vider` (demande de taper VIDER). Sauvegarde préalable possible : `pg_dump cuisine > sauvegarde.sql`.

Attention : `npm run db:seed` remet les données de démonstration (et efface tout).

## Commandes fournisseurs : catalogue et import de mercuriale

- **Catalogue de commande** (Commandes fournisseurs › Catalogue de commande) : recherche (nom, référence, EAN, famille, origine), filtres par fournisseur, famille (en un clic), label, « sans allergène », stock sous le minimum et « seulement mon panier », tri par nom / prix / fournisseur. Les quantités se saisissent en conditionnements ; le panier montre le total par fournisseur, la date de livraison et le franco restant. « Préparer » crée un bon de commande brouillon par fournisseur (ou complète le brouillon déjà ouvert chez lui).
- **Import de mercuriale** (Mercuriale › Importer un fichier Excel / CSV) : fichier .xlsx ou .csv du fournisseur (ligne de titre acceptée au-dessus des en-têtes). Les colonnes sont reconnues automatiquement (désignation, référence, EAN, prix HT du colis ou prix au kg / L, conditionnement, fournisseur, famille, TVA, origine) et peuvent être corrigées. L'aperçu montre pour chaque ligne : prix mis à jour (avec la variation), inchangé, nouveau produit ou ignorée (et pourquoi). Rien n'est modifié avant de cliquer sur « Importer ». Chaque prix importé est historisé dans la mercuriale. « Exporter » donne le catalogue actuel au format CSV, utilisable comme modèle.

## Profil d'un membre de l'équipe (directeur de cuisine centrale, chef gérant…)

L'accueil présente les apps autorisées à la création du compte (production, livraisons, clients, fiches, commandes fournisseurs, HACCP). L'app **Mes gestions** réunit la liste de ses codes de gestion et la synthèse de ses codes, au choix **cumulée** (tous mes codes) ou **code par code**, au mois ou en cumul depuis janvier. Le choix code par code existe aussi dans la vue consolidée de l'administrateur et de la direction.

**Données de mes gestions** (app « Mes gestions » de l'équipe et de la direction, « Codes de gestion » du siège) : consultation de toutes les saisies des codes de gestion attribués, par onglet (effectifs, achats et EGalim, frais généraux, ventes, factures, personnel, stocks), **cumulées** avec une colonne par code, ou **code par code**, au mois ou en cumul depuis janvier. Pour saisir, on ouvre le code de gestion.

Le menu d'un membre de l'équipe qui a des codes de gestion s'intitule « Mon profil » ; le module HACCP s'ouvre dans ce menu (plus d'écran séparé).

L'onglet **HACCP** des « Données de mes gestions » donne, cumulés ou par code : relevés de températures (et hors limites), réceptions (et non conformes), lots enregistrés, cuissons et refroidissements, plats témoins, nettoyages, contrôles périodiques et non-conformités, avec le détail des non-conformités encore ouvertes, des températures hors limites, des réceptions, des cuissons et des contrôles. Les codes « cuisine centrale » partagent le HACCP de la cuisine (compté une fois).

**Modules des codes attribués** : un compte de l'équipe **sans droit cuisine coché** a accès à tous les modules des codes de gestion qui lui sont attribués : un code « cuisine centrale » ouvre toute la cuisine (production, livraisons, clients, fiches et référentiels, commandes fournisseurs, et le HACCP de la cuisine si le code a le module HACCP), un autre code ouvre ses propres modules (saisies, HACCP du site, fiches, commandes fournisseurs). **Si des droits sont cochés**, ils limitent l'accès à ces seules parties (ex. chargé de clientèle : clients et production), même sur un code cuisine centrale. Un compte peut être créé sans droit coché s'il a au moins un code.
