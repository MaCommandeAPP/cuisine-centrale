"use client";

import { useEffect } from "react";

// Retient l'espace affiché (administration ou cuisine centrale) pour que les pages partagées
// (fiches recettes, référentiels) gardent le même menu latéral.
export default function MemoEspace({ espace }: { espace: "admin" | "cuisine" }) {
  useEffect(() => { document.cookie = `espace=${espace}; path=/; samesite=lax; max-age=31536000`; }, [espace]);
  return null;
}
