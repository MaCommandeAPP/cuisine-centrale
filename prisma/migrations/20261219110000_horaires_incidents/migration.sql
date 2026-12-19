-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "fermeDebut" TEXT,
ADD COLUMN     "fermeFin" TEXT,
ADD COLUMN     "livrerApres" TEXT;

-- CreateTable
CREATE TABLE "IncidentTournee" (
    "id" SERIAL NOT NULL,
    "tourneeJourId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "retardDeclare" INTEGER,
    "retardEstime" INTEGER NOT NULL,
    "prochainArretId" INTEGER,
    "prochainNom" TEXT,
    "heurePrevue" TEXT,
    "heureEstimee" TEXT,
    "trajetRestant" INTEGER,
    "methode" TEXT,
    "clientsEnRetard" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "retardReel" INTEGER,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resoluLe" TIMESTAMP(3),

    CONSTRAINT "IncidentTournee_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "IncidentTournee" ADD CONSTRAINT "IncidentTournee_tourneeJourId_fkey" FOREIGN KEY ("tourneeJourId") REFERENCES "TourneeJour"("id") ON DELETE CASCADE ON UPDATE CASCADE;

