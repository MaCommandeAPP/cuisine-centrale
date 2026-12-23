import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { exigerSiteGestion } from "@/lib/gestion";
import { versISO } from "@/lib/dates";
import { donneesFormDevis } from "@/lib/donnees-devis";
import FormDevis from "@/components/gestion/FormDevis";

export const dynamic = "force-dynamic";
const pourcent = (n: number) => (n ? String(n).replace(".", ",") : "");

export default async function Page({ params }: { params: Promise<{ site: string; id: string }> }) {
  const { site: sid, id } = await params;
  const { site } = await exigerSiteGestion(Number(sid) || 0, "devis");
  const d = await db.devis.findFirst({ where: { id: Number(id) || 0, siteId: site.id }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  if (!d) notFound();
  const fiche = `/gestion/${site.id}/devis/${d.id}`;
  if (d.statut !== "BROUILLON") redirect(fiche);
  return (
    <>
      <p><Link href={fiche}>← Devis {d.numero}</Link></p>
      <h2>Modifier le devis {d.numero}</h2>
      {d.envoyeLe && <div className="alerte">Ce devis a déjà été envoyé au client. Après vos changements, renvoyez-lui la nouvelle version et marquez-le de nouveau envoyé.</div>}
      <FormDevis siteId={site.id} devisId={d.id} retour={fiche} {...await donneesFormDevis(site, d.etablissementId)}
        lignes={d.lignes.map(({ designation, quantite, unite, prixHT, tauxTva }) => ({ designation, quantite, unite, prixHT, tauxTva }))}
        entete={{
          etablissementId: d.etablissementId ? String(d.etablissementId) : "", clientNom: d.clientNom, clientContact: d.clientContact ?? "", clientAdresse: d.clientAdresse ?? "", clientSiret: d.clientSiret ?? "", clientTva: d.clientTva ?? "",
          objet: d.objet ?? "", periode: d.periode ?? "", date: versISO(d.date), validite: versISO(d.validite), remise: pourcent(d.remise), acompte: pourcent(d.acompte), conditions: d.conditions ?? "",
        }} />
    </>
  );
}
