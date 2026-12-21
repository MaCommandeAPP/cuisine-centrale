-- HACCP, stock et commandes fournisseurs propres à chaque cuisine centrale.
-- S'il n'existe qu'un seul code « cuisine centrale », les données de la cuisine (espace "cuisine") lui sont rattachées.
CREATE TEMP TABLE _cc AS SELECT (SELECT MIN("id") FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) AS id,
  (SELECT COUNT(*) FROM "SiteGestion" WHERE "accesCuisineCentrale" = true) AS nb;

-- Bons de commande fournisseurs de la cuisine
ALTER TABLE "CommandeFournisseur" ADD COLUMN "cuisineId" INTEGER;
ALTER TABLE "CommandeFournisseur" ADD CONSTRAINT "CommandeFournisseur_cuisineId_fkey" FOREIGN KEY ("cuisineId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
UPDATE "CommandeFournisseur" SET "cuisineId" = (SELECT id FROM _cc) WHERE "siteId" IS NULL AND (SELECT nb FROM _cc) = 1;

-- Stock par espace (cuisine centrale ou site), repris du stock du catalogue
CREATE TABLE "StockProduit" (
    "espace" TEXT NOT NULL,
    "produitId" INTEGER NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "StockProduit_pkey" PRIMARY KEY ("espace","produitId")
);
ALTER TABLE "StockProduit" ADD CONSTRAINT "StockProduit_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
INSERT INTO "StockProduit" ("espace", "produitId", "quantite")
  SELECT CASE WHEN (SELECT nb FROM _cc) = 1 THEN (SELECT id FROM _cc)::text ELSE 'cuisine' END, "id", "stock" FROM "Produit" WHERE "stock" <> 0;
ALTER TABLE "Produit" DROP COLUMN "stock";

-- HACCP de la cuisine : rattaché au code cuisine centrale (s'il est unique)
UPDATE "HaccpParametres" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1
  AND NOT EXISTS (SELECT 1 FROM "HaccpParametres" h WHERE h."espace" = (SELECT id FROM _cc)::text);
UPDATE "HaccpEquipement" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpReception" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpLot" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpCuisson" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpPlatTemoin" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpTache" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpNonConformite" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;
UPDATE "HaccpControle" SET "espace" = (SELECT id FROM _cc)::text WHERE "espace" = 'cuisine' AND (SELECT nb FROM _cc) = 1;

DROP TABLE _cc;
