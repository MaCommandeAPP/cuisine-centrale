import { exigerSiege } from "@/lib/auth";
import EtapesMois from "@/components/siege/EtapesMois";
import ListeEnvois from "@/components/gestion/ListeEnvois";
import { moisValide } from "@/lib/gestion";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; ok?: string }> }) {
  const { u, sites } = await exigerSiege("siege_factures");
  const sp = await searchParams;
  return <><EtapesMois u={u} ici="envois" mois={moisValide(sp.mois)} /><ListeEnvois u={u} permis={sites} base="/admin/gestion/envois" sp={sp} /></>;
}
