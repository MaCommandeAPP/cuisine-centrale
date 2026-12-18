-- AlterTable
ALTER TABLE "Facture" ADD COLUMN     "mois" TEXT;

-- AlterTable
ALTER TABLE "SiteGestion" ADD COLUMN     "clientAdresse" TEXT,
ADD COLUMN     "clientNom" TEXT,
ADD COLUMN     "clientSiret" TEXT,
ADD COLUMN     "clientTva" TEXT;

-- CreateTable
CREATE TABLE "TarifRepas" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "service" TEXT NOT NULL,
    "convive" TEXT NOT NULL,
    "prixHT" DOUBLE PRECISION NOT NULL,
    "tauxTva" DOUBLE PRECISION NOT NULL DEFAULT 10,

    CONSTRAINT "TarifRepas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TarifRepas_siteId_service_convive_key" ON "TarifRepas"("siteId", "service", "convive");

-- AddForeignKey
ALTER TABLE "TarifRepas" ADD CONSTRAINT "TarifRepas_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

