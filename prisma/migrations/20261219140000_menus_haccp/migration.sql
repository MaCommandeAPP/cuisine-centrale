-- DropIndex
DROP INDEX "Menu_date_repas_key";

-- AlterTable
ALTER TABLE "Etablissement" ADD COLUMN     "carteId" INTEGER;

-- AlterTable
ALTER TABLE "Menu" ADD COLUMN     "carteId" INTEGER;

-- AlterTable
ALTER TABLE "SiteGestion" ALTER COLUMN "modules" SET DEFAULT ARRAY['effectifs', 'achats', 'frais', 'personnel', 'ventes', 'factures', 'pilotage', 'haccp']::TEXT[];

-- CreateTable
CREATE TABLE "CarteMenu" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "siteId" INTEGER,
    "ordre" INTEGER NOT NULL DEFAULT 0,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CarteMenu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpParametres" (
    "espace" TEXT NOT NULL,
    "tCuissonMin" DOUBLE PRECISION NOT NULL DEFAULT 63,
    "tRefroidDebut" DOUBLE PRECISION NOT NULL DEFAULT 63,
    "tRefroidFin" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "dureeRefroidMax" INTEGER NOT NULL DEFAULT 120,
    "tRemiseMin" DOUBLE PRECISION NOT NULL DEFAULT 63,
    "dureeRemiseMax" INTEGER NOT NULL DEFAULT 60,
    "tMaintienChaudMin" DOUBLE PRECISION NOT NULL DEFAULT 63,
    "tReceptionFrais" DOUBLE PRECISION NOT NULL DEFAULT 4,
    "tReceptionSurgele" DOUBLE PRECISION NOT NULL DEFAULT -18,
    "tLivraisonMax" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "joursPlatTemoin" INTEGER NOT NULL DEFAULT 5,
    "alerteDlcJours" INTEGER NOT NULL DEFAULT 2,
    "tauxHuileMax" DOUBLE PRECISION NOT NULL DEFAULT 24,
    "pointsReception" TEXT[] DEFAULT ARRAY['Propreté du camion', 'Emballages intacts', 'Étiquetage complet (DLC, lot, origine)', 'Aspect et odeur des produits', 'Estampille sanitaire présente']::TEXT[],
    "typesControles" TEXT[] DEFAULT ARRAY['Huile de friture', 'Lutte contre les nuisibles', 'Analyse microbiologique', 'Maintenance du matériel', 'Formation hygiène', 'Contrôle de l''eau']::TEXT[],
    "zonesNettoyage" TEXT[] DEFAULT ARRAY['Réception', 'Légumerie', 'Préparations froides', 'Cuisson', 'Conditionnement', 'Chambres froides', 'Plonge', 'Vestiaires', 'Quai de livraison']::TEXT[],

    CONSTRAINT "HaccpParametres_pkey" PRIMARY KEY ("espace")
);

