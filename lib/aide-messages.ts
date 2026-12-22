// Partagé entre le tchat d'aide (navigateur) et le serveur, sans embarquer les fiches dans la page.
export type MessageAide = { role: "user" | "assistant"; content: string };
export const LONGUEUR_QUESTION = 600;
