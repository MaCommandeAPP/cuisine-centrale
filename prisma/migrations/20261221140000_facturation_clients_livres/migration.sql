-- Facturation des repas livrés aux clients d'une cuisine centrale
-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "factureAdresse" TEXT,
ADD COLUMN     "factureNom" TEXT,
ADD COLUMN     "factureSiret" TEXT,
ADD COLUMN     "factureTva" TEXT;

-- AlterTable
ALTER TABLE "Facture" ADD COLUMN     "etablissementId" INTEGER;

-- AddForeignKey
ALTER TABLE "Facture" ADD CONSTRAINT "Facture_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- AlterTable
ALTER TABLE "Commande" ADD COLUMN     "factureId" INTEGER;
-- AddForeignKey
ALTER TABLE "Commande" ADD CONSTRAINT "Commande_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE SET NULL ON UPDATE CASCADE;
