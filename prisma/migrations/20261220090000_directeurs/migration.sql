-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'DIRECTEUR';

-- AlterTable
ALTER TABLE "EnvoiDecade" ADD COLUMN     "viseLe" TIMESTAMP(3),
ADD COLUMN     "visePar" TEXT;

-- AlterTable
ALTER TABLE "SiteGestion" ADD COLUMN     "directeurId" INTEGER;

-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "modulesAutorises" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "secteur" TEXT;

-- AddForeignKey
ALTER TABLE "SiteGestion" ADD CONSTRAINT "SiteGestion_directeurId_fkey" FOREIGN KEY ("directeurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;

