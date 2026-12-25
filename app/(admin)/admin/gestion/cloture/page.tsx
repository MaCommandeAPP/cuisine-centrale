import { exigerSiege } from "@/lib/auth";
import EtapesMois from "@/components/siege/EtapesMois";
import ListeClotures from "@/components/gestion/ListeClotures";
import { moisCourant, moisSuivant, moisValide } from "@/lib/gestion";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string; erreur?: string }> }) {
  const { u, sites } = await exigerSiege("siege_cloture");
  const sp = await searchParams;
  return <><EtapesMois u={u} ici="cloture" mois={sp.mois ? moisValide(sp.mois) : moisSuivant(moisCourant(), -1)} /><ListeClotures u={u} permis={sites} base="/admin/gestion/cloture" sp={sp} /></>;
}
