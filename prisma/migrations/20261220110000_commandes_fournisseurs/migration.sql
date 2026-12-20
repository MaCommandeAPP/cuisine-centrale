-- AlterTable
ALTER TABLE "Fournisseur" ADD COLUMN     "adresse" TEXT,
ADD COLUMN     "codeClient" TEXT,
ADD COLUMN     "emailCommande" TEXT,
ADD COLUMN     "fraisPort" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "franco" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "gln" TEXT,
ADD COLUMN     "heureLimite" TEXT NOT NULL DEFAULT '12:00',
ADD COLUMN     "joursLivraison" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
ADD COLUMN     "modeEnvoi" TEXT NOT NULL DEFAULT 'EMAIL',
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "siret" TEXT;

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "gln" TEXT;

-- AlterTable
ALTER TABLE "Produit" ADD COLUMN     "ean" TEXT,
ADD COLUMN     "reference" TEXT,
ADD COLUMN     "stockMini" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "tauxTva" DOUBLE PRECISION NOT NULL DEFAULT 5.5;

-- CreateTable
CREATE TABLE "PrixProduit" (
    "id" SERIAL NOT NULL,
    "produitId" INTEGER NOT NULL,
    "prixCond" DOUBLE PRECISION NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL,

    CONSTRAINT "PrixProduit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommandeFournisseur" (
    "id" SERIAL NOT NULL,
    "numero" TEXT NOT NULL,
    "fournisseurId" INTEGER NOT NULL,
    "siteId" INTEGER,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "origine" TEXT NOT NULL DEFAULT 'MANUELLE',
    "dateLivraison" DATE NOT NULL,
    "modeEnvoi" TEXT NOT NULL DEFAULT 'EMAIL',
    "note" TEXT,
    "fraisPort" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creePar" TEXT NOT NULL,
    "envoyeLe" TIMESTAMP(3),
    "envoyePar" TEXT,
    "confirmeLe" TIMESTAMP(3),
    "referenceFournisseur" TEXT,
    "recueLe" TIMESTAMP(3),
    "bonLivraison" TEXT,
    "numeroFacture" TEXT,

    CONSTRAINT "CommandeFournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneCommandeFournisseur" (
    "id" SERIAL NOT NULL,
    "commandeId" INTEGER NOT NULL,
    "produitId" INTEGER NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "prixCond" DOUBLE PRECISION NOT NULL,
    "besoin" DOUBLE PRECISION,
    "quantiteRecue" DOUBLE PRECISION,
    "prixRecu" DOUBLE PRECISION,
    "numeroLot" TEXT,
    "dlc" DATE,
    "temperature" DOUBLE PRECISION,
    "conforme" BOOLEAN NOT NULL DEFAULT true,
    "motif" TEXT,

    CONSTRAINT "LigneCommandeFournisseur_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrixProduit_produitId_le_idx" ON "PrixProduit"("produitId", "le");

-- CreateIndex
CREATE UNIQUE INDEX "CommandeFournisseur_numero_key" ON "CommandeFournisseur"("numero");

-- CreateIndex
CREATE INDEX "CommandeFournisseur_statut_dateLivraison_idx" ON "CommandeFournisseur"("statut", "dateLivraison");

-- AddForeignKey
ALTER TABLE "PrixProduit" ADD CONSTRAINT "PrixProduit_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommandeFournisseur" ADD CONSTRAINT "CommandeFournisseur_fournisseurId_fkey" FOREIGN KEY ("fournisseurId") REFERENCES "Fournisseur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommandeFournisseur" ADD CONSTRAINT "CommandeFournisseur_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommandeFournisseur" ADD CONSTRAINT "LigneCommandeFournisseur_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "CommandeFournisseur"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommandeFournisseur" ADD CONSTRAINT "LigneCommandeFournisseur_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Droits : les comptes qui gèrent les fiches et référentiels reçoivent aussi les commandes fournisseurs
UPDATE "Utilisateur" SET "droits" = array_append("droits", 'fournisseurs') WHERE 'referentiels' = ANY("droits") AND NOT ('fournisseurs' = ANY("droits"));
-- Codes de gestion « cuisine centrale » : modules Fiches et référentiels et Commandes fournisseurs
UPDATE "SiteGestion" SET "modules" = "modules" || ARRAY['referentiels','fournisseurs'] WHERE "accesCuisineCentrale" AND NOT ('referentiels' = ANY("modules"));
-- Prix actuels comme premier point de la mercuriale
INSERT INTO "PrixProduit" ("produitId", "prixCond", "source") SELECT id, "prixCond", 'CATALOGUE' FROM "Produit";
