"use client";

import { useEffect } from "react";

// Retour au profil principal : la gestion ouverte est refermée (le menu redevient celui du profil)
export default function OublierGestion() {
  useEffect(() => { document.cookie = "gestion=; path=/; max-age=0; samesite=lax"; }, []);
  return null;
}
