-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "allotRecontrole" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "berceaux" INTEGER;

-- AlterTable
ALTER TABLE "Tournee" ADD COLUMN     "heureChargement" TEXT;

-- CreateTable
CREATE TABLE "AllotLocal" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "mode" TEXT NOT NULL DEFAULT 'NUMERO',
    "longueur" DOUBLE PRECISION NOT NULL DEFAULT 12,
    "largeur" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "hauteur" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "ouvertures" JSONB NOT NULL DEFAULT '[]',
    "etagereLongueur" DOUBLE PRECISION NOT NULL DEFAULT 1.8,
    "etagereProfondeur" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
    "etagereNiveaux" INTEGER NOT NULL DEFAULT 5,
    "etagereHauteur" DOUBLE PRECISION NOT NULL DEFAULT 2,
    "largeurAllee" DOUBLE PRECISION NOT NULL DEFAULT 1.2,
    "caisseLongueur" DOUBLE PRECISION NOT NULL DEFAULT 0.6,
    "couvertsParCaisse" INTEGER NOT NULL DEFAULT 20,
    "controleClients" BOOLEAN NOT NULL DEFAULT true,
    "parTournee" BOOLEAN NOT NULL DEFAULT false,
    "seuilNc" INTEGER NOT NULL DEFAULT 3,
    "calculeLe" TIMESTAMP(3),
    "alertes" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "AllotLocal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllotEtagere" (
    "id" SERIAL NOT NULL,
    "numero" INTEGER NOT NULL,
    "x" DOUBLE PRECISION NOT NULL,
    "y" DOUBLE PRECISION NOT NULL,
    "longueur" DOUBLE PRECISION NOT NULL,
    "profondeur" DOUBLE PRECISION NOT NULL,
    "orientation" TEXT NOT NULL,
    "face" TEXT NOT NULL,
    "niveaux" INTEGER NOT NULL,
    "capacite" INTEGER NOT NULL,
    "rangee" INTEGER NOT NULL,
    "zone" TEXT NOT NULL,
    "dPorte" DOUBLE PRECISION NOT NULL,
    "dProduction" DOUBLE PRECISION NOT NULL,
    "dPlonge" DOUBLE PRECISION NOT NULL,
    "reserve" BOOLEAN NOT NULL DEFAULT false,
    "tourneeId" INTEGER,

    CONSTRAINT "AllotEtagere_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllotEmplacement" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "etagereId" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "niveau" INTEGER NOT NULL,
    "cellules" JSONB NOT NULL,
    "caisses" INTEGER NOT NULL,
    "modifieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AllotEmplacement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllotNonConformite" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "tourneeJourId" INTEGER,
    "chauffeurId" INTEGER,
    "type" TEXT NOT NULL,
    "commentaire" TEXT,
    "declarePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "soldeeLe" TIMESTAMP(3),

    CONSTRAINT "AllotNonConformite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AllotControle" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "conforme" BOOLEAN NOT NULL,
    "commentaire" TEXT,
    "controlePar" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AllotControle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AllotEtagere_numero_key" ON "AllotEtagere"("numero");

-- CreateIndex
CREATE UNIQUE INDEX "AllotEmplacement_etablissementId_key" ON "AllotEmplacement"("etablissementId");

-- CreateIndex
CREATE INDEX "AllotNonConformite_etablissementId_soldeeLe_idx" ON "AllotNonConformite"("etablissementId", "soldeeLe");

-- CreateIndex
CREATE INDEX "AllotControle_date_idx" ON "AllotControle"("date");

-- AddForeignKey
ALTER TABLE "AllotEtagere" ADD CONSTRAINT "AllotEtagere_tourneeId_fkey" FOREIGN KEY ("tourneeId") REFERENCES "Tournee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllotEmplacement" ADD CONSTRAINT "AllotEmplacement_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllotEmplacement" ADD CONSTRAINT "AllotEmplacement_etagereId_fkey" FOREIGN KEY ("etagereId") REFERENCES "AllotEtagere"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllotNonConformite" ADD CONSTRAINT "AllotNonConformite_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllotNonConformite" ADD CONSTRAINT "AllotNonConformite_tourneeJourId_fkey" FOREIGN KEY ("tourneeJourId") REFERENCES "TourneeJour"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllotNonConformite" ADD CONSTRAINT "AllotNonConformite_chauffeurId_fkey" FOREIGN KEY ("chauffeurId") REFERENCES "Chauffeur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AllotControle" ADD CONSTRAINT "AllotControle_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

