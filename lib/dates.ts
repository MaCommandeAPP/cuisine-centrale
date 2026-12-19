// Dates de service stockées en UTC à minuit ("YYYY-MM-DD"). Heures limites en heure de Paris.
export const FUSEAU = "Europe/Paris";

export function versDate(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}
export function versISO(d: Date): string {
  return d.toISOString().slice(0, 10);
}
export function ajouterJours(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86400000);
}
export function aujourdhuiISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU }).format(new Date());
}
// 1 = lundi ... 7 = dimanche
export function jourSemaine(d: Date): number {
  const j = d.getUTCDay();
  return j === 0 ? 7 : j;
}
export function lundiDe(d: Date): Date {
  return ajouterJours(d, 1 - jourSemaine(d));
}
export function formatDate(d: Date): string {
  const t = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d);
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// Même date, sans majuscule, pour l'insérer dans une phrase (« repas du mardi 22 décembre »)
export const dateDansPhrase = (d: Date) => { const t = formatDate(d); return t.charAt(0).toLowerCase() + t.slice(1); };
export function formatDateHeure(d: Date): string {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: FUSEAU }).format(d);
}

function decalageParisMinutes(instant: Date): number {
  const nom = new Intl.DateTimeFormat("en-US", { timeZone: FUSEAU, timeZoneName: "longOffset" })
    .formatToParts(instant).find((p) => p.type === "timeZoneName")?.value ?? "GMT+01:00";
  const m = nom.match(/GMT([+-])(\d{2}):(\d{2})/);
  if (!m) return 60;
  return (m[1] === "-" ? -1 : 1) * (parseInt(m[2]) * 60 + parseInt(m[3]));
}

// Heure limite de commande pour un service : J - joursAvance à heureLimite (heure de Paris)
export function heureLimiteCommande(dateService: Date, joursAvance: number, heureLimite: string): Date {
  const [h, mi] = heureLimite.split(":").map(Number);
  const jour = ajouterJours(dateService, -joursAvance);
  const naif = new Date(Date.UTC(jour.getUTCFullYear(), jour.getUTCMonth(), jour.getUTCDate(), h, mi));
  return new Date(naif.getTime() - decalageParisMinutes(naif) * 60000);
}
