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
  personne: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  sortie: "M9 21H4V3h5M15 17l5-5-5-5M20 12H9",
  client: "M14 3h7v7M10 14L21 3M21 14v7H3V3h7",
  repas: "M4 13h16a8 8 0 01-16 0zM12 5v3M8 6l1 2M16 6l-1 2",
  historique: "M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 3",
  parametres: "M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z",
  livraison: "M1 6h13v10H1zM14 9h4l4 4v3h-8M5.5 19.5a2 2 0 100-4 2 2 0 000 4zM17.5 19.5a2 2 0 100-4 2 2 0 000 4z",
  tournees: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  chauffeurs: "M12 11a4 4 0 100-8 4 4 0 000 8zM5 21v-2a5 5 0 015-5h4a5 5 0 015 5v2M8 7h8",
  telephone: "M7 2h10a1 1 0 011 1v18a1 1 0 01-1 1H7a1 1 0 01-1-1V3a1 1 0 011-1zM11 18h2",
  analyse: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  cle: "M15 7a4 4 0 11-3.9 4.9L3 20v-3h3v-3h3l2.1-2.1A4 4 0 0115 7zM16 8h.01",
  pourcentage: "M19 5L5 19M6.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM17.5 20a2.5 2.5 0 100-5 2.5 2.5 0 000 5z",
  euro: "M17 6a7 7 0 100 12M4 10h9M4 14h9",
  panier: "M3 4h2l2.5 11h11L21 7H7M9 20a1 1 0 100-2 1 1 0 000 2zM18 20a1 1 0 100-2 1 1 0 000 2z",
  budget: "M3 6h18v12H3zM3 10h18M7 15h3",
  etageres: "M4 3v18M20 3v18M4 7h16M4 12h16M4 17h16",
  devis: "M14 3H6v18h12V7zM14 3v4h4M9 11h6M9 14h3M9 18c1-2 2-2 2.5 0s1.5 0 3.5-1",
  alerte: "M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 001.7 3h16.6a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z",
};

export default function Icone({ nom }: { nom: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={chemins[nom] ?? ""} />
    </svg>
  );
}
