-- DropIndex
DROP INDEX "Tournee_nom_key";

-- AlterTable
ALTER TABLE "Chauffeur" ADD COLUMN     "cuisineId" INTEGER;

-- AlterTable
ALTER TABLE "Tournee" ADD COLUMN     "cuisineId" INTEGER;

-- AlterTable
ALTER TABLE "Vehicule" ADD COLUMN     "cuisineId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Tournee_cuisineId_nom_key" ON "Tournee"("cuisineId", "nom");

-- AddForeignKey
ALTER TABLE "Vehicule" ADD CONSTRAINT "Vehicule_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chauffeur" ADD CONSTRAINT "Chauffeur_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournee" ADD CONSTRAINT "Tournee_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Tournées, véhicules et chauffeurs existants : rattachés à l'unique code cuisine centrale s'il n'y en a qu'un
UPDATE "Tournee" SET "cuisineId" = (SELECT MIN("id") FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) WHERE (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) = 1;
UPDATE "Vehicule" SET "cuisineId" = (SELECT MIN("id") FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) WHERE (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) = 1;
UPDATE "Chauffeur" SET "cuisineId" = (SELECT MIN("id") FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) WHERE (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) = 1;
