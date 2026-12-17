# Installer l'application sur un Mac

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
npm run dev
```

Ouvrez **http://localhost:3000** dans votre navigateur. Pour arrêter : `Ctrl + C` dans le Terminal.

### Se connecter

- **Premier lancement sans données d'exemple** : la page de connexion propose de créer le compte administrateur.
- **Avec les données d'exemple** (`npm run db:seed`) : comptes de démonstration ci-dessous.

| Compte | E-mail | Mot de passe |
| --- | --- | --- |
| Administrateur | admin@demo.fr | demo-admin-2026 |
| Équipe cuisine | cuisine@demo.fr | demo-cuisine-2026 |
| École (client) | ecole@demo.fr | demo-client-2026 |
| EHPAD (client) | ehpad@demo.fr | demo-client-2026 |
| Entreprise (client) | entreprise@demo.fr | demo-client-2026 |

Les comptes de l'équipe et des établissements se créent ensuite dans **Administration > Utilisateurs**.

Deux espaces sont disponibles :

| Espace | Adresse | Pour qui |
| --- | --- | --- |
| Cuisine et administration | http://localhost:3000 | Vous et l'équipe cuisine |
| Site de commande des établissements | http://localhost:3000/client | Les clients |

Un compte établissement arrive directement sur ses commandes et ne voit que les siennes. Un compte administrateur peut aussi ouvrir le site client et commander pour n'importe quel établissement. Pour qu'un établissement puisse commander, il faut côté cuisine : l'établissement créé, ses jours et repas cochés, ses types de convives cochés, et un menu **publié** pour la date voulue.

Les fois suivantes, il suffit de :

```bash
cd ~/Documents/cuisine-centrale
npm run dev
```

## 6. Après chaque mise à jour du code

Arrêtez l'application (`Ctrl + C`), puis :

```bash
cd ~/Documents/cuisine-centrale
npm run mise-a-jour
npm run dev
```

`npm run mise-a-jour` enchaîne les quatre étapes nécessaires : récupérer le code (`git pull`), installer les nouvelles dépendances (`npm install`), mettre à jour la base (`npx prisma migrate deploy`) et régénérer le client de base de données (`npx prisma generate`). Si vous voulez repartir des données d'exemple : `npm run db:seed` (cela efface la base).

## En cas de problème

| Message | Solution |
| --- | --- |
| `command not found: psql` | Refaites l'étape 4 de Postgres.app, puis fermez et rouvrez le Terminal |
| `command not found: node` ou `npm` | Fermez et rouvrez le Terminal ; sinon réinstallez le .pkg de Node.js |
| `Can't reach database server at localhost:5432` | Ouvrez Postgres.app et cliquez sur **Start** |
| `Cannot read properties of undefined (reading 'count')` ou `findMany` | Le client de base de données n'est pas à jour : arrêtez l'application, lancez `npm run mise-a-jour`, puis `npm run dev` |
| `role "cuisine" already exists` | La base a déjà été créée : passez à l'étape 3 |
| `EBADENGINE` ou erreur à `npm install` | Vérifiez que `node -v` affiche bien v20 ou plus récent |
| `password authentication failed` | Le mot de passe du fichier `.env` ne correspond pas à celui de l'étape 2 |
| `Port 3000 is in use` | `PORT=3001 npm run dev` puis ouvrez http://localhost:3001 |

Avant toute mise en ligne : supprimez les comptes de démonstration (ou ne lancez pas `npm run db:seed`) et servez l'application en HTTPS.
