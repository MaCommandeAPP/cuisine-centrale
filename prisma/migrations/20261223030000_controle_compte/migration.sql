-- CreateTable
CREATE TABLE "ControleCompte" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "poste" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,
    "par" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ControleCompte_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ControleCompte_siteId_mois_poste_libelle_key" ON "ControleCompte"("siteId", "mois", "poste", "libelle");

-- AddForeignKey
ALTER TABLE "ControleCompte" ADD CONSTRAINT "ControleCompte_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
