-- AlterTable
ALTER TABLE "Utilisateur" ADD COLUMN     "droits" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "fonction" TEXT;

-- CreateTable
CREATE TABLE "InvitationCompte" (
    "id" TEXT NOT NULL,
    "utilisateurId" INTEGER NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "utiliseLe" TIMESTAMP(3),

    CONSTRAINT "InvitationCompte_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InvitationCompte_utilisateurId_idx" ON "InvitationCompte"("utilisateurId");

-- AddForeignKey
ALTER TABLE "InvitationCompte" ADD CONSTRAINT "InvitationCompte_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Reprise des comptes existants : fonction et droits par défaut
UPDATE "Utilisateur" SET "fonction" = 'administrateur', "droits" = ARRAY['admin'] WHERE "role" = 'ADMIN';
UPDATE "Utilisateur" SET "fonction" = 'directeur_secteur', "droits" = ARRAY['direction'] WHERE "role" = 'DIRECTEUR';
UPDATE "Utilisateur" SET "fonction" = 'directeur_cuisine', "droits" = ARRAY['production','livraisons','clients','referentiels','haccp'] WHERE "role" = 'CUISINE';
