// Catalogue de véhicules frigorifiques courants. Dimensions intérieures INDICATIVES d'une caisse frigorifique
// (isolation déduite des dimensions du fourgon tôlé) : à ajuster selon le carrossier et la carte grise.
export type Energie = "GAZOLE" | "ESSENCE" | "GNV" | "ELECTRIQUE";
export const ENERGIES: { v: Energie; libelle: string }[] = [
  { v: "GAZOLE", libelle: "Gazole" }, { v: "ESSENCE", libelle: "Essence" }, { v: "GNV", libelle: "GNV (gaz)" }, { v: "ELECTRIQUE", libelle: "Électrique" },
];
export const libelleEnergie = (e: string) => ENERGIES.find((x) => x.v === e)?.libelle ?? e;
export type ModeleVehicule = { cle: string; marque: string; modele: string; configuration: string; type: "Frigorifique" | "Isotherme"; L: number; l: number; H: number; charge: number; energie?: Energie };

export const MODELES_VEHICULES: ModeleVehicule[] = [
  { cle: "kangoo", marque: "Renault", modele: "Kangoo Van frigorifique", configuration: "L1", type: "Frigorifique", L: 1.58, l: 1.06, H: 1.1, charge: 450 },
  { cle: "trafic-l2h1", marque: "Renault", modele: "Trafic frigorifique", configuration: "L2H1", type: "Frigorifique", L: 2.76, l: 1.48, H: 1.22, charge: 750 },
  { cle: "master-l2h2", marque: "Renault", modele: "Master frigorifique", configuration: "L2H2", type: "Frigorifique", L: 2.9, l: 1.58, H: 1.7, charge: 950 },
  { cle: "master-l3h2", marque: "Renault", modele: "Master frigorifique", configuration: "L3H2", type: "Frigorifique", L: 3.55, l: 1.58, H: 1.7, charge: 900 },
  { cle: "ducato-l2h2", marque: "Fiat / Peugeot / Citroën", modele: "Ducato / Boxer / Jumper frigorifique", configuration: "L2H2", type: "Frigorifique", L: 2.95, l: 1.68, H: 1.73, charge: 950 },
  { cle: "ducato-l3h2", marque: "Fiat / Peugeot / Citroën", modele: "Ducato / Boxer / Jumper frigorifique", configuration: "L3H2", type: "Frigorifique", L: 3.53, l: 1.68, H: 1.73, charge: 900 },
  { cle: "ducato-l4h2", marque: "Fiat / Peugeot / Citroën", modele: "Ducato / Boxer / Jumper frigorifique", configuration: "L4H2", type: "Frigorifique", L: 3.9, l: 1.68, H: 1.73, charge: 850 },
  { cle: "transit-l3h2", marque: "Ford", modele: "Transit frigorifique", configuration: "L3H2", type: "Frigorifique", L: 3.31, l: 1.6, H: 1.7, charge: 900 },
  { cle: "sprinter-l2h2", marque: "Mercedes-Benz", modele: "Sprinter frigorifique", configuration: "L2H2", type: "Frigorifique", L: 3.1, l: 1.6, H: 1.65, charge: 900 },
  { cle: "sprinter-l3h2", marque: "Mercedes-Benz", modele: "Sprinter frigorifique", configuration: "L3H2", type: "Frigorifique", L: 4.12, l: 1.6, H: 1.65, charge: 800 },
  { cle: "crafter-l3h2", marque: "Volkswagen", modele: "Crafter frigorifique", configuration: "L3H2", type: "Frigorifique", L: 3.27, l: 1.65, H: 1.68, charge: 900 },
  { cle: "daily-12", marque: "Iveco", modele: "Daily 35S frigorifique", configuration: "12 m³ (L3H2)", type: "Frigorifique", L: 3.36, l: 1.62, H: 1.72, charge: 900 },
  { cle: "daily-16", marque: "Iveco", modele: "Daily 35S frigorifique", configuration: "16 m³ (L4H2)", type: "Frigorifique", L: 4.5, l: 1.62, H: 1.72, charge: 800 },
  // Électriques : mêmes caisses que les versions thermiques ; l'autonomie réelle (froid, charge, hiver) est à saisir
  { cle: "kangoo-etech", marque: "Renault", modele: "Kangoo E-Tech frigorifique", configuration: "L1", type: "Frigorifique", L: 1.58, l: 1.06, H: 1.1, charge: 400, energie: "ELECTRIQUE" },
  { cle: "master-etech-l3h2", marque: "Renault", modele: "Master E-Tech frigorifique", configuration: "L3H2", type: "Frigorifique", L: 3.55, l: 1.58, H: 1.7, charge: 750, energie: "ELECTRIQUE" },
  { cle: "etransit-l3h2", marque: "Ford", modele: "E-Transit frigorifique", configuration: "L3H2", type: "Frigorifique", L: 3.31, l: 1.6, H: 1.7, charge: 700, energie: "ELECTRIQUE" },
  { cle: "edaily-12", marque: "Iveco", modele: "eDaily frigorifique", configuration: "12 m³ (L3H2)", type: "Frigorifique", L: 3.36, l: 1.62, H: 1.72, charge: 700, energie: "ELECTRIQUE" },
  { cle: "porteur-20", marque: "Iveco", modele: "Daily 70C caisse frigorifique (7,2 t)", configuration: "Caisse 20 m³", type: "Frigorifique", L: 4.8, l: 2.2, H: 2.0, charge: 2500 },
];

// Conteneur isotherme de référence pour bacs gastronormes GN 1/1 (dimensions extérieures)
export const CONTENEUR = { L: 0.64, l: 0.44, H: 0.34 };

export const volumeUtile = (L: number, l: number, H: number) => Math.round(L * l * H * 10) / 10;

// Nombre de conteneurs isothermes qui tiennent dans la caisse, posés à plat et gerbés, meilleure orientation
export function capaciteConteneurs(L: number, l: number, H: number) {
  if (!(L > 0 && l > 0 && H > 0)) return null;
  const sol = Math.max(Math.floor(L / CONTENEUR.L) * Math.floor(l / CONTENEUR.l), Math.floor(L / CONTENEUR.l) * Math.floor(l / CONTENEUR.L));
  return sol * Math.floor(H / CONTENEUR.H);
}
