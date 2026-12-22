-- CreateTable
CREATE TABLE "JoursServis" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "jours" INTEGER NOT NULL,

    CONSTRAINT "JoursServis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "JoursServis_siteId_mois_key" ON "JoursServis"("siteId", "mois");

-- AddForeignKey
ALTER TABLE "JoursServis" ADD CONSTRAINT "JoursServis_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
