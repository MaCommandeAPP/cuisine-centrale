# Installer l'application sur un Mac

Comptez environ 20 minutes la première fois. Toutes les commandes se tapent dans l'application **Terminal** (Applications > Utilitaires > Terminal), une ligne à la fois.

## 1. Installer les outils (une seule fois)

### Homebrew (gestionnaire d'installation)

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Suivez les instructions affichées. Sur un Mac à puce Apple (M1, M2…), exécutez aussi les deux lignes « Next steps » que Homebrew affiche à la fin.

### Node.js, PostgreSQL et Git

```bash
brew install node@22 postgresql@16 git
brew link --force node@22
brew services start postgresql@16
```

Vérifiez :

```bash
node -v     # doit afficher v22…
psql --version
```

Si `psql` est introuvable :

```bash
echo 'export PATH="$(brew --prefix postgresql@16)/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc
```

## 2. Créer la base de données (une seule fois)

```bash
createuser cuisine --createdb
psql postgres -c "ALTER USER cuisine WITH PASSWORD 'choisissez-un-mot-de-passe';"
createdb cuisine -O cuisine
```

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

Les fois suivantes, il suffit de :

```bash
cd ~/Documents/cuisine-centrale
npm run dev
```

## 6. Récupérer une nouvelle version du code

```bash
cd ~/Documents/cuisine-centrale
git pull
npm install
npx prisma migrate deploy
npm run dev
```

## En cas de problème

| Message | Solution |
| --- | --- |
| `command not found: brew` | Fermez et rouvrez le Terminal, ou relancez les lignes « Next steps » de Homebrew |
| `Can't reach database server at localhost:5432` | `brew services start postgresql@16` |
| `password authentication failed` | Le mot de passe du fichier `.env` ne correspond pas à celui de l'étape 2 |
| `Port 3000 is in use` | `PORT=3001 npm run dev` puis ouvrez http://localhost:3001 |

L'application n'a pas encore de connexion par mot de passe : gardez-la sur votre Mac ou votre réseau interne tant que les comptes ne sont pas en place.
