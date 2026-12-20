-- Client (établissement) rattaché à un code de gestion
ALTER TABLE "Etablissement" ADD COLUMN "siteId" INTEGER;

-- CreateIndex
CREATE INDEX "Etablissement_siteId_idx" ON "Etablissement"("siteId");

-- AddForeignKey
ALTER TABLE "Etablissement" ADD CONSTRAINT "Etablissement_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;
