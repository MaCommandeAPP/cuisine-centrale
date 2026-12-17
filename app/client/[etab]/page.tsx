import { exigerAccesEtablissement } from "@/lib/auth";
import Link from "next/link";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, versISO, ajouterJours, jourSemaine, formatDate, heureLimiteCommande, formatDateHeure } from "@/lib/dates";
import { LIBELLE_STATUT } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ etab: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { etab: id } = await params;
  const { ok } = await searchParams;
  await exigerAccesEtablissement(Number(id));
  const etab = await db.etablissement.findUniqueOrThrow({ where: { id: Number(id) }, include: { services: true } });
  const debut = versDate(aujourdhuiISO());
  const fin = ajouterJours(debut, 21);
  const [menus, commandes] = await Promise.all([
    db.menu.findMany({ where: { date: { gte: debut, lt: fin }, publie: true } }),
    db.commande.findMany({ where: { etablissementId: etab.id, date: { gte: debut, lt: fin } } }),
  ]);
  const creneaux = [];
  for (let i = 0; i < 21; i++) {
    const d = ajouterJours(debut, i);
    for (const s of etab.services.filter((x) => x.jour === jourSemaine(d)).sort((a, b) => a.repas.localeCompare(b.repas))) {
      creneaux.push({ d, repas: s.repas });
    }
  }
  return (
    <>
      <div className="bandeau-client">
        <div><h2>{etab.nom}</h2><p>Vos commandes des trois prochaines semaines. Heure limite : {etab.joursAvance} jour(s) avant, à {etab.heureLimite}.</p></div>
        <div className="chiffre-cle"><strong>{creneaux.filter(({ d, repas }) => !commandes.some((c) => versISO(c.date) === versISO(d) && c.repas === repas) && menus.some((m) => versISO(m.date) === versISO(d) && m.repas === repas) && new Date() < heureLimiteCommande(d, etab.joursAvance, etab.heureLimite)).length}</strong><span className="muted">repas à commander</span></div>
      </div>
      {ok && <div className="ok">Commande enregistrée.</div>}
      <div className="tableau"><table>
        <thead><tr><th>Date</th><th>Repas</th><th>Menu</th><th>Heure limite</th><th>Commande</th><th></th></tr></thead>
        <tbody>
          {creneaux.map(({ d, repas }) => {
            const menu = menus.find((m) => versISO(m.date) === versISO(d) && m.repas === repas);
            const c = commandes.find((x) => versISO(x.date) === versISO(d) && x.repas === repas);
            const limite = heureLimiteCommande(d, etab.joursAvance, etab.heureLimite);
            const ouverte = new Date() < limite;
            return (
              <tr key={`${versISO(d)}${repas}`}>
                <td>{formatDate(d)}</td>
                <td>{repas === "MIDI" ? "Midi" : "Soir"}</td>
                <td>{menu ? <span className="badge vert">publié</span> : <span className="badge">en préparation</span>}</td>
                <td>{formatDateHeure(limite)} {!ouverte && <span className="badge">dépassée</span>}</td>
                <td>{c ? <span className={`badge ${c.statut === "BROUILLON" ? "orange" : "bleu"}`}>{LIBELLE_STATUT[c.statut]}</span> : ouverte && menu ? <span className="badge rouge">à faire</span> : "—"}</td>
                <td>{menu && <Link href={`/client/${etab.id}/${versISO(d)}/${repas}`}>{ouverte ? (c ? "Modifier" : "Commander") : "Voir"}</Link>}</td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}
