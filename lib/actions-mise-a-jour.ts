"use server";
import { redirect } from "next/navigation";
import { exigerRole } from "./auth";
import { lancerMiseAJour } from "./mise-a-jour";
import { multiSocietes } from "./hote";

export async function demanderMiseAJour() {
  await exigerRole("ADMIN");
  if (multiSocietes()) redirect("/admin"); // réservé à l'éditeur (Espace éditeur › Mise à jour)
  const r = await lancerMiseAJour();
  redirect(`/admin/mise-a-jour?${r === "deja" ? "deja=1" : "lancee=1"}`);
}
