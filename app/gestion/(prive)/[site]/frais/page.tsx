import { redirect } from "next/navigation";
import { moisValide } from "@/lib/gestion";

// Les frais généraux se saisissent maintenant dans le compte du mois (anciens liens et favoris)
export default async function Page({ params, searchParams }: { params: Promise<{ site: string }>; searchParams: Promise<{ mois?: string }> }) {
  redirect(`/gestion/${Number((await params).site) || 0}/compte?mois=${moisValide((await searchParams).mois)}&poste=GENERAUX`);
}
