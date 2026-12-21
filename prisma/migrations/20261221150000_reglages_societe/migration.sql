-- Réglages propres à chaque société (mode plusieurs sociétés) et assistant de premier paramétrage
ALTER TABLE "Parametres" ADD COLUMN "nomSociete" TEXT;
ALTER TABLE "Parametres" ADD COLUMN "smtpUrl" TEXT;
ALTER TABLE "Parametres" ADD COLUMN "mailFrom" TEXT;
ALTER TABLE "Parametres" ADD COLUMN "cleIa" TEXT;
ALTER TABLE "Parametres" ADD COLUMN "premiersPasLe" TIMESTAMP(3);
