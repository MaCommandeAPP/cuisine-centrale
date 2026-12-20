import "./globals.css";
import Ergonomie from "@/components/Ergonomie";

export const metadata = { title: "Restauration collective" };
export const viewport = { width: "device-width", initialScale: 1 };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}<Ergonomie /></body>
    </html>
  );
}
