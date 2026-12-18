-- Lien d'accès des établissements (rempli par l'application avec un jeton aléatoire)
ALTER TABLE "Etablissement" ADD COLUMN "lienAcces" TEXT;
CREATE UNIQUE INDEX "Etablissement_lienAcces_key" ON "Etablissement"("lienAcces");

-- Adresses autorisées par établissement
CREATE TABLE "AccesEtablissement" (
    "email" TEXT NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "ajouteLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccesEtablissement_pkey" PRIMARY KEY ("email","etablissementId")
);
CREATE INDEX "AccesEtablissement_email_idx" ON "AccesEtablissement"("email");
ALTER TABLE "AccesEtablissement" ADD CONSTRAINT "AccesEtablissement_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Reprise des comptes établissement existants
INSERT INTO "AccesEtablissement" ("email", "etablissementId")
SELECT lower("email"), "etablissementId" FROM "Utilisateur" WHERE "etablissementId" IS NOT NULL
ON CONFLICT DO NOTHING;

ALTER TABLE "Utilisateur" DROP CONSTRAINT "Utilisateur_etablissementId_fkey";
ALTER TABLE "Utilisateur" DROP COLUMN "etablissementId",
ALTER COLUMN "motDePasse" DROP NOT NULL;

-- Liens de connexion à usage unique
CREATE TABLE "JetonConnexion" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "expireLe" TIMESTAMP(3) NOT NULL,
    "utiliseLe" TIMESTAMP(3),
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JetonConnexion_pkey" PRIMARY KEY ("id")
);
