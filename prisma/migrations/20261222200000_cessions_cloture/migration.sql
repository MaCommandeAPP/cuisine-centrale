-- CreateTable
CREATE TABLE "Cession" (
    "id" SERIAL NOT NULL,
    "deSiteId" INTEGER,
    "versSiteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "nature" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "montantHT" DOUBLE PRECISION NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'PROPOSEE',
    "motif" TEXT,
    "creePar" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "repondueLe" TIMESTAMP(3),

    CONSTRAINT "Cession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClotureMois" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'SOUMIS',
    "soumisLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "soumisPar" TEXT,
    "valideLe" TIMESTAMP(3),
    "validePar" TEXT,
    "clotureLe" TIMESTAMP(3),
    "cloturePar" TEXT,
    "commentaire" TEXT,
    "paie" JSONB,
    "compte" JSONB,

    CONSTRAINT "ClotureMois_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DateCloture" (
    "mois" TEXT NOT NULL,
    "date" DATE NOT NULL,

    CONSTRAINT "DateCloture_pkey" PRIMARY KEY ("mois")
);

-- CreateIndex
CREATE INDEX "Cession_versSiteId_mois_idx" ON "Cession"("versSiteId", "mois");

-- CreateIndex
CREATE INDEX "Cession_deSiteId_mois_idx" ON "Cession"("deSiteId", "mois");

-- CreateIndex
CREATE UNIQUE INDEX "ClotureMois_siteId_mois_key" ON "ClotureMois"("siteId", "mois");

-- AddForeignKey
ALTER TABLE "Cession" ADD CONSTRAINT "Cession_deSiteId_fkey" FOREIGN KEY ("deSiteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Cession" ADD CONSTRAINT "Cession_versSiteId_fkey" FOREIGN KEY ("versSiteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClotureMois" ADD CONSTRAINT "ClotureMois_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

