import Link from "next/link";
import { exigerRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { moisValide } from "@/lib/gestion";
import VueConsolidee from "@/components/gestion/VueConsolidee";
import BadgesModules from "@/components/BadgesModules";
import Accueil from "@/components/Accueil";
import { espaceDirection } from "@/lib/espaces";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mois?: string; cumul?: string; code?: string }> }) {
  const u = await exigerRole("DIRECTEUR");
  const sp = await searchParams;
  const mois = moisValide(sp.mois);
  const [sites, aViser] = await Promise.all([
    db.siteGestion.findMany({ where: { directeurId: u.id, actif: true }, orderBy: { code: "asc" } }),
    db.envoiDecade.count({ where: { statut: "ENVOYE", site: { directeurId: u.id } } }),
  ]);
  return (
    <div className="gs">
      <h2>Bonjour {u.nom.split(" ")[0]}</h2>
      <p className="sous">Vos apps, l&apos;analyse consolidée de votre secteur et ses sites.</p>
      <Accueil espace={await espaceDirection(u)}>
      {aViser > 0 && <div className="alerte">{aViser} envoi(s) de factures à viser. <Link href="/direction/envois">Les contrôler</Link></div>}
      <VueConsolidee sites={sites} mois={mois} cumul={sp.cumul === "1"} base="/direction" lienCodes="/direction/codes" code={Number(sp.code) || undefined} />
      <h3>Mes sites</h3>
      <div className="grille cartes-sites">
        {sites.map((s) => (
          <div key={s.id} className="carte carte-site">
            <div><strong>{s.nom}</strong><div className="muted">{s.code} · {s.type}</div></div>
            <BadgesModules site={s} />
            <div className="ligne" style={{ margin: "8px 0 0" }}><Link className="bouton" href={`/gestion/${s.id}`}>Ouvrir la gestion</Link><Link className="bouton second" href={`/gestion/${s.id}/reglages`}>Modules</Link></div>
          </div>
        ))}
        <Link href="/direction/codes" className="carte carte-site carte-ajout"><strong>+ Nouveau code de gestion</strong><span className="muted">Ouvrir un nouveau site dans votre secteur</span></Link>
      </div>
      </Accueil>
    </div>
  );
}
