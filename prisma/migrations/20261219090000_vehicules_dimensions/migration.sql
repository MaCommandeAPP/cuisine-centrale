-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "portionsParConteneur" INTEGER NOT NULL DEFAULT 50;

-- AlterTable
ALTER TABLE "Vehicule" ADD COLUMN     "chargeUtile" INTEGER,
ADD COLUMN     "configuration" TEXT,
ADD COLUMN     "hauteurUtile" DOUBLE PRECISION,
ADD COLUMN     "largeurUtile" DOUBLE PRECISION,
ADD COLUMN     "longueurUtile" DOUBLE PRECISION,
ADD COLUMN     "marque" TEXT,
ADD COLUMN     "modele" TEXT;

