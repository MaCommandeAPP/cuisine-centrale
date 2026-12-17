-- CreateTable
CREATE TABLE "Parametres" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nomCuisine" TEXT NOT NULL DEFAULT 'Cuisine centrale',
    "adresse" TEXT,
    "telephone" TEXT,
    "numeroAgrement" TEXT,
    "conservation" TEXT NOT NULL DEFAULT 'À conserver entre 0 et 3 °C',
    "mentionEtiquette" TEXT,

    CONSTRAINT "Parametres_pkey" PRIMARY KEY ("id")
);
