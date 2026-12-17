// Icônes simples (traits), sans dépendance externe
const chemins: Record<string, string> = {
  accueil: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  commandes: "M9 5h10M9 12h10M9 19h10M4 5h.01M4 12h.01M4 19h.01",
  production: "M4 20h16M6 20V10l4 3V10l4 3V6l4 3v11",
  menus: "M4 5h16v15H4zM4 9h16M9 5V3M15 5V3",
  recettes: "M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4",
  produits: "M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10",
  fournisseurs: "M3 17V7h11v10M14 10h4l3 3v4h-7M7 20a2 2 0 100-4 2 2 0 000 4zM17 20a2 2 0 100-4 2 2 0 000 4z",
  convives: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M22 21v-1a5 5 0 00-4-4.9",
  etablissements: "M3 21h18M5 21V7l7-4 7 4v14M9 21v-5h6v5M9 10h.01M15 10h.01",
  utilisateurs: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21v-1a7 7 0 0114 0v1M19 8v6M22 11h-6",
  client: "M14 3h7v7M10 14L21 3M21 14v7H3V3h7",
  repas: "M4 13h16a8 8 0 01-16 0zM12 5v3M8 6l1 2M16 6l-1 2",
  alerte: "M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
};

export default function Icone({ nom }: { nom: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={chemins[nom] ?? ""} />
    </svg>
  );
}
