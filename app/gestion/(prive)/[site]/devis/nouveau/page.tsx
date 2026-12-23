import Link from "next/link";
import { exigerSiteGestion } from "@/lib/gestion";
import { ajouterJours, aujourdhuiISO, versDate, versISO } from "@/lib/dates";
import { CONDITIONS_DEVIS, VALIDITE_JOURS } from "@/lib/devis";
import { donneesFormDevis } from "@/lib/donnees-devis";
import FormDevis from "@/components/gestion/FormDevis";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ site: string }> }) {
  const { site } = await exigerSiteGestion(Number((await params).site) || 0, "devis");
  const date = aujourdhuiISO(), b = `/gestion/${site.id}/devis`;
  return (
    <>
      <p><Link href={b}>← Devis</Link></p>
      <h2>Nouveau devis</h2>
      <p className="sous">Le numéro est attribué à l&apos;enregistrement. Le devis reste un brouillon modifiable tant que vous ne l&apos;avez pas marqué envoyé.</p>
      <FormDevis siteId={site.id} retour={b} lignes={[]} {...await donneesFormDevis(site)}
        entete={{ etablissementId: "", clientNom: "", clientContact: "", clientAdresse: "", clientSiret: "", clientTva: "", objet: "", periode: "", date, validite: versISO(ajouterJours(versDate(date), VALIDITE_JOURS)), remise: "", acompte: "", conditions: CONDITIONS_DEVIS }} />
    </>
  );
}
