-- CreateTable
CREATE TABLE "Devis" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "numero" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'BROUILLON',
    "date" DATE NOT NULL,
    "validite" DATE NOT NULL,
    "etablissementId" INTEGER,
    "clientNom" TEXT NOT NULL,
    "clientContact" TEXT,
    "clientAdresse" TEXT,
    "clientSiret" TEXT,
    "clientTva" TEXT,
    "objet" TEXT,
    "periode" TEXT,
    "remise" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "acompte" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "conditions" TEXT,
    "creePar" TEXT NOT NULL,
    "envoyeLe" TIMESTAMP(3),
    "reponduLe" TIMESTAMP(3),
    "reponse" TEXT,
    "factureId" INTEGER,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Devis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneDevis" (
    "id" SERIAL NOT NULL,
    "devisId" INTEGER NOT NULL,
    "designation" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "unite" TEXT NOT NULL DEFAULT 'unité',
    "prixHT" DOUBLE PRECISION NOT NULL,
    "tauxTva" DOUBLE PRECISION NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LigneDevis_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Devis_factureId_key" ON "Devis"("factureId");

-- CreateIndex
CREATE INDEX "Devis_siteId_date_idx" ON "Devis"("siteId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Devis_siteId_numero_key" ON "Devis"("siteId", "numero");

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_etablissementId_fkey" FOREIGN KEY ("etablissementId") REFERENCES "Etablissement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Devis" ADD CONSTRAINT "Devis_factureId_fkey" FOREIGN KEY ("factureId") REFERENCES "Facture"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneDevis" ADD CONSTRAINT "LigneDevis_devisId_fkey" FOREIGN KEY ("devisId") REFERENCES "Devis"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Le module Devis s'ouvre là où la facturation l'est déjà : codes de gestion, et directeurs de secteur qui peuvent l'ouvrir
UPDATE "SiteGestion" SET "modules" = array_append("modules", 'devis') WHERE 'factures' = ANY("modules") AND NOT ('devis' = ANY("modules"));
UPDATE "Utilisateur" SET "modulesAutorises" = array_append("modulesAutorises", 'devis') WHERE 'factures' = ANY("modulesAutorises") AND NOT ('devis' = ANY("modulesAutorises"));
