-- AlterTable
ALTER TABLE "VariablePaie" ADD COLUMN     "nature" TEXT NOT NULL DEFAULT 'AUTRE';

-- CreateTable
CREATE TABLE "HeuresSalarie" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "salarieId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "heures" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "HeuresSalarie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaieReelle" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "brut" DOUBLE PRECISION NOT NULL,
    "charges" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "PaieReelle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MissionInterim" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "poste" TEXT,
    "agence" TEXT NOT NULL,
    "motif" TEXT,
    "debut" DATE NOT NULL,
    "fin" DATE NOT NULL,
    "heuresPrevues" DOUBLE PRECISION NOT NULL,
    "tauxHT" DOUBLE PRECISION NOT NULL,
    "heuresFacturees" DOUBLE PRECISION,
    "ecartAccepte" BOOLEAN NOT NULL DEFAULT false,
    "depenseId" INTEGER,

    CONSTRAINT "MissionInterim_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "HeuresSalarie_siteId_mois_idx" ON "HeuresSalarie"("siteId", "mois");

-- CreateIndex
CREATE UNIQUE INDEX "HeuresSalarie_salarieId_mois_key" ON "HeuresSalarie"("salarieId", "mois");

-- CreateIndex
CREATE UNIQUE INDEX "PaieReelle_siteId_mois_key" ON "PaieReelle"("siteId", "mois");

-- CreateIndex
CREATE INDEX "MissionInterim_siteId_mois_idx" ON "MissionInterim"("siteId", "mois");

-- AddForeignKey
ALTER TABLE "HeuresSalarie" ADD CONSTRAINT "HeuresSalarie_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HeuresSalarie" ADD CONSTRAINT "HeuresSalarie_salarieId_fkey" FOREIGN KEY ("salarieId") REFERENCES "Salarie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaieReelle" ADD CONSTRAINT "PaieReelle_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionInterim" ADD CONSTRAINT "MissionInterim_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionInterim" ADD CONSTRAINT "MissionInterim_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES "Depense"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Factures de personnel : intérim, médecine du travail, formation (une base neuve les reçoit au premier lancement)
INSERT INTO "CategorieGestion" ("type", "libelle", "groupe", "ordre")
SELECT 'FRAIS', x.libelle, 'PERSONNEL', x.ordre
FROM (VALUES
  ('Intérim', 60),
  ('Médecine du travail', 61),
  ('Formation', 62),
  ('Primes et 13e mois à verser (chargés)', 63)
) AS x(libelle, ordre)
WHERE EXISTS (SELECT 1 FROM "CategorieGestion")
ON CONFLICT ("type", "libelle") DO UPDATE SET "groupe" = EXCLUDED."groupe";

-- Éléments variables déjà saisis : primes et heures supplémentaires reconnues à leur libellé
UPDATE "VariablePaie" SET "nature" = 'PRIME' WHERE "libelle" ILIKE '%prime%';
UPDATE "VariablePaie" SET "nature" = 'HEURES' WHERE "nature" = 'AUTRE' AND "libelle" ILIKE '%heure%';
