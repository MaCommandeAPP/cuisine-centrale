-- Prévisionnel des commandes clients : nombre de repas prévus par client, repas et type de convive
-- CreateTable
CREATE TABLE "Prevision" (
    "id" SERIAL NOT NULL,
    "etablissementId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas" NOT NULL,
    "reference" DATE NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Prevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LignePrevision" (
    "previsionId" INTEGER NOT NULL,
    "typeConviveId" INTEGER NOT NULL,
    "quantite" INTEGER NOT NULL,

    CONSTRAINT "LignePrevision_pkey" PRIMARY KEY ("previsionId","typeConviveId")
);

-- CreateIndex
CREATE INDEX "Prevision_date_idx" ON "Prevision"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Prevision_etablissementId_date_repas_key" ON "Prevision"("etablissementId", "date", "repas");

-- AddForeignKey
ALTER TABLE "Prevision" ADD CONSTRAINT "Prevision_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LignePrevision" ADD CONSTRAINT "LignePrevision_previsionId_fkey" FOREIGN KEY ("previsionId") REFERENCES "Prevision"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LignePrevision" ADD CONSTRAINT "LignePrevision_typeConviveId_fkey" FOREIGN KEY ("typeConviveId") REFERENCES "TypeConvive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

