-- Logo de la société (affiché à la connexion, dans les menus et sur les documents)
ALTER TABLE "Parametres" ADD COLUMN "logo" BYTEA,
ADD COLUMN "logoType" TEXT,
ADD COLUMN "logoMajLe" TIMESTAMP(3);