-- CreateTable
CREATE TABLE "HaccpEquipement" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "tMin" DOUBLE PRECISION,
    "tMax" DOUBLE PRECISION,
    "relevesParJour" INTEGER NOT NULL DEFAULT 2,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "HaccpEquipement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpReleve" (
    "id" SERIAL NOT NULL,
    "equipementId" INTEGER NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "valeur" DOUBLE PRECISION NOT NULL,
    "conforme" BOOLEAN NOT NULL,
    "action" TEXT,
    "auteur" TEXT NOT NULL,

    CONSTRAINT "HaccpReleve_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpReception" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fournisseurId" INTEGER,
    "fournisseur" TEXT NOT NULL,
    "bonLivraison" TEXT,
    "tCamion" DOUBLE PRECISION,
    "points" JSONB NOT NULL,
    "conforme" BOOLEAN NOT NULL,
    "commentaire" TEXT,
    "auteur" TEXT NOT NULL,

    CONSTRAINT "HaccpReception_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpLot" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "receptionId" INTEGER,
    "produitId" INTEGER,
    "produitNom" TEXT NOT NULL,
    "numeroLot" TEXT NOT NULL,
    "dlc" DATE,
    "quantite" DOUBLE PRECISION NOT NULL,
    "unite" TEXT NOT NULL DEFAULT 'g',
    "restant" DOUBLE PRECISION NOT NULL,
    "temperature" DOUBLE PRECISION,
    "conforme" BOOLEAN NOT NULL DEFAULT true,
    "motif" TEXT,
    "origine" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HaccpLot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpUtilisation" (
    "id" SERIAL NOT NULL,
    "lotId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas" NOT NULL,
    "recetteId" INTEGER,
    "recetteNom" TEXT NOT NULL,
    "quantite" DOUBLE PRECISION NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HaccpUtilisation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpCuisson" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas",
    "recetteId" INTEGER,
    "recetteNom" TEXT NOT NULL,
    "etape" TEXT NOT NULL,
    "tDebut" DOUBLE PRECISION,
    "heureDebut" TEXT,
    "tFin" DOUBLE PRECISION,
    "heureFin" TEXT,
    "duree" INTEGER,
    "conforme" BOOLEAN NOT NULL,
    "action" TEXT,
    "auteur" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HaccpCuisson_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpPlatTemoin" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "repas" "Repas" NOT NULL,
    "recetteId" INTEGER,
    "recetteNom" TEXT NOT NULL,
    "preleveLe" TIMESTAMP(3),
    "prelevePar" TEXT,
    "conserverJusquau" DATE NOT NULL,
    "detruitLe" TIMESTAMP(3),

    CONSTRAINT "HaccpPlatTemoin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpTache" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "element" TEXT NOT NULL,
    "frequence" TEXT NOT NULL,
    "produit" TEXT,
    "methode" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ordre" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "HaccpTache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpNettoyage" (
    "id" SERIAL NOT NULL,
    "tacheId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "fait" BOOLEAN NOT NULL DEFAULT true,
    "auteur" TEXT NOT NULL,
    "commentaire" TEXT,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HaccpNettoyage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpNonConformite" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "le" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "categorie" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "action" TEXT,
    "responsable" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'OUVERTE',
    "clotureeLe" TIMESTAMP(3),
    "source" TEXT,

    CONSTRAINT "HaccpNonConformite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HaccpControle" (
    "id" SERIAL NOT NULL,
    "espace" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "type" TEXT NOT NULL,
    "libelle" TEXT,
    "valeur" DOUBLE PRECISION,
    "resultat" TEXT,
    "conforme" BOOLEAN NOT NULL DEFAULT true,
    "prestataire" TEXT,
    "prochain" DATE,
    "auteur" TEXT NOT NULL,

    CONSTRAINT "HaccpControle_pkey" PRIMARY KEY ("id")
);

-- Menus existants : rattachés au « Menu principal »
INSERT INTO "CarteMenu" ("nom", "description", "ordre", "actif") VALUES ('Menu principal', 'Menu proposé par défaut aux établissements', 0, true);
UPDATE "Menu" SET "carteId" = (SELECT "id" FROM "CarteMenu" WHERE "nom" = 'Menu principal');
ALTER TABLE "Menu" ALTER COLUMN "carteId" SET NOT NULL;
-- Module HACCP ouvert aux codes de gestion existants
UPDATE "SiteGestion" SET "modules" = array_append("modules", 'haccp') WHERE NOT ('haccp' = ANY("modules"));

-- CreateIndex
CREATE UNIQUE INDEX "CarteMenu_nom_key" ON "CarteMenu"("nom");

-- CreateIndex
CREATE UNIQUE INDEX "HaccpPlatTemoin_espace_date_repas_recetteNom_key" ON "HaccpPlatTemoin"("espace", "date", "repas", "recetteNom");

-- CreateIndex
CREATE UNIQUE INDEX "HaccpNettoyage_tacheId_date_key" ON "HaccpNettoyage"("tacheId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Menu_carteId_date_repas_key" ON "Menu"("carteId", "date", "repas");

-- AddForeignKey
ALTER TABLE "Etablissement" ADD CONSTRAINT "Etablissement_carteId_fkey" FOREIGN KEY ("carteId") REFERENCES "CarteMenu"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CarteMenu" ADD CONSTRAINT "CarteMenu_siteId_fkey" FOREIGN KEY ("siteId") REFERENCES "SiteGestion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Menu" ADD CONSTRAINT "Menu_carteId_fkey" FOREIGN KEY ("carteId") REFERENCES "CarteMenu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HaccpReleve" ADD CONSTRAINT "HaccpReleve_equipementId_fkey" FOREIGN KEY ("equipementId") REFERENCES "HaccpEquipement"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HaccpLot" ADD CONSTRAINT "HaccpLot_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES "HaccpReception"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HaccpLot" ADD CONSTRAINT "HaccpLot_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HaccpUtilisation" ADD CONSTRAINT "HaccpUtilisation_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "HaccpLot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HaccpNettoyage" ADD CONSTRAINT "HaccpNettoyage_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES "HaccpTache"("id") ON DELETE CASCADE ON UPDATE CASCADE;

