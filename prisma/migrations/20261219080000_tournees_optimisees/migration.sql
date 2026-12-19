-- AlterTable
ALTER TABLE "Chauffeur" ADD COLUMN     "jetonAcces" TEXT;

-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "dureeArret" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "livrerAvant" TEXT,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "adressePublique" TEXT,
ADD COLUMN     "dureeMaxTournee" INTEGER NOT NULL DEFAULT 420,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION,
ADD COLUMN     "routage" TEXT NOT NULL DEFAULT 'ESTIMATION',
ADD COLUMN     "vitesseMoyenne" INTEGER NOT NULL DEFAULT 45;

-- CreateIndex
CREATE UNIQUE INDEX "Chauffeur_jetonAcces_key" ON "Chauffeur"("jetonAcces");

-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "joursLivraison" INTEGER[] DEFAULT ARRAY[0, 1, 2, 3, 4, 5, 6]::INTEGER[];

