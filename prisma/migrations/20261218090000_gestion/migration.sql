-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'GESTION';

-- CreateTable
CREATE TABLE "SiteGestion" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'Restaurant scolaire',
    "adresse" TEXT,
    "responsable" TEXT,
    "services" TEXT[] DEFAULT ARRAY['Déjeuner']::TEXT[],
    "coutDenreeCible" DOUBLE PRECISION,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "utilisateurId" INTEGER NOT NULL,

    CONSTRAINT "SiteGestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfilCharges" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProfilCharges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneCotisation" (
    "id" SERIAL NOT NULL,
    "profilId" INTEGER NOT NULL,
    "libelle" TEXT NOT NULL,
    "tauxPatronal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tauxSalarial" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LigneCotisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TauxTva" (
    "id" SERIAL NOT NULL,
    "taux" DOUBLE PRECISION NOT NULL,
    "libelle" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "TauxTva_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CategorieGestion" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CategorieGestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Salarie" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "nom" TEXT NOT NULL,
    "poste" TEXT NOT NULL,
    "contrat" TEXT NOT NULL DEFAULT 'CDI',
    "profilId" INTEGER NOT NULL,
    "etp" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "salaireBrut" DOUBLE PRECISION NOT NULL,
    "entreeLe" DATE NOT NULL,
    "sortieLe" DATE,

    CONSTRAINT "Salarie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VariablePaie" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "salarieId" INTEGER,
    "mois" TEXT NOT NULL,
    "libelle" TEXT NOT NULL,
    "montantBrut" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "VariablePaie_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Frequentation" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "service" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "nbRepas" INTEGER NOT NULL,

    CONSTRAINT "Frequentation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Depense" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "nature" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "fournisseur" TEXT,
    "categorie" TEXT NOT NULL,
    "libelle" TEXT,
    "montantHT" DOUBLE PRECISION NOT NULL,
    "tauxTva" DOUBLE PRECISION NOT NULL,
    "egalim" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Depense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vente" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "categorie" TEXT NOT NULL,
    "libelle" TEXT,
    "nbRepas" INTEGER,
    "montantHT" DOUBLE PRECISION NOT NULL,
    "tauxTva" DOUBLE PRECISION NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Vente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inventaire" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "mois" TEXT NOT NULL,
    "valeurHT" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Inventaire_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Budget" (
    "id" SERIAL NOT NULL,
    "siteId" INTEGER NOT NULL,
    "annee" INTEGER NOT NULL,
    "poste" TEXT NOT NULL,
    "montant" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Budget_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SiteGestion_code_key" ON "SiteGestion"("code");

-- CreateIndex
CREATE UNIQUE INDEX "SiteGestion_utilisateurId_key" ON "SiteGestion"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "ProfilCharges_nom_key" ON "ProfilCharges"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "TauxTva_taux_key" ON "TauxTva"("taux");

-- CreateIndex
CREATE UNIQUE INDEX "CategorieGestion_type_libelle_key" ON "CategorieGestion"("type", "libelle");

-- CreateIndex
CREATE INDEX "Frequentation_siteId_date_idx" ON "Frequentation"("siteId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Frequentation_siteId_date_service_categorie_key" ON "Frequentation"("siteId", "date", "service", "categorie");

-- CreateIndex
CREATE INDEX "Depense_siteId_date_idx" ON "Depense"("siteId", "date");

-- CreateIndex
CREATE INDEX "Vente_siteId_date_idx" ON "Vente"("siteId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Inventaire_siteId_mois_key" ON "Inventaire"("siteId", "mois");

-- CreateIndex
CREATE UNIQUE INDEX "Budget_siteId_annee_poste_key" ON "Budget"("siteId", "annee", "poste");

-- AddForeignKey
ALTER TABLE "SiteGestion" ADD CONSTRAINT "SiteGestion_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "Utilisateur"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCotisation" ADD CONSTRAINT "LigneCotisation_profilId_fkey" FOREIGN KEY ("profilId") REFERENCES "ProfilCharges"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Salarie" ADD CONSTRAINT "Salarie_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Salarie" ADD CONSTRAINT "Salarie_profilId_fkey" FOREIGN KEY ("profilId") REFERENCES "ProfilCharges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariablePaie" ADD CONSTRAINT "VariablePaie_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VariablePaie" ADD CONSTRAINT "VariablePaie_salarieId_fkey" FOREIGN KEY ("salarieId") REFERENCES "Salarie"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Frequentation" ADD CONSTRAINT "Frequentation_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Depense" ADD CONSTRAINT "Depense_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vente" ADD CONSTRAINT "Vente_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Inventaire" ADD CONSTRAINT "Inventaire_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

