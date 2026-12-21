-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "cuisineId" INTEGER;

-- CreateIndex
CREATE INDEX "Etablissement_cuisineId_idx" ON "Etablissement"("cuisineId");

-- AddForeignKey
ALTER TABLE "Etablissement" ADD CONSTRAINT "Etablissement_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Cuisine qui livre : le code de rattachement s'il est « cuisine centrale », sinon l'unique code cuisine centrale s'il n'y en a qu'un
UPDATE "Etablissement" e SET "cuisineId" = e."siteId"
  FROM "SiteGestion" s WHERE s."id" = e."siteId" AND s."accesCuisineCentrale" = true;
UPDATE "Etablissement" SET "cuisineId" = (SELECT MIN("id") FROM "SiteGestion" WHERE "accesCuisineCentrale" = true)
  WHERE "cuisineId" IS NULL AND (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) = 1;
