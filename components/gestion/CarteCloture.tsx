import Link from "next/link";
import type { SiteGestion } from "@prisma/client";
import { db } from "@/lib/db";
import { libelleMois, moisCourant } from "@/lib/gestion";
import { etatDuMois } from "@/lib/cloture";
import { aujourdhuiISO, versISO } from "@/lib/dates";
import { reprendreMois, terminerMois } from "@/lib/actions-cloture";

const quand = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "Europe/Paris" });

/** Où en est la clôture du mois, et ce que le site doit encore faire. */
export default async function CarteCloture({ site, mois, achats, aFacturer }: { site: SiteGestion; mois: string; achats: boolean; aFacturer: boolean }) {
  const [c, limite, etat] = await Promise.all([
    db.clotureMois.findUnique({ where: { siteId_mois: { siteId: site.id, mois } } }), db.dateCloture.findUnique({ where: { mois } }), etatDuMois(site, mois, achats),
  ]);
  const nom = libelleMois(mois).toLowerCase(), fini = mois < moisCourant(), saisie = !c || c.statut === "A_CORRIGER";
  const caches = <><input type="hidden" name="siteId" value={site.id} /><input type="hidden" name="mois" value={mois} /></>;
  const etapes = [
    { titre: "Site", fait: !saisie, detail: !saisie ? `terminé le ${quand.format(c.soumisLe)}` : limite ? `avant le ${versISO(limite.date).split("-").reverse().join("/")}` : "saisies en cours" },
    ...(site.directeurId || c?.valideLe ? [{ titre: "Directeur", fait: !!c?.valideLe, detail: c?.valideLe ? `validé le ${quand.format(c.valideLe)}` : c?.statut === "CLOTURE" ? "sans validation" : "à valider" }] : []),
    { titre: "Siège", fait: c?.statut === "CLOTURE", detail: c?.clotureLe ? `clôturé le ${quand.format(c.clotureLe)}` : limite?.compte ? `avant le ${versISO(limite.compte).split("-").reverse().join("/")}` : "à clôturer" },
  ];
  return (
    <div className="carte">
      <h3>Clôture du mois</h3>
      <ol className="cm-etapes">{etapes.map((e) => <li key={e.titre} className={e.fait ? "fait" : undefined}><strong>{e.titre}</strong><small>{e.detail}</small></li>)}</ol>
      {saisie && c?.commentaire && <div className="alerte">{c.commentaire}</div>}
      {saisie && fini && limite && versISO(limite.date) < aujourdhuiISO() && <p className="depasse">La date limite est passée.</p>}
      {saisie && fini && etat.site.length > 0 && <><p>Avant de terminer :</p><ul className="cm-liste">{etat.site.map((x) => <li key={x.texte}><Link href={`/gestion/${site.id}/${x.page}?mois=${mois}`}>{x.texte}</Link></li>)}</ul></>}
      {saisie && fini && !etat.site.length && (
        <form action={terminerMois}>{caches}
          {aFacturer && <p className="muted">Des repas de {nom} ne sont pas facturés. Émettez d&apos;abord la facture : après, elle compterait aussi dans le mois où vous l&apos;émettez.</p>}
          <p className="muted">Vos saisies de {nom} seront bloquées pendant le contrôle.</p><button>J&apos;ai terminé {nom}</button></form>
      )}
      {!fini && <p className="muted" style={{ marginBottom: 0 }}>Vous pourrez terminer {nom} une fois le mois fini.</p>}
      {c?.statut === "SOUMIS" && <form action={reprendreMois}>{caches}<button className="second">Reprendre mes saisies</button></form>}
      {c?.statut === "CLOTURE" && <p className="muted" style={{ marginBottom: 0 }}>Les chiffres sont figés et serviront de N-1 l&apos;an prochain. Seul l&apos;administrateur peut rouvrir le mois.</p>}
    </div>
  );
}
