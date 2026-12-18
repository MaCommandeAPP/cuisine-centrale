-- CreateEnum
CREATE TYPE "StatutTournee" AS ENUM ('PREVUE', 'EN_COURS', 'TERMINEE');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'CHAUFFEUR';

-- CreateTable
CREATE TABLE "Vehicule" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "immatriculation" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'Frigorifique',
    "capacite" INTEGER,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Vehicule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Chauffeur" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "telephone" TEXT,
    "permis" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "vehiculeId" INTEGER,
    "utilisateurId" INTEGER,

    CONSTRAINT "Chauffeur_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tournee" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "couleur" TEXT NOT NULL DEFAULT '#0f766e',
    "heureDepart" TEXT NOT NULL DEFAULT '07:00',
    "dureeArret" INTEGER NOT NULL DEFAULT 10,
    "dureeTrajet" INTEGER NOT NULL DEFAULT 15,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "vehiculeId" INTEGER,
    "chauffeurId" INTEGER,

    CONSTRAINT "Tournee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TourneeJour" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "tourneeId" INTEGER NOT NULL,
    "chauffeurId" INTEGER,
    "vehiculeId" INTEGER,
    "heureDepart" TEXT NOT NULL,
    "statut" "StatutTournee" NOT NULL DEFAULT 'PREVUE',
    "departLe" TIMESTAMP(3),
    "retourLe" TIMESTAMP(3),
    "tempDepart" DOUBLE PRECISION,

    CONSTRAINT "TourneeJour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArretLivraison" (
    "id" SERIAL NOT NULL,
    "tourneeJourId" INTEGER NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "arriveeLe" TIMESTAMP(3),
    "livreLe" TIMESTAMP(3),
    "temperature" DOUBLE PRECISION,
    "receptionnaire" TEXT,
    "reserves" TEXT,

    CONSTRAINT "ArretLivraison_pkey" PRIMARY KEY ("id")
);

-- Reprise des tournées saisies en texte libre : une tournée type par nom, ordre de passage alphabétique
ALTER TABLE "Etablissement" ADD COLUMN "consignesLivraison" TEXT,
ADD COLUMN "ordreTournee" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "tourneeId" INTEGER;
INSERT INTO "Tournee" ("nom") SELECT DISTINCT trim("tournee") FROM "Etablissement" WHERE "tournee" IS NOT NULL AND trim("tournee") <> '';
UPDATE "Etablissement" e SET "tourneeId" = t."id" FROM "Tournee" t WHERE t."nom" = trim(e."tournee");
UPDATE "Etablissement" e SET "ordreTournee" = o.rang FROM (SELECT "id", row_number() OVER (PARTITION BY "tourneeId" ORDER BY "nom") AS rang FROM "Etablissement" WHERE "tourneeId" IS NOT NULL) o WHERE o."id" = e."id";
ALTER TABLE "Etablissement" DROP COLUMN "tournee";

-- CreateIndex
CREATE UNIQUE INDEX "Vehicule_immatriculation_key" ON "Vehicule"("immatriculation");

-- CreateIndex
CREATE UNIQUE INDEX "Chauffeur_utilisateurId_key" ON "Chauffeur"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "Tournee_nom_key" ON "Tournee"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "TourneeJour_date_tourneeId_key" ON "TourneeJour"("date", "tourneeId");

-- CreateIndex
CREATE UNIQUE INDEX "ArretLivraison_tourneeJourId_etablissementId_key" ON "ArretLivraison"("tourneeJourId", "etablissementId");

-- AddForeignKey
ALTER TABLE "Etablissement" ADD CONSTRAINT "Etablissement_tourneeId_fkey" FOREIGN KEY ("tourneeId") REFERENCES "Tournee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chauffeur" ADD CONSTRAINT "Chauffeur_vehiculeId_fkey" FOREIGN KEY ("vehiculeId") REFERENCES "Vehicule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chauffeur" ADD CONSTRAINT "Chauffeur_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournee" ADD CONSTRAINT "Tournee_vehiculeId_fkey" FOREIGN KEY ("vehiculeId") REFERENCES "Vehicule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tournee" ADD CONSTRAINT "Tournee_chauffeurId_fkey" FOREIGN KEY ("chauffeurId") REFERENCES "Chauffeur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourneeJour" ADD CONSTRAINT "TourneeJour_tourneeId_fkey" FOREIGN KEY ("tourneeId") REFERENCES "Tournee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourneeJour" ADD CONSTRAINT "TourneeJour_chauffeurId_fkey" FOREIGN KEY ("chauffeurId") REFERENCES "Chauffeur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourneeJour" ADD CONSTRAINT "TourneeJour_vehiculeId_fkey" FOREIGN KEY ("vehiculeId") REFERENCES "Vehicule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArretLivraison" ADD CONSTRAINT "ArretLivraison_tourneeJourId_fkey" FOREIGN KEY ("tourneeJourId") REFERENCES "TourneeJour"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArretLivraison" ADD CONSTRAINT "ArretLivraison_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

