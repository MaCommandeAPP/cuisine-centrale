import { exigerAccesEtablissement } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ etab: string }> }) {
  await exigerAccesEtablissement(Number((await params).etab));
  return children;
}
