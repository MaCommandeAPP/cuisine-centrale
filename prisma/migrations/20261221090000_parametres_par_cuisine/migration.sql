-- Paramètres propres à chaque code de gestion « cuisine centrale » (la ligne id = 1 reste les réglages communs)
CREATE SEQUENCE IF NOT EXISTS "Parametres_id_seq" OWNED BY "Parametres"."id";
SELECT setval('"Parametres_id_seq"', GREATEST((SELECT COALESCE(MAX("id"), 1) FROM "Parametres"), 1));
ALTER TABLE "Parametres" ALTER COLUMN "id" SET DEFAULT nextval('"Parametres_id_seq"');
ALTER TABLE "Parametres" ADD COLUMN "siteId" INTEGER;
CREATE UNIQUE INDEX "Parametres_siteId_key" ON "Parametres"("siteId");
ALTER TABLE "Parametres" ADD CONSTRAINT "Parametres_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
