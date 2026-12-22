-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "facturation" TEXT NOT NULL DEFAULT 'REPAS';

-- CreateTable
CREATE TABLE "TarifClient" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "element" TEXT NOT NULL,
    "convive" TEXT NOT NULL,
    "prixHT" DOUBLE PRECISION,
    "tauxTva" DOUBLE PRECISION NOT NULL DEFAULT 10,

    CONSTRAINT "TarifClient_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TarifClient_etablissementId_mode_element_convive_key" ON "TarifClient"("etablissementId", "mode", "element", "convive");

-- AddForeignKey
ALTER TABLE "TarifClient" ADD CONSTRAINT "TarifClient_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
