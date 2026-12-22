-- Tchat d'aide : réponses par l'IA, désactivables par la société
ALTER TABLE "Parametres" ADD COLUMN "aideIa" BOOLEAN NOT NULL DEFAULT true;
