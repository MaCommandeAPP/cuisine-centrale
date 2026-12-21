-- Allotissement propre à chaque code de gestion « cuisine centrale » : un local et ses étagères par cuisine
CREATE SEQUENCE IF NOT EXISTS "AllotLocal_id_seq" OWNED BY "AllotLocal"."id";
SELECT setval('"AllotLocal_id_seq"', GREATEST((SELECT COALESCE(MAX("id"), 1) FROM "AllotLocal"), 1));
ALTER TABLE "AllotLocal" ALTER COLUMN "id" SET DEFAULT nextval('"AllotLocal_id_seq"');
ALTER TABLE "AllotLocal" ADD COLUMN "cuisineId" INTEGER;
CREATE UNIQUE INDEX "AllotLocal_cuisineId_key" ON "AllotLocal"("cuisineId");
ALTER TABLE "AllotLocal" ADD CONSTRAINT "AllotLocal_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

DROP INDEX "AllotEtagere_numero_key";
ALTER TABLE "AllotEtagere" ADD COLUMN "cuisineId" INTEGER;
CREATE UNIQUE INDEX "AllotEtagere_cuisineId_numero_key" ON "AllotEtagere"("cuisineId", "numero");
ALTER TABLE "AllotEtagere" ADD CONSTRAINT "AllotEtagere_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- S'il n'existe qu'un code cuisine centrale, le local existant devient le sien
UPDATE "AllotLocal" SET "cuisineId" = (SELECT "id" FROM "SiteGestion" WHERE "accesCuisineCentrale")
  WHERE "cuisineId" IS NULL AND (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale") = 1;
UPDATE "AllotEtagere" SET "cuisineId" = (SELECT "id" FROM "SiteGestion" WHERE "accesCuisineCentrale")
  WHERE "cuisineId" IS NULL AND (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale") = 1;
