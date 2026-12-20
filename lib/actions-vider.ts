"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "./db";
import { exigerRole } from "./auth";
import { viderBase } from "@/prisma/vider";

// Remise à zéro avant la mise en service : tout est supprimé sauf les comptes administrateur
export async function viderLaBase(f: FormData) {
  await exigerRole("ADMIN");
  if (String(f.get("confirmation") ?? "").trim() !== "VIDER") redirect("/admin/vider?erreur=1");
  const r = await viderBase(db);
  revalidatePath("/", "layout");
  redirect(`/admin/vider?fait=${r.tables}`);
}
