-- AlterTable
ALTER TABLE "SiteGestion" ADD COLUMN     "accesCuisineCentrale" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "convives" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "delaiPaiement" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "iban" TEXT,
ADD COLUMN     "raisonSociale" TEXT,
ADD COLUMN     "siret" TEXT,
ADD COLUMN     "tvaIntra" TEXT;

-- CreateTable
CREATE TABLE "Facture" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'EXCEPTIONNELLE',
    "numero" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "date" DATE NOT NULL,
    "echeance" DATE,
    "clientNom" TEXT NOT NULL,
    "clientAdresse" TEXT,
    "clientSiret" TEXT,
    "clientTva" TEXT,
    "objet" TEXT,
    "notes" TEXT,
    "factureOrigineId" INTEGER,
    "emiseLe" TIMESTAMP(3),
    "payeeLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Facture_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneFacture" (
    "id" SERIAL NOT NULL,
    "factureId" INTEGER NOT NULL,
    "designation" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "unite" TEXT NOT NULL DEFAULT 'unité',
    "prixHT" DOUBLE PRECISION NOT NULL,
    "tauxTva" DOUBLE PRECISION NOT NULL,
    "salarieId" INTEGER,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LigneFacture_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Facture_siteId_date_idx" ON "Facture"("siteId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Facture_siteId_numero_key" ON "Facture"("siteId", "numero");

-- AddForeignKey
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneFacture" ADD CONSTRAINT "LigneFacture_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE CASCADE ON UPDATE CASCADE;

UPDATE "SiteGestion" SET "convives" = ARRAY(SELECT DISTINCT "categorie" FROM "Frequentation" f WHERE f."siteId" = "SiteGestion".id);
