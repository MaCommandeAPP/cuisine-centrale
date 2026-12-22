import { perimetreLivraisons } from "@/lib/contexte";
import { redirect } from "next/navigation";
import Link from "next/link";
import { exigerRole, peut } from "@/lib/auth";
import { db } from "@/lib/db";
import { preparerLivraisons } from "@/lib/livraisons";
import { aujourdhuiISO, versDate, versISO, ajouterJours, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

const LIBELLE = { PREVUE: "À démarrer", EN_COURS: "En cours", TERMINEE: "Terminée" };

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string; apercu?: string }> }) {
  const u = await exigerRole("CHAUFFEUR", "ADMIN", "CUISINE", "DIRECTEUR");
  if (u.role !== "CHAUFFEUR" && !peut(u, "livraisons")) redirect("/");
  const { date: q, apercu } = await searchParams;
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(q ?? "") ? q! : aujourdhuiISO();
  const date = versDate(dateISO);
  await preparerLivraisons(date);
  const chauffeur = u.role === "CHAUFFEUR" ? await db.chauffeur.findUnique({ where: { utilisateurId: u.id } }) : null;
  const jours = await db.tourneeJour.findMany({
    where: { date, arrets: { some: {} }, ...(u.role === "CHAUFFEUR" ? { chauffeurId: chauffeur?.id ?? -1 } : { tournee: (await perimetreLivraisons(u)).filtre }) },
    include: { tournee: true, vehicule: true, chauffeur: true, arrets: true },
    orderBy: { heureDepart: "asc" },
  });
  return (
    <>
      {apercu && u.role !== "CHAUFFEUR" && <div className="ch-message ok">Ce QR code est fait pour le téléphone du chauffeur. Vous restez connecté avec votre compte : voici l&apos;espace chauffeur tel qu&apos;il le verra.</div>}
      <p className="ch-surtitre">Bonjour {(chauffeur?.nom ?? u.nom).split(" ")[0]}</p>
      <h1 className="ch-titre">{formatDate(date)}</h1>
      <div className="ch-jours">
        <Link href={`/chauffeur?date=${versISO(ajouterJours(date, -1))}`}>← Veille</Link>
        {dateISO !== aujourdhuiISO() && <Link href="/chauffeur">Aujourd'hui</Link>}
        <Link href={`/chauffeur?date=${versISO(ajouterJours(date, 1))}`}>Lendemain →</Link>
      </div>
      {!jours.length && <div className="ch-carte ch-vide">Aucune tournée ne vous est affectée ce jour-là.</div>}
      {jours.map((j) => {
        const livres = j.arrets.filter((a) => a.livreLe).length;
        return (
          <Link key={j.id} href={`/chauffeur/${j.id}`} className="ch-carte ch-tournee" style={{ "--couleur": j.tournee.couleur } as React.CSSProperties}>
            <div className="ch-ligne"><strong>{j.tournee.nom}</strong><span className={`ch-statut s-${j.statut}`}>{LIBELLE[j.statut]}</span></div>
            <div className="ch-gros">Départ {j.heureDepart}</div>
            <div className="ch-muted">{j.arrets.length} arrêt(s) · {j.vehicule ? `${j.vehicule.nom} (${j.vehicule.immatriculation})` : "véhicule non affecté"}{u.role !== "CHAUFFEUR" && ` · ${j.chauffeur?.nom ?? "sans chauffeur"}`}</div>
            <div className="ch-barre"><span style={{ width: `${(livres / j.arrets.length) * 100}%` }} /></div>
            <div className="ch-muted">{livres} / {j.arrets.length} livré(s)</div>
          </Link>
        );
      })}
    </>
  );
}
