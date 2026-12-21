-- Menus de référence (administrateur, directeur de secteur, diététicienne) repris par les gestions
ALTER TABLE "CarteMenu" ADD COLUMN "reference" BOOLEAN NOT NULL DEFAULT false;
