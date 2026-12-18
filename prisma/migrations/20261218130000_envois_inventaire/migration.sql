-- AlterTable
ALTER TABLE "Depense" ADD COLUMN     "envoiId" INTEGER,
ADD COLUMN     "numeroFacture" TEXT;

-- CreateTable
CREATE TABLE "EnvoiDecade" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "decade" INTEGER NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'ENVOYE',
    "envoyeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "controleLe" TIMESTAMP(3),
    "commentaire" TEXT,
    "nbFactures" INTEGER NOT NULL DEFAULT 0,
    "totalHT" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalTTC" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "EnvoiDecade_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneInventaire" (
    "id" SERIAL NOT NULL,
    "inventaireId" INTEGER NOT NULL,
    "produit" TEXT NOT NULL,
    "reference" TEXT,
    "famille" TEXT,
    "unite" TEXT NOT NULL DEFAULT 'kg',
    "quantite" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "prixUnitaireHT" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LigneInventaire_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EnvoiDecade_siteId_mois_decade_key" ON "EnvoiDecade"("siteId", "mois", "decade");

-- AddForeignKey
ALTER TABLE "Depense" ADD CONSTRAINT "Depense_envoiId_fkey" FOREIGN KEY ("envoiId") REFERENCES "EnvoiDecade"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EnvoiDecade" ADD CONSTRAINT "EnvoiDecade_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneInventaire" ADD CONSTRAINT "LigneInventaire_inventaireId_fkey" FOREIGN KEY ("inventaireId") REFERENCES "Inventaire"("id") ON DELETE CASCADE ON UPDATE CASCADE;

