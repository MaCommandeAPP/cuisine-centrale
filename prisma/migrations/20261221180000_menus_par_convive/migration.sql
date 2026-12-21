-- Menu composé pour un type de convive
ALTER TABLE "CarteMenu" ADD COLUMN "typeConviveId" INTEGER;
ALTER TABLE "CarteMenu" ADD CONSTRAINT "CarteMenu_typeConviveId_fkey" FOREIGN KEY ("typeConviveId") REFERENCES "TypeConvive"("id") ON DELETE SET NULL ON UPDATE CASCADE;
