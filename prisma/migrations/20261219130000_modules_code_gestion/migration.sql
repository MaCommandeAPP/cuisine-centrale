-- AlterTable
ALTER TABLE "SiteGestion" ADD COLUMN     "modules" TEXT[] DEFAULT ARRAY['effectifs', 'achats', 'frais', 'personnel', 'ventes', 'factures', 'pilotage']::TEXT[];

