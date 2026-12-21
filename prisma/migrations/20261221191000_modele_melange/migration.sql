-- Modèle en mélange : plats servis ensemble dans les mêmes bacs
ALTER TABLE "ModeleCondi" ADD COLUMN "melange" BOOLEAN NOT NULL DEFAULT false;
