-- Allotissement devient un module à part : on le garde ouvert là où il l'était déjà
-- (codes de gestion « cuisine centrale » et directeurs de cuisine centrale). Décochable ensuite.
UPDATE "SiteGestion" SET "modules" = array_append("modules", 'allotissement')
  WHERE "accesCuisineCentrale" = true AND NOT ('allotissement' = ANY("modules"));
UPDATE "Utilisateur" SET "droits" = array_append("droits", 'allotissement')
  WHERE "fonction" = 'directeur_cuisine' AND NOT ('allotissement' = ANY("droits"));
