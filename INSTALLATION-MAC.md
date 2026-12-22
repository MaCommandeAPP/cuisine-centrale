# Installer Repasto sur un Mac

Comptez environ 30 minutes la première fois. Toutes les commandes se tapent dans l'application **Terminal** (Applications > Utilitaires > Terminal), une ligne à la fois.

## 0. Vérifier votre Mac

Menu Pomme > **À propos de ce Mac** : il faut **macOS 11 (Big Sur) ou plus récent**. Le guide fonctionne sur les Mac Intel comme sur les Mac à puce Apple, sans Homebrew.

## 1. Installer les outils (une seule fois)

### Outils de développement Apple (contient Git)

```bash
xcode-select --install
```

Une fenêtre s'ouvre : cliquez sur **Installer** et attendez la fin (quelques minutes). Si le Terminal répond « already installed », passez à la suite.

### Node.js

1. Allez sur [nodejs.org/fr/download](https://nodejs.org/fr/download).
2. Choisissez la version **LTS 22**, système **macOS**, puis téléchargez le **programme d'installation (.pkg)** : x64 pour un Mac Intel, ARM64 pour une puce Apple.
3. Ouvrez le fichier téléchargé et suivez l'installation.

### PostgreSQL avec Postgres.app

1. Téléchargez Postgres.app sur [postgresapp.com/downloads.html](https://postgresapp.com/downloads.html) (version « Universal », valable pour Intel et puce Apple).
2. Glissez **Postgres** dans le dossier **Applications**, puis ouvrez-le.
3. Cliquez sur **Initialize** : le serveur démarre (pastille verte).
4. Rendez les commandes PostgreSQL disponibles dans le Terminal :

```bash
sudo mkdir -p /etc/paths.d && echo /Applications/Postgres.app/Contents/Versions/latest/bin | sudo tee /etc/paths.d/postgresapp
```

Le Terminal demande le mot de passe de votre session Mac (rien ne s'affiche pendant la frappe, c'est normal). **Fermez puis rouvrez le Terminal.**

5. Pour que la base démarre avec le Mac : dans Postgres.app, menu **Postgres > Settings** (Réglages), cochez **Start Postgres automatically after login**.

### Vérifier

```bash
node -v      # doit afficher v22…
git --version
psql --version
```

## 2. Créer la base de données (une seule fois)

Postgres.app doit être ouvert (pastille verte).

```bash
psql -c "CREATE USER cuisine WITH PASSWORD 'choisissez-un-mot-de-passe' CREATEDB;"
psql -c "CREATE DATABASE cuisine OWNER cuisine;"
```

Chaque commande doit répondre `CREATE ROLE` puis `CREATE DATABASE`.

## 3. Récupérer le code

```bash
cd ~/Documents
git clone https://github.com/MaCommandeAPP/cuisine-centrale.git
cd cuisine-centrale
```

GitHub demande de vous identifier la première fois : utilisez votre identifiant et un « personal access token » (GitHub > Settings > Developer settings > Personal access tokens), ou installez GitHub Desktop et clonez le dépôt depuis l'application.

## 4. Configurer et installer

```bash
cp .env.example .env
open -e .env
```

Dans le fichier qui s'ouvre, remplacez la ligne par (avec votre mot de passe de l'étape 2) :

```
DATABASE_URL="postgresql://cuisine:choisissez-un-mot-de-passe@localhost:5432/cuisine"
```

Enregistrez, fermez, puis :

```bash
npm install
npx prisma migrate deploy
npm run db:seed        # facultatif : charge les données d'exemple (efface le contenu de la base)
```

## 5. Lancer l'application

```bash
npm run demarrer
```

Ouvrez **http://localhost:3000** dans votre navigateur. Pour arrêter : `Ctrl + C` dans le Terminal.

`npm run demarrer` fait la même chose que `npm run dev`, et redémarre en plus l'application toute seule quand vous cliquez sur **Admin › Réglages › Mise à jour** (voir étape 6).

### Se connecter

- **Premier lancement sans données d'exemple** : la page de connexion propose de créer le compte administrateur.
- **Avec les données d'exemple** (`npm run db:seed`) : comptes de démonstration ci-dessous.

| Compte | E-mail | Mot de passe |
| --- | --- | --- |
| Administrateur | admin@demo.fr | demo-admin-2026 |
| Directeur de cuisine centrale (tous les droits cuisine) | cuisine@demo.fr | demo-cuisine-2026 |
| Chargée de clientèle (Clients et Production seulement) | clientele@demo.fr | demo-clientele-2026 |
| Chauffeur (sur téléphone) | chauffeur@demo.fr | demo-chauffeur-2026 |
| Directeur de secteur | directeur@demo.fr | demo-directeur-2026 |
| Site en gestion (page http://localhost:3000/gestion/connexion) | code GES-0001, GES-0002 ou GES-0003 (cuisine centrale) | demo-gestion-2026 |

Les comptes de l'équipe se créent ensuite dans **Administration > Utilisateurs** : choisissez la fonction, ajustez les droits cochés et laissez le mot de passe vide pour obtenir un **lien de connexion** à remettre à la personne (valable 7 jours) ; elle y choisit son mot de passe. Le module **Commandes fournisseurs** (menu de la cuisine centrale) contient des bons de démonstration : BC-2026-0002 est envoyé en EDI (bouton « Fichier EDI »), et « Besoins et propositions » calcule les commandes à partir des commandes clients des jours suivants. Le compte de démonstration chef@demo.fr (Chef de cuisine) n'est pas encore activé : cliquez « Générer le lien de connexion » sur sa fiche pour essayer.

**Organisation de l'application**

- **Page de connexion principale** (http://localhost:3000/connexion) : l'administrateur arrive dans l'**Administration**, où chaque partie est une app à ouvrir d'un clic : établissements clients, codes de gestion et leurs modules, fiches recettes, catalogue produits, fournisseurs, types de convives, utilisateurs, paramètres et mise à jour. Le tableau de bord ouvre en un clic la cuisine centrale ou la gestion de n'importe quel site.
- **Codes de gestion** (http://localhost:3000/gestion/connexion) : à la création d'un code (Administration › Codes et modules), cochez les modules qu'il ouvre : *Cuisine centrale* (commandes, menus, production, livraisons, tournées, chauffeurs, véhicules) et les modules de gestion (effectifs, achats et stocks, frais généraux, personnel et paie, ventes, facturation, budget et rapport). Un code qui n'ouvre que la cuisine centrale arrive directement dedans. Les modules se modifient à tout moment dans les réglages du site.
- **Comptes cuisine centrale** (Directeur de cuisine centrale, Chef de cuisine, Chef gérant, Chargé de clientèle) : accès aux seules parties du module cuisine centrale cochées par l'administrateur (Production, Livraisons, Clients, Fiches et référentiels, HACCP).

**Directeurs de secteur** : dans **Administration › Utilisateurs**, créez un compte de fonction « Directeur de secteur » ou « Chef de secteur » (droit « Direction de secteur »). Indiquez son secteur et cochez les modules qu'il pourra ouvrir sur ses codes (par défaut les modules de gestion, sans cuisine centrale ni HACCP). Le directeur se connecte sur la page principale avec son e-mail et arrive dans son espace **Direction** : tableau de bord consolidé de ses sites, création des codes de gestion de son secteur, ouverture de chaque site en un clic, et visa des envois de factures (le siège les contrôle ensuite). Un code existant se rattache à un directeur dans ses réglages ou à la création. Compte de démonstration : directeur@demo.fr / demo-directeur-2026 (sites GES-0001 et GES-0002).

**Clients** : les établissements clients font partie du module cuisine centrale (groupe « Clients » du menu), et restent accessibles depuis l'administration.

**Menus multiples** : dans **Cuisine centrale › Menus**, chaque menu a son onglet. « + Nouveau menu » crée un menu (par exemple « Menu EHPAD ») et permet de l'attribuer à un code de gestion : le responsable de ce code le retrouve dans « Menus du site » et peut le modifier. Sur la fiche de chaque établissement, « Menu proposé » choisit le menu qu'il commande. « Réglages du menu » permet de le renommer, de changer de code, de le désactiver ou de le supprimer.

**HACCP** : app **HACCP** de la cuisine centrale (et lien HACCP pour chaque site dont le code a le module HACCP coché). Commencez par **Paramétrage** : vérifiez les seuils (valeurs réglementaires préremplies), la liste de vos chambres froides et équipements, et le plan de nettoyage. Ensuite, chaque jour : réception des marchandises (les lots et DLC saisis alimentent la traçabilité), relevés de températures, cuissons et refroidissements, plats témoins, nettoyage. Dans **Traçabilité**, « Affecter les lots automatiquement » rattache les lots en stock (DLC la plus courte d'abord) à la production du jour ; la recherche d'un numéro de lot retrouve les établissements livrés. **Registre imprimable** produit le classeur HACCP d'une période en PDF.

Deux espaces sont disponibles :

| Espace | Adresse | Pour qui |
| --- | --- | --- |
| Cuisine et administration | http://localhost:3000 (connexion par mot de passe) | Vous et l'équipe cuisine |
| Site de commande des établissements | le **lien d'accès** propre à chaque établissement | Les clients |

#### Accès des établissements (sans mot de passe)

À la création d'un établissement, un lien d'accès est généré. Il se trouve sur la fiche de l'établissement (**Administration > Établissements**, carte « Accès client ») avec un bouton pour le copier, et un bouton pour le régénérer si le lien a circulé. Sur cette même carte, vous ajoutez les adresses e-mail autorisées.

Le client ouvre le lien, saisit son adresse, et reçoit par e-mail un lien de connexion valable 15 minutes. Une même adresse peut être autorisée sur plusieurs établissements : elle passe de l'un à l'autre depuis le haut de son espace.

**Envoi des e-mails** : ajoutez dans le fichier `.env` l'adresse de votre serveur d'envoi, par exemple :

```
SMTP_URL="smtps://utilisateur:motdepasse@smtp.votre-fournisseur.fr:465"
MAIL_FROM="Cuisine centrale <commandes@votre-domaine.fr>"
APP_URL="https://commandes.votre-domaine.fr"
```

Tant que `SMTP_URL` n'est pas renseigné (cas des essais sur le Mac), aucun e-mail ne part : avec `npm run dev`, le lien de connexion s'affiche directement à l'écran et dans le Terminal.

Pour essayer avec les données d'exemple : le Terminal affiche les liens des 3 établissements après `npm run db:seed` (ils sont aussi sur leurs fiches). Adresses autorisées : ecole@demo.fr, ehpad@demo.fr, entreprise@demo.fr, et direction@demo.fr qui a accès à l'école **et** à l'EHPAD.

#### Livraisons et chauffeurs

On livre la veille de la consommation : le plan de livraison du lundi apporte les repas du mardi (les plats sont fabriqués le lundi).

1. **Réglages > Paramètres** : vérifiez l'adresse de la cuisine (sa position GPS est calculée automatiquement), la durée maximale d'une tournée (7 h par défaut, du départ au retour), les jours de livraison et, si vous le souhaitez, « Itinéraires routiers réels » pour des temps de trajet calculés sur la route (nécessite Internet), « Éviter les péages par défaut » et le nombre de portions par conteneur isotherme.
2. **Administration > Véhicules** puis **Chauffeurs** : créez la flotte et les chauffeurs. Pour un véhicule, choisissez un « Modèle courant » (Iveco Daily, Renault Master, Ducato…) : marque, configuration L/H, dimensions utiles et charge utile se remplissent (valeurs indicatives, à vérifier sur la fiche du carrossier) et la capacité en conteneurs se calcule. Indiquez l'énergie, et l'autonomie réelle pour un véhicule électrique.
3. Sur chaque fiche établissement, l'adresse complète (avec code postal et ville) suffit : la position GPS est calculée à l'enregistrement. Indiquez si besoin une heure limite de livraison (« Livrer avant ») et le temps de déchargement.
4. **Livraisons > Assistant de tournées** : l'assistant propose les meilleures tournées (le moins de route possible, 7 h maximum, heures limites respectées), avec le gain par rapport à l'organisation actuelle et le choix avec ou sans péage. La carte (fond OpenStreetMap, nécessite Internet) montre les itinéraires, les stations-service avec leurs prix et les bornes de recharge à moins de 1,2 km des trajets ; cliquez sur un repère pour le détail. Onglet « Tournées types » pour réorganiser toutes les tournées, onglet « Livraisons d'un jour » pour optimiser une date. Choisissez « Toutes les tournées » ou une seule tournée pour revoir uniquement son ordre de passage. Les horaires de réception de chaque client (fiche établissement : à partir de, livrer avant, fermeture) sont respectés. Cliquez « Appliquer », puis ajustez à la main si besoin.
5. **Une tournée ne tient pas dans les temps ?** Dans le plan de livraison, le bloc « Comment rentrer dans les temps » propose des solutions concrètes (déplacer tel arrêt vers telle tournée, revoir l'ordre de passage, avancer le départ), avec le gain : cliquez « Appliquer » sur celle qui vous convient.
6. **Sur la route** : le chauffeur voit sa tournée sur une carte avec sa position (autorisez la localisation sur le téléphone). En cas de problème, il touche « Signaler un problème » : la cuisine reçoit une alerte en haut du tableau de bord et du plan de livraison, avec le retard estimé et l'heure d'arrivée au prochain arrêt.
5. **Plan de livraison** : vous pouvez toujours glisser un établissement vers une autre tournée ou changer l'ordre. La durée de chaque tournée s'affiche et une alerte signale une tournée de plus de 7 h ou une heure limite dépassée. Imprimez ensuite les feuilles de route et les bons de livraison.
6. **Téléphone du chauffeur** : dans **Chauffeurs**, cliquez « QR code téléphone », puis « Créer son QR code » et imprimez-le. Le chauffeur le scanne avec l'appareil photo de son téléphone : il arrive sur ses tournées sans mot de passe, avec les boutons Google Maps et Waze pour chaque arrêt. Il peut ajouter la page à l'écran d'accueil (Partager > « Sur l'écran d'accueil ») pour l'ouvrir comme une application. S'il perd son téléphone, « Générer un nouveau QR code » déconnecte l'ancien.

Le téléphone doit pouvoir joindre le Mac : même Wi-Fi que le Mac, et autorisez les connexions entrantes pour « node » si macOS le demande. Le QR code utilise automatiquement l'adresse du Mac sur le Wi-Fi (par exemple http://192.168.1.20:3000). Pour une utilisation depuis l'extérieur (4G), l'application devra être hébergée sur un serveur : renseignez alors son adresse dans Paramètres.

Pour essayer sur le Mac : connectez-vous avec chauffeur@demo.fr dans une fenêtre de navigation privée, ou ouvrez « Espace chauffeur » depuis le menu de la cuisine.

#### Espace gestion des sites en autogestion

1. **Gestion des sites > Taux de charges et TVA** : vérifiez les profils de charges (taux 2026 préremplis, à ajuster : taux accidents du travail de la CARSAT, prévoyance, réductions) et les taux de TVA.
2. **Gestion des sites > Codes de gestion** : créez un code pour chaque restaurant en autogestion. Cochez les types de convives (ce seront les colonnes des effectifs), les services (petit-déjeuner, collation, goûter…) et, si besoin, l'option « cuisine centrale » qui donne aussi accès à l'application cuisine. Le mot de passe n'est affiché qu'une fois : transmettez-le tout de suite. En cas d'oubli, cliquez sur « Nouveau mot de passe ».
3. Le responsable du site se connecte sur http://adresse-du-site/gestion/connexion avec son code et saisit les effectifs, les achats (factures fournisseurs, envoyées au siège à la fin de chaque décade avec le bouton « Envoyer au siège »), l'inventaire de fin de mois (page « Stocks et inventaire », produit par produit), les frais généraux, le personnel et les ventes.
4. **Gestion des sites > Factures des sites** (administrateur) : suivez les envois de chaque décade, ouvrez-les, marquez-les « contrôlés » ou renvoyez-les pour correction avec un commentaire, et exportez le mois en CSV.
5. **Factures et MAD** : renseignez d'abord la raison sociale et le SIRET dans « Réglages du site », puis, dans « Factures et MAD > Tarifs et client », le client facturé et le prix HT par repas pour chaque service et type de convive. En fin de mois, « Préparer la facture » reprend les effectifs saisis ; vérifiez le brouillon puis émettez-le. Créez une facture exceptionnelle ou une facture de mise à disposition de personnel, ajoutez les lignes, puis « Émettre la facture » (numéro attribué automatiquement). Une facture émise s'annule par un avoir.
4. Vous suivez tous les sites dans l'**analyse consolidée**, sur la page d'accueil, et pouvez entrer dans chacun.

#### Menus en PDF

Dans l'espace client, l'onglet « Menus à imprimer » affiche les menus de la semaine. Le client choisit midi et/ou soir et, s'il le souhaite, les allergènes et les produits de chaque recette, puis clique sur « Imprimer / PDF » et choisit « Enregistrer au format PDF » dans la fenêtre d'impression.

Un établissement ne voit que ses propres commandes. Un administrateur peut aussi ouvrir le site client (http://localhost:3000/client) et commander pour n'importe quel établissement. Pour qu'un établissement puisse commander, il faut côté cuisine : l'établissement créé, ses jours et repas cochés, ses types de convives cochés, et un menu **publié** pour la date voulue.

Les fois suivantes, il suffit de :

```bash
cd ~/Documents/cuisine-centrale
npm run demarrer
```

## 6. Mettre à jour l'application

**Avec le bouton (recommandé)** : app **Réglages › Mise à jour**. La page indique les nouveautés disponibles sur GitHub ; cliquez sur **Mettre à jour maintenant**. L'application récupère la nouvelle version, met la base à jour et redémarre seule (1 à 3 minutes), puis la page se recharge. Il faut que l'application ait été lancée avec `npm run demarrer` ; si elle a été lancée avec `npm run dev`, la mise à jour s'installe mais il faut ensuite la relancer une fois à la main.

**À la main** (ou si le bouton n'existe pas encore chez vous) : arrêtez l'application (`Ctrl + C`), puis :

```bash
cd ~/Documents/cuisine-centrale
npm run mise-a-jour
npm run demarrer
```

`npm run mise-a-jour` met de côté les fichiers modifiés par la compilation (récupérables avec `git stash list`, votre `.env` n'est jamais touché), puis enchaîne les quatre étapes nécessaires : récupérer le code (`git pull`), installer les nouvelles dépendances (`npm install`), mettre à jour la base (`npx prisma migrate deploy`) et régénérer le client de base de données (`npx prisma generate`). Si vous voulez repartir des données d'exemple : `npm run db:seed` (cela efface la base).

## 7. Brancher l'IA pour les fiches recettes

L'assistant **Fiches recettes › Créer avec l'IA** utilise l'API Claude d'Anthropic (modèle Claude Opus 5.5). Il faut un compte sur https://platform.claude.com (compte « Console », payé à l'usage, distinct d'un abonnement Claude.ai) avec un peu de crédit (5 $ suffisent pour démarrer).

- **Solution 1, sans clé à copier** : si l'outil `ant` d'Anthropic est installé, tapez `ant auth login` dans le Terminal et validez dans la page qui s'ouvre, puis redémarrez l'application. Si vous utilisez aussi Claude Code et qu'il vous prévient que sa connexion (`/login`) expire, refaites `/login` dans Claude Code avant de continuer : sinon il pourrait se mettre à utiliser cette connexion et facturer ce compte.
- **Solution 2, une clé API** : sur platform.claude.com, menu *API keys*, créez une clé, puis ajoutez dans le fichier `.env` la ligne `ANTHROPIC_API_KEY="sk-ant-…"` et redémarrez l'application. La clé reste sur le Mac : `.env` n'est jamais envoyé sur GitHub.

Coût : environ 5 à 15 centimes par fiche rédigée ; le coût exact de chaque rédaction est affiché sur la page de relecture. L'état du branchement est visible dans **Paramètres de la cuisine › Assistant IA**.

## En cas de problème

| Message | Solution |
| --- | --- |
| `command not found: psql` | Refaites l'étape 4 de Postgres.app, puis fermez et rouvrez le Terminal |
| `command not found: node` ou `npm` | Fermez et rouvrez le Terminal ; sinon réinstallez le .pkg de Node.js |
| `Can't reach database server at localhost:5432` | Ouvrez Postgres.app et cliquez sur **Start** |
| `Cannot read properties of undefined (reading 'count')` ou `findMany` | Le client de base de données n'est pas à jour : arrêtez l'application, lancez `npm run mise-a-jour`, puis `npm run demarrer` |
| `Your local changes would be overwritten by merge` au `git pull` | Un fichier local a été modifié par la compilation : lancez `git checkout -- .` puis `npm run mise-a-jour` (votre fichier `.env` n'est pas touché) |
| Les nouveautés n'apparaissent pas | Arrêtez l'application (Ctrl + C), lancez `rm -rf .next`, `npm run mise-a-jour`, `npm run demarrer`, puis rechargez la page avec Cmd + Maj + R |
| Le bouton Mise à jour indique une erreur | Ouvrez « Détail de la dernière mise à jour » sur la page : le message de l'étape en échec y figure (souvent la connexion à GitHub ou Postgres.app arrêté) |
| « L'IA n'est pas encore branchée » ou « clé refusée » | Voir l'étape 7 ; après avoir modifié `.env`, redémarrez l'application |
| « Le compte Anthropic n'a plus de crédit » | Ajoutez du crédit sur platform.claude.com (rubrique Billing) |
| `role "cuisine" already exists` | La base a déjà été créée : passez à l'étape 3 |
| `EBADENGINE` ou erreur à `npm install` | Vérifiez que `node -v` affiche bien v20 ou plus récent |
| `password authentication failed` | Le mot de passe du fichier `.env` ne correspond pas à celui de l'étape 2 |
| `Port 3000 is in use` | `PORT=3001 npm run demarrer` puis ouvrez http://localhost:3001 |

Avant toute mise en ligne : supprimez les comptes de démonstration (ou ne lancez pas `npm run db:seed`) et servez l'application en HTTPS.
