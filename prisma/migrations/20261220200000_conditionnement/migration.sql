-- CreateTable
CREATE TABLE "GnFormat" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "longueur" INTEGER NOT NULL,
    "largeur" INTEGER NOT NULL,
    "profondeurs" INTEGER[] DEFAULT ARRAY[20, 40, 65, 100, 150, 200]::INTEGER[],
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "GnFormat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GnRegle" (
    "id" SERIAL NOT NULL,
    "composante" TEXT,
    "min" INTEGER NOT NULL,
    "max" INTEGER,
    "formatId" INTEGER,
    "profondeur" INTEGER,
    "portionsParBac" INTEGER,
    "commentaire" TEXT,

    CONSTRAINT "GnRegle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GnFormat_code_key" ON "GnFormat"("code");

-- CreateIndex
CREATE INDEX "GnRegle_composante_idx" ON "GnRegle"("composante");

-- AddForeignKey
ALTER TABLE "GnRegle" ADD CONSTRAINT "GnRegle_formatId_fkey" FOREIGN KEY ("formatId") REFERENCES "GnFormat"("id") ON DELETE SET NULL ON UPDATE CASCADE;
