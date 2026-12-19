"use server";
import { redirect } from "next/navigation";
import { exigerRole } from "./auth";
import { lancerMiseAJour } from "./mise-a-jour";

export async function demanderMiseAJour() {
  await exigerRole("ADMIN");
  const r = await lancerMiseAJour();
  redirect(`/admin/mise-a-jour?${r === "deja" ? "deja=1" : "lancee=1"}`);
}
