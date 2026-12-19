-- AlterTable
ALTER TABLE "IngredientRecette" ADD COLUMN     "tauxPerte" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Recette" ADD COLUMN     "generePar" TEXT,
ADD COLUMN     "suggestions" JSONB;

-- CreateTable
CREATE TABLE "RecetteLiee" (
    "id" SERIAL NOT NULL,
    "parentId" INTEGER NOT NULL,
    "enfantId" INTEGER NOT NULL,

    CONSTRAINT "RecetteLiee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrouillonRecetteIA" (
    "id" SERIAL NOT NULL,
    "intitule" TEXT NOT NULL,
    "precisions" TEXT,
    "parentId" INTEGER,
    "cibleId" INTEGER,
    "donnees" JSONB NOT NULL,
    "coutUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrouillonRecetteIA_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecetteLiee_parentId_enfantId_key" ON "RecetteLiee"("parentId", "enfantId");

-- AddForeignKey
ALTER TABLE "RecetteLiee" ADD CONSTRAINT "RecetteLiee_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Recette"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecetteLiee" ADD CONSTRAINT "RecetteLiee_enfantId_fkey" FOREIGN KEY ("enfantId") REFERENCES "Recette"("id") ON DELETE CASCADE ON UPDATE CASCADE;

