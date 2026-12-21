-- Les réglages de livraison deviennent propres à chaque cuisine centrale : on recopie les réglages communs
UPDATE "Parametres" p SET
  "dureeMaxTournee" = c."dureeMaxTournee", "portionsParConteneur" = c."portionsParConteneur", "vitesseMoyenne" = c."vitesseMoyenne",
  "routage" = c."routage", "eviterPeages" = c."eviterPeages", "joursLivraison" = c."joursLivraison"
FROM "Parametres" c
WHERE c."id" = 1 AND p."siteId" IS NOT NULL;
