-- CreateEnum
CREATE TYPE "Repas" AS ENUM ('MIDI', 'SOIR');

-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('BROUILLON', 'ENVOYEE', 'VERROUILLEE', 'EN_PRODUCTION', 'PREPAREE', 'EN_LIVRAISON', 'LIVREE', 'FACTUREE');

-- CreateTable
CREATE TABLE "TypeConvive" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TypeConvive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Fournisseur" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "contact" TEXT,
    "email" TEXT,
    "telephone" TEXT,
    "delaiJours" INTEGER NOT NULL DEFAULT 2,

    CONSTRAINT "Fournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Produit" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "famille" TEXT,
    "fournisseurId" INTEGER,
    "uniteBase" TEXT NOT NULL DEFAULT 'g',
    "conditionnement" TEXT,
    "qteParCond" DOUBLE PRECISION NOT NULL DEFAULT 1000,
    "prixCond" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "allergenes" TEXT[],
    "labels" TEXT[],
    "origine" TEXT,
    "stock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Produit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recette" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "composante" TEXT NOT NULL,
    "tauxPerte" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "regimes" TEXT[],
    "textures" TEXT[],
    "dlcJours" INTEGER NOT NULL DEFAULT 3,
    "etapes" TEXT,
    "cuisson" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Recette_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IngredientRecette" (
    "id" SERIAL NOT NULL,
    "recetteId" INTEGER NOT NULL,
    "produitId" INTEGER NOT NULL,

    CONSTRAINT "IngredientRecette_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Grammage" (
    "id" SERIAL NOT NULL,
    "ingredientId" INTEGER NOT NULL,
    "typeConviveId" INTEGER NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Grammage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Etablissement" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "adresse" TEXT,
    "contact" TEXT,
    "email" TEXT,
    "heureLimite" TEXT NOT NULL DEFAULT '10:00',
    "joursAvance" INTEGER NOT NULL DEFAULT 2,
    "coefficient" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "nbChoixMax" INTEGER NOT NULL DEFAULT 2,
    "tournee" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Etablissement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceEtablissement" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "jour" INTEGER NOT NULL,
    "repas" "Repas" NOT NULL,

    CONSTRAINT "ServiceEtablissement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EtablissementConvive" (
    "etablissementId" INTEGER NOT NULL,
    "typeConviveId" INTEGER NOT NULL,

    CONSTRAINT "EtablissementConvive_pkey" PRIMARY KEY ("etablissementId","typeConviveId")
);

-- CreateTable
CREATE TABLE "Menu" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas" NOT NULL,
    "publie" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Menu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatMenu" (
    "id" SERIAL NOT NULL,
    "menuId" INTEGER NOT NULL,
    "recetteId" INTEGER NOT NULL,
    "composante" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlatMenu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Commande" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas" NOT NULL,
    "statut" "StatutCommande" NOT NULL DEFAULT 'BROUILLON',
    "envoyeeLe" TIMESTAMP(3),
    "verrouilleeLe" TIMESTAMP(3),
    "modifApresLimite" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneCommande" (
    "id" SERIAL NOT NULL,
    "commandeId" INTEGER NOT NULL,
    "recetteId" INTEGER NOT NULL,
    "typeConviveId" INTEGER NOT NULL,
    "texture" TEXT NOT NULL DEFAULT 'Normale',
    "quantite" INTEGER NOT NULL,

    CONSTRAINT "LigneCommande_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TypeConvive_nom_key" ON "TypeConvive"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "Fournisseur_nom_key" ON "Fournisseur"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "Produit_nom_key" ON "Produit"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "IngredientRecette_recetteId_produitId_key" ON "IngredientRecette"("recetteId", "produitId");

-- CreateIndex
CREATE UNIQUE INDEX "Grammage_ingredientId_typeConviveId_key" ON "Grammage"("ingredientId", "typeConviveId");

-- CreateIndex
CREATE UNIQUE INDEX "Etablissement_nom_key" ON "Etablissement"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceEtablissement_etablissementId_jour_repas_key" ON "ServiceEtablissement"("etablissementId", "jour", "repas");

-- CreateIndex
CREATE UNIQUE INDEX "Menu_date_repas_key" ON "Menu"("date", "repas");

-- CreateIndex
CREATE UNIQUE INDEX "PlatMenu_menuId_recetteId_key" ON "PlatMenu"("menuId", "recetteId");

-- CreateIndex
CREATE UNIQUE INDEX "Commande_etablissementId_date_repas_key" ON "Commande"("etablissementId", "date", "repas");

-- CreateIndex
CREATE UNIQUE INDEX "LigneCommande_commandeId_recetteId_typeConviveId_texture_key" ON "LigneCommande"("commandeId", "recetteId", "typeConviveId", "texture");

-- AddForeignKey
ALTER TABLE "Produit" ADD CONSTRAINT "Produit_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngredientRecette" ADD CONSTRAINT "IngredientRecette_recetteId_fkey" FOREIGN KEY ("recetteId") REFERENCES "Recette"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IngredientRecette" ADD CONSTRAINT "IngredientRecette_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grammage" ADD CONSTRAINT "Grammage_ingredientId_fkey" FOREIGN KEY ("ingredientId") REFERENCES "IngredientRecette"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Grammage" ADD CONSTRAINT "Grammage_typeConviveId_fkey" FOREIGN KEY ("typeConviveId") REFERENCES "TypeConvive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceEtablissement" ADD CONSTRAINT "ServiceEtablissement_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtablissementConvive" ADD CONSTRAINT "EtablissementConvive_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EtablissementConvive" ADD CONSTRAINT "EtablissementConvive_typeConviveId_fkey" FOREIGN KEY ("typeConviveId") REFERENCES "TypeConvive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatMenu" ADD CONSTRAINT "PlatMenu_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "Menu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatMenu" ADD CONSTRAINT "PlatMenu_recetteId_fkey" FOREIGN KEY ("recetteId") REFERENCES "Recette"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Commande" ADD CONSTRAINT "Commande_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_recetteId_fkey" FOREIGN KEY ("recetteId") REFERENCES "Recette"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_typeConviveId_fkey" FOREIGN KEY ("typeConviveId") REFERENCES "TypeConvive"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
