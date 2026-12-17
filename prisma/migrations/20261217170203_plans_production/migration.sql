-- CreateTable
CREATE TABLE "PlanProduction" (
    "id" SERIAL NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas" NOT NULL,
    "version" INTEGER NOT NULL,
    "commentaire" TEXT,
    "totalRepas" INTEGER NOT NULL,
    "coutAchats" DOUBLE PRECISION NOT NULL,
    "donnees" JSONB NOT NULL,
    "auteurId" INTEGER,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanProduction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlanProduction_date_idx" ON "PlanProduction"("date");

-- CreateIndex
CREATE UNIQUE INDEX "PlanProduction_date_repas_version_key" ON "PlanProduction"("date", "repas", "version");

-- AddForeignKey
ALTER TABLE "PlanProduction" ADD CONSTRAINT "PlanProduction_auteurId_fkey" FOREIGN KEY ("auteurId") REFERENCES "Utilisateur"("id") ON DELETE SET NULL ON UPDATE CASCADE;
