-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "eviterPeages" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Tournee" ADD COLUMN     "sansPeage" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Vehicule" ADD COLUMN     "autonomieKm" INTEGER,
ADD COLUMN     "energie" TEXT NOT NULL DEFAULT 'GAZOLE';

