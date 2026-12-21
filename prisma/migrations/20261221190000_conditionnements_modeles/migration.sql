-- AlterTable
ALTER TABLE "Parametres" ADD COLUMN     "modeProduction" TEXT NOT NULL DEFAULT 'CONDITIONNEMENT';

-- AlterTable
ALTER TABLE "Recette" ADD COLUMN     "atelier" TEXT,
ADD COLUMN     "modeleCondiId" INTEGER;

-- CreateTable
CREATE TABLE "Contenant" (
    "id" SERIAL NOT NULL,
    "groupe" TEXT NOT NULL DEFAULT 'GN',
    "libelle" TEXT NOT NULL,
    "libelleSite" TEXT,
    "formatId" INTEGER,
    "profondeur" INTEGER,
    "consigne" BOOLEAN NOT NULL DEFAULT false,
    "recyclable" BOOLEAN NOT NULL DEFAULT false,
    "lavageClient" BOOLEAN NOT NULL DEFAULT false,
    "collectif" BOOLEAN NOT NULL DEFAULT true,
    "poidsVide" DOUBLE PRECISION,
    "poidsMin" DOUBLE PRECISION,
    "poidsMax" DOUBLE PRECISION,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Contenant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeleCondi" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "dossier" TEXT NOT NULL DEFAULT 'Plat',
    "poidsMin" DOUBLE PRECISION,
    "poidsMax" DOUBLE PRECISION,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "ModeleCondi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModeleContenant" (
    "modeleId" INTEGER NOT NULL,
    "contenantId" INTEGER NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ModeleContenant_pkey" PRIMARY KEY ("modeleId","contenantId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Contenant_libelle_key" ON "Contenant"("libelle");

-- CreateIndex
CREATE UNIQUE INDEX "ModeleCondi_nom_key" ON "ModeleCondi"("nom");

-- AddForeignKey
ALTER TABLE "Recette" ADD CONSTRAINT "Recette_modeleCondiId_fkey" FOREIGN KEY ("modeleCondiId") REFERENCES "ModeleCondi"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contenant" ADD CONSTRAINT "Contenant_formatId_fkey" FOREIGN KEY ("formatId") REFERENCES "GnFormat"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeleContenant" ADD CONSTRAINT "ModeleContenant_modeleId_fkey" FOREIGN KEY ("modeleId") REFERENCES "ModeleCondi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModeleContenant" ADD CONSTRAINT "ModeleContenant_contenantId_fkey" FOREIGN KEY ("contenantId") REFERENCES "Contenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

