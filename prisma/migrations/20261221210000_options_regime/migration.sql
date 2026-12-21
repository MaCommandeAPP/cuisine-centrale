-- Options de régime dans les menus (Sans porc, Sans viande, Sans gluten, Sans lactose)
ALTER TABLE "PlatMenu" ADD COLUMN "option" TEXT;
ALTER TABLE "LigneCommande" ADD COLUMN "option" TEXT;
