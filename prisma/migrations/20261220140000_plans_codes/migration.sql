-- Plans de production : codes de gestion des clients compris dans le plan (vide : tous les clients)
ALTER TABLE "PlanProduction" ADD COLUMN "codes" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
