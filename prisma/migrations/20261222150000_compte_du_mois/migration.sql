-- AlterTable
ALTER TABLE "CategorieGestion" ADD COLUMN     "groupe" TEXT;

-- AlterTable
ALTER TABLE "Depense" ADD COLUMN     "echeance" DATE,
ADD COLUMN     "mois" TEXT,
ADD COLUMN     "pieceId" INTEGER;

-- AlterTable
ALTER TABLE "VariablePaie" ADD COLUMN     "interim" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PieceJointe" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "contenu" BYTEA NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PieceJointe_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Provision" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "categorie" TEXT NOT NULL,
    "fournisseur" TEXT,
    "libelle" TEXT,
    "montantHT" DOUBLE PRECISION NOT NULL,
    "moisDebut" TEXT NOT NULL,
    "moisFin" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Provision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SoldeProvision" (
    "id" SERIAL NOT NULL,
    "provisionId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "depenseId" INTEGER,

    CONSTRAINT "SoldeProvision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompteReference" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "poste" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "CompteReference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Provision_siteId_idx" ON "Provision"("siteId");

-- CreateIndex
CREATE UNIQUE INDEX "SoldeProvision_provisionId_mois_key" ON "SoldeProvision"("provisionId", "mois");

-- CreateIndex
CREATE UNIQUE INDEX "CompteReference_siteId_mois_poste_key" ON "CompteReference"("siteId", "mois", "poste");

-- AddForeignKey
ALTER TABLE "Depense" ADD CONSTRAINT "Depense_pieceId_fkey" FOREIGN KEY ("pieceId") REFERENCES "PieceJointe"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PieceJointe" ADD CONSTRAINT "PieceJointe_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Provision" ADD CONSTRAINT "Provision_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SoldeProvision" ADD CONSTRAINT "SoldeProvision_provisionId_fkey" FOREIGN KEY ("provisionId") REFERENCES "Provision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SoldeProvision" ADD CONSTRAINT "SoldeProvision_depenseId_fkey" FOREIGN KEY ("depenseId") REFERENCES "Depense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompteReference" ADD CONSTRAINT "CompteReference_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Chaque rubrique de frais est rattachée à une ligne du compte du mois
UPDATE "CategorieGestion" SET "groupe" = 'GENERAUX' WHERE "type" = 'FRAIS';
UPDATE "CategorieGestion" SET "groupe" = 'TRANSPORTS' WHERE "type" = 'FRAIS' AND "libelle" = 'Transport';

-- Nouvelles rubriques (une base neuve les reçoit avec les autres au premier lancement)
INSERT INTO "CategorieGestion" ("type", "libelle", "groupe", "ordre")
SELECT 'FRAIS', x.libelle, x.groupe, x.ordre
FROM (VALUES
  ('Analyses et laboratoire', 'GENERAUX', 50),
  ('Location de véhicules', 'TRANSPORTS', 51),
  ('Carburant', 'TRANSPORTS', 52),
  ('Entretien des véhicules', 'TRANSPORTS', 53),
  ('Déplacements', 'TRANSPORTS', 54),
  ('Frais bancaires et agios', 'FINANCIERS', 55),
  ('Frais de siège', 'GESTION', 56)
) AS x(libelle, groupe, ordre)
WHERE EXISTS (SELECT 1 FROM "CategorieGestion")
ON CONFLICT ("type", "libelle") DO UPDATE SET "groupe" = EXCLUDED."groupe";

-- Les factures d'intérim déjà saisies en « Non rattaché » ne doivent plus recevoir de charges patronales
UPDATE "VariablePaie" SET "interim" = true
WHERE "salarieId" IS NULL AND ("libelle" ILIKE '%intérim%' OR "libelle" ILIKE '%interim%');
