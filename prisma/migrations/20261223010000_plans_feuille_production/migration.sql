-- AlterTable
ALTER TABLE "PlanProduction" ADD COLUMN     "au" DATE,
ADD COLUMN     "empreinte" TEXT,
ADD COLUMN     "previsionnel" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "repas" DROP NOT NULL;

-- Plans déjà enregistrés sur le prévisionnel
UPDATE "PlanProduction" SET "previsionnel" = true WHERE "donnees"->>'base' = 'previ';
