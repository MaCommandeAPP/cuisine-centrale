import { carteIdEtablissement } from "@/lib/menus";
import Link from "next/link";
import { db } from "@/lib/db";
import { contexteClient } from "@/lib/client";
import { aujourdhuiISO, versDate, versISO, ajouterJours, jourSemaine, heureLimiteCommande, formatDateHeure, lundiDe } from "@/lib/dates";
import { LIBELLE_STATUT } from "@/lib/constantes";
import EnteteClient from "@/components/EnteteClient";

export const dynamic = "force-dynamic";

const JOUR_COURT = ["lun.", "mar.", "mer.", "jeu.", "ven.", "sam.", "dim."];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function delai(ms: number) {
  const h = Math.floor(ms / 3600000);
  if (h < 1) return `dans ${Math.max(1, Math.round(ms / 60000))} min`;
  if (h < 48) return `dans ${h} h`;
  return `dans ${Math.floor(h / 24)} jours`;
}

export default async function Page({ params, searchParams }: { params: Promise<{ etab: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { etab: id } = await params;
  const { ok } = await searchParams;
  const { u, etab, sites, cuisine } = await contexteClient(Number(id));
  const debut = versDate(aujourdhuiISO());
  const NB = 21;
  const fin = ajouterJours(debut, NB);
  const [menus, commandes] = await Promise.all([
    db.menu.findMany({ where: { carteId: await carteIdEtablissement(etab), date: { gte: debut, lt: fin }, publie: true } }),
    db.commande.findMany({ where: { etablissementId: etab.id, date: { gte: debut, lt: fin } }, include: { lignes: true } }),
  ]);
  const maintenant = new Date();
  type Creneau = { d: Date; repas: "MIDI" | "SOIR"; limite: Date; ouverte: boolean; menu: boolean; c?: (typeof commandes)[number] };
  const creneaux: Creneau[] = [];
  for (let i = 0; i < NB; i++) {
    const d = ajouterJours(debut, i);
    for (const s of etab.services.filter((x) => x.jour === jourSemaine(d)).sort((a, b) => a.repas.localeCompare(b.repas))) {
      const limite = heureLimiteCommande(d, etab.joursAvance, etab.heureLimite);
      creneaux.push({
        d, repas: s.repas, limite, ouverte: maintenant < limite,
        menu: menus.some((m) => versISO(m.date) === versISO(d) && m.repas === s.repas),
        c: commandes.find((x) => versISO(x.date) === versISO(d) && x.repas === s.repas),
      });
    }
  }
  const aFaire = creneaux.filter((x) => x.ouverte && x.menu && (!x.c || x.c.statut === "BROUILLON"));
  const prochaine = aFaire.sort((a, b) => a.limite.getTime() - b.limite.getTime())[0];
  const envoyees = creneaux.filter((x) => x.c && x.c.statut !== "BROUILLON").length;
  const semaines = new Map<string, Creneau[]>();
  for (const x of creneaux) { const k = versISO(lundiDe(x.d)); semaines.set(k, [...(semaines.get(k) ?? []), x]); }
  const prenom = u.nom.includes("@") ? "" : ` ${u.nom.split(" ")[0]}`;

  return (
    <>
      <EnteteClient u={u} sites={sites} actif={etab} cuisine={cuisine} onglet="commandes" />
      <main className="ec-contenu">
        <section className="ec-hero">
          <div>
            <p className="ec-surtitre">Bonjour{prenom}</p>
            <h1>Vos commandes</h1>
            <p>Commandez jusqu'à {etab.joursAvance} jour(s) avant le service, {etab.heureLimite.replace(":", " h ")}. Au-delà, contactez la cuisine.</p>
          </div>
          <div className="ec-kpis">
            <div className={`ec-kpi${aFaire.length ? " accent" : ""}`}><strong>{aFaire.length}</strong><span>repas à commander</span></div>
            <div className="ec-kpi"><strong>{envoyees}</strong><span>commandes envoyées</span></div>
          </div>
        </section>
        {ok && <div className="ok">Commande enregistrée. Vous pouvez la modifier jusqu'à l'heure limite.</div>}
        {prochaine && (
          <Link href={`/client/${etab.id}/${versISO(prochaine.d)}/${prochaine.repas}`} className="ec-rappel">
            <span className="ec-rappel-icone">⏱</span>
            <span><strong>Prochaine commande à passer : {JOUR_COURT[jourSemaine(prochaine.d) - 1]} {prochaine.d.getUTCDate()} {MOIS[prochaine.d.getUTCMonth()]}, {prochaine.repas === "MIDI" ? "midi" : "soir"}</strong><br />
              Heure limite {formatDateHeure(prochaine.limite)} · {delai(prochaine.limite.getTime() - maintenant.getTime())}</span>
            <span className="ec-rappel-cta">Commander →</span>
          </Link>
        )}
        {[...semaines].map(([lundi, liste]) => {
          const jours = [...new Set(liste.map((x) => versISO(x.d)))];
          const l = versDate(lundi);
          return (
            <section key={lundi} className="ec-semaine">
              <h2>Semaine du {l.getUTCDate()} {MOIS[l.getUTCMonth()]}</h2>
              <div className="ec-jours">
                {jours.map((j) => {
                  const d = versDate(j);
                  const passe = liste.filter((x) => versISO(x.d) === j).every((x) => !x.ouverte);
                  return (
                    <div key={j} className={`ec-jour${passe ? " passe" : ""}`}>
                      <div className="ec-jour-tete"><span>{JOUR_COURT[jourSemaine(d) - 1]}</span><strong>{d.getUTCDate()}</strong></div>
                      {liste.filter((x) => versISO(x.d) === j).map((x) => {
                        const portions = x.c?.lignes.reduce((s, l2) => s + l2.quantite, 0) ?? 0;
                        const etat = x.c ? (x.c.statut === "BROUILLON" ? "brouillon" : "envoyee") : x.ouverte && x.menu ? "afaire" : "vide";
                        return (
                          <div key={x.repas} className={`ec-service ${etat}`}>
                            <div className="ec-service-ligne"><span className="ec-repas">{x.repas === "MIDI" ? "Midi" : "Soir"}</span>
                              <span className={`pastille ${etat}`}>{x.c ? LIBELLE_STATUT[x.c.statut] : x.ouverte ? (x.menu ? "À commander" : "Menu à venir") : "Clos"}</span></div>
                            {portions > 0 && <div className="ec-portions">{portions} portions</div>}
                            {x.menu && <Link className="ec-action" href={`/client/${etab.id}/${j}/${x.repas}`}>{x.ouverte ? (x.c ? "Modifier" : "Commander") : "Voir"}</Link>}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </main>
    </>
  );
}
