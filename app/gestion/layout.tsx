export const dynamic = "force-dynamic";

// Espace gestion des sites en autogestion
export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="gs">{children}</div>;
}
