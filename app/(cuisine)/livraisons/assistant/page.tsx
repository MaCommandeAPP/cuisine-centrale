import Link from "next/link";
import { exigerDroit } from "@/lib/auth";
import { perimetreLivraisons } from "@/lib/contexte";
import { db } from "@/lib/db";
import { proposerTournees } from "@/lib/assistant-tournees";
import { dureeLisible, joursConsommes } from "@/lib/livraisons";
import { appliquerProposition, geolocaliserAdresses } from "@/lib/actions-livraisons";
import { aujourdhuiISO, versDate, formatDate, dateDansPhrase } from "@/lib/dates";
import CarteRoutiere from "@/components/CarteRoutiere";
import BlocSolutions from "@/components/BlocSolutions";
import { planLivraisons } from "@/lib/livraisons";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string; date?: string; depart?: string; peage?: string; tournee?: string; solution?: string; geo?: string; echecs?: string; erreur?: string }> }) {
  const u = await exigerDroit("livraisons");
  const sp = await searchParams;
  const mode = sp.mode === "types" && u.role === "ADMIN" ? "types" : "jour";
  const dateISO = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const date = versDate(dateISO);
  const choisie = Number(sp.tournee) || null;
  // Tournées, véhicules et clients de la cuisine centrale de travail
  const per = await perimetreLivraisons(u);
  const fT = per.filtre;
  const premiere = choisie
    ? (await db.tourneeJour.findFirst({ where: { date, tourneeId: choisie, tournee: fT } })) ?? (await db.tournee.findFirst({ where: { id: choisie, ...fT } }))
    : await db.tournee.findFirst({ where: { actif: true, ...fT }, orderBy: { heureDepart: "asc" } });
  const depart = /^\d{2}:\d{2}$/.test(sp.depart ?? "") ? sp.depart! : premiere?.heureDepart ?? "14:00";
  const prm = await db.parametres.findUnique({ where: { id: 1 } });
  const sansPeage = sp.peage ? sp.peage === "sans" : !!prm?.eviterPeages;
  const listeTournees = await db.tournee.findMany({ where: { actif: true, ...fT }, orderBy: { nom: "asc" }, select: { id: true, nom: true } });
  const tourneeId = listeTournees.find((t) => t.id === Number(sp.tournee))?.id ?? null;
  const visibles = per.visibles;
  const p = await proposerTournees(mode, date, depart, sansPeage, tourneeId, visibles, per.cuisine);
  const autre = await proposerTournees(mode, date, depart, !sansPeage, tourneeId, visibles, per.cuisine); // comparaison avec / sans péage
  const [conso, flotte] = await Promise.all([joursConsommes(date), db.vehicule.findMany({ where: { actif: true, ...fT }, select: { energie: true } })]);
  const vehicules = flotte.length;
  // Raisons pour lesquelles une proposition sort des limites
  const capa = "capacitePortions" in p ? p.capacitePortions : null;
  const raisons = (t: (typeof p.propositions)[number]) => [
    t.duree > p.dureeMax && `plus de ${dureeLisible(p.dureeMax)}`,
    t.etapes.some((e) => e.limite && e.arrivee > e.limite) && "heure limite dépassée",
    capa && t.portions !== null && t.portions > capa && `trop chargée (${Math.round((t.portions / capa) * 100)} % du plus grand camion)`,
  ].filter(Boolean) as string[];
  const horsLimites = p.propositions.filter((t) => !t.faisable);
  const planJour = mode === "jour" && horsLimites.length && !visibles ? await planLivraisons(date, null, fT) : null;
  const tjChoisie = planJour && tourneeId ? planJour.tournees.find((t) => t.tourneeId === tourneeId)?.id ?? null : null;
  const totalAutre = autre.propositions.reduce((s, t) => ({ duree: s.duree + t.duree, km: s.km + t.km }), { duree: 0, km: 0 });
  const total = p.propositions.reduce((s, t) => ({ duree: s.duree + t.duree, km: s.km + t.km }), { duree: 0, km: 0 });
  const b = "/livraisons/assistant";
  const q = (m: string) => `${b}?mode=${m}&date=${dateISO}&depart=${depart}&peage=${sansPeage ? "sans" : "avec"}${tourneeId ? `&tournee=${tourneeId}` : ""}`;
  const nbArrets = p.propositions.reduce((s, t) => s + t.etapes.length, 0);
  return (
    <>
      <div className="entete-page">
        <div>
          <h2>Assistant de tournées</h2>
          <p className="sous">Optimisez toutes les tournées d&apos;un coup, ou une seule tournée pour revoir son ordre de passage. L&apos;assistant calcule les meilleures tournées à partir des adresses : le moins de temps de route possible, {dureeLisible(p.dureeMax)} maximum du départ de la cuisine au retour, horaires de réception de chaque client respectés et, pour un jour donné, capacité des camions. Vous vérifiez, vous appliquez, puis vous ajustez si besoin dans le plan de livraison.</p>
        </div>
        <Link className="bouton second" href={`/livraisons?date=${dateISO}`}>Plan de livraison</Link>
      </div>
      <div className="onglets">
        <Link href={q("jour")} className={mode === "jour" ? "actif" : ""}>Livraisons d&apos;un jour</Link>
        {u.role === "ADMIN" && <Link href={q("types")} className={mode === "types" ? "actif" : ""}>Tournées types (tous les clients)</Link>}
      </div>
      <form className="ligne carte">
        <input type="hidden" name="mode" value={mode} />
        {mode === "jour" && <label className="champ">Jour de livraison<input type="date" name="date" defaultValue={dateISO} /></label>}
        <label className="champ">Tournées à optimiser<select name="tournee" defaultValue={tourneeId ?? ""}>
          <option value="">Toutes les tournées (répartition des arrêts)</option>
          {listeTournees.map((t) => <option key={t.id} value={t.id}>{t.nom} seule (ordre de passage)</option>)}
        </select></label>
        <label className="champ">Départ de la cuisine<input type="time" name="depart" defaultValue={depart} /></label>
        <label className="champ">Péages<select name="peage" defaultValue={sansPeage ? "sans" : "avec"}><option value="avec">Autoroutes à péage autorisées</option><option value="sans">Éviter les péages</option></select></label>
        <button className="second">Recalculer</button>
        {mode === "jour" && <span className="muted">{conso.length ? `Livraison du ${dateDansPhrase(date)} : repas du ${conso.map((d) => dateDansPhrase(d)).join(", du ")}.` : "Pas de livraison ce jour-là (voir les jours de livraison dans Paramètres)."}</span>}
      </form>
      {sp.erreur && <div className="erreur">{sp.erreur}</div>}
      {sp.geo && <div className="ok">{sp.geo} adresse(s) géolocalisée(s).{sp.echecs && ` Introuvables : ${sp.echecs} (vérifiez l'adresse ou saisissez la position GPS sur la fiche).`}</div>}
      {!p.cuisine && <div className="alerte">La position de la cuisine est inconnue. Renseignez son adresse dans <Link href="/admin/parametres">Paramètres</Link>{u.role === "ADMIN" && " ou lancez la géolocalisation ci-dessous"}.</div>}
      {p.sansPosition.length > 0 && (
        <div className="alerte">
          <strong>{p.sansPosition.length} établissement(s) sans position GPS</strong> (non pris en compte) : {p.sansPosition.slice(0, 12).map((e, i) => <span key={e.id}>{i ? ", " : ""}<Link href={`/admin/etablissements/${e.id}`}>{e.nom}</Link>{!e.adresse && " (sans adresse)"}</span>)}{p.sansPosition.length > 12 && "…"}
          {u.role === "ADMIN" && <form action={geolocaliserAdresses} style={{ marginTop: 8 }}><input type="hidden" name="retour" value={q(mode)} /><button className="second">Géolocaliser les adresses</button></form>}
        </div>
      )}
      {p.bloques.length > 0 && <div className="alerte">Tournées déjà parties, laissées telles quelles : {p.bloques.join(", ")}.</div>}
      {!p.cuisine && u.role === "ADMIN" && !p.sansPosition.length && <form action={geolocaliserAdresses}><input type="hidden" name="retour" value={q(mode)} /><button className="second">Géolocaliser les adresses</button></form>}

      {p.propositions.length > 0 && p.cuisine ? (
        <>
          <div className="kpis">
            <div><strong>{p.propositions.length}</strong><span>tournée(s) pour {nbArrets} arrêt(s)</span></div>
            <div><strong>{dureeLisible(total.duree)}</strong><span>de route et de livraison au total</span></div>
            <div><strong>{Math.round(total.km)} km</strong><span>{p.source === "OSRM" ? "itinéraires routiers" : "estimation (vol d'oiseau × 1,3)"}</span></div>
            {autre.propositions.length > 0 && <div><strong>{(() => { const d = sansPeage ? total.duree - totalAutre.duree : totalAutre.duree - total.duree; return d > 0 ? `+ ${dureeLisible(d)}` : d < 0 ? `− ${dureeLisible(-d)}` : "="; })()}</strong><span>de trajet sans péage par rapport à l&apos;autoroute ({sansPeage ? `${Math.round(total.km)} km contre ${Math.round(totalAutre.km)} km` : `${Math.round(totalAutre.km)} km contre ${Math.round(total.km)} km`}{p.source === "OSRM" ? "" : ", estimation"})</span></div>}
            {p.avant && <div className={p.avant.duree > total.duree ? "kpi-bon" : ""}><strong>{p.avant.duree > total.duree ? `− ${dureeLisible(p.avant.duree - total.duree)}` : "="}</strong><span>par rapport à l&apos;organisation actuelle ({p.avant.nb} tournée(s), {dureeLisible(p.avant.duree)}, {Math.round(p.avant.km)} km)</span></div>}
          </div>
          {p.propositions.length > vehicules && <div className="alerte">Il faut {p.propositions.length} tournées dans la limite de {dureeLisible(p.dureeMax)}, mais vous n&apos;avez que {vehicules} véhicule(s) actif(s) : une tournée pourra repartir après son retour, ou ajoutez un véhicule.</div>}
          {sp.solution && <div className="ok">Solution appliquée au plan de livraison. Recalculez si besoin.</div>}
          {horsLimites.length > 0 && <div className="alerte"><strong>Hors limites :</strong> {horsLimites.map((t) => `« ${t.nom} » : ${raisons(t).join(", ") || "à vérifier"}`).join(" ; ")}.{planJour && <> <a href="#solutions" className="lien-solutions">Voir les solutions proposées ↓</a></>}{mode === "types" && " Réduisez la durée maximale, ajoutez un véhicule ou déplacez ces établissements à la main."}</div>}
          <CarteRoutiere cuisine={p.cuisine} stationsParDefaut bornesParDefaut={flotte.some((v) => v.energie === "ELECTRIQUE")}
            tournees={p.propositions.map((t) => ({ nom: t.nom, couleur: t.couleur, sansPeage, etapes: t.etapes.map((e) => ({ lat: e.lat, lon: e.lon, nom: e.nom, info: `Arrivée prévue ${e.arrivee}` })) }))} />
          <div className="propositions">
            {p.propositions.map((t) => (
              <section key={t.nom} className="carte proposition" style={{ "--couleur": t.couleur } as React.CSSProperties}>
                <div className="proposition-tete">
                  <strong>{t.nom}</strong>
                  {!t.tourneeId && <span className="badge bleu">nouvelle</span>}
                  {!t.faisable && <span className="badge rouge">{raisons(t)[0] ?? "hors limites"}</span>}
                </div>
                <div className="duree-barre" title={`${dureeLisible(t.duree)} sur ${dureeLisible(p.dureeMax)}`}><span style={{ width: `${Math.min(100, (t.duree / p.dureeMax) * 100)}%` }} className={t.duree > p.dureeMax ? "depasse" : ""} /></div>
                <div className="muted resume">{depart} → retour {t.retour} · {dureeLisible(t.duree)} · {Math.round(t.km)} km · {t.etapes.length} arrêt(s){t.portions !== null && <> · {t.portions.toLocaleString("fr-FR")} portions{"capacitePortions" in p && p.capacitePortions ? ` (${Math.round((t.portions / p.capacitePortions) * 100)} % du plus grand camion)` : ""}</>}</div>
                <ol className="etapes">
                  {t.etapes.map((e) => (
                    <li key={e.etablissementId}><span className="heure">{e.arrivee}</span> {e.nom}{e.fenetre && <span className={`muted${e.limite && e.arrivee > e.limite ? " texte-alerte" : ""}`}> ({e.fenetre})</span>}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          {planJour && <BlocSolutions date={date} dateISO={dateISO} plan={planJour} tourneeJourId={tjChoisie} retour={q(mode)} intro={tourneeId ? "Changer l'ordre de passage ne suffit pas. À partir du plan actuel, l'assistant a testé les autres possibilités" : "À partir du plan actuel, l'assistant a testé les réorganisations possibles"} />}
          <form action={appliquerProposition} className="barre-actions">
            <input type="hidden" name="mode" value={mode} /><input type="hidden" name="date" value={dateISO} /><input type="hidden" name="heureDepart" value={depart} /><input type="hidden" name="peage" value={sansPeage ? "sans" : "avec"} /><input type="hidden" name="tournee" value={tourneeId ?? ""} />
            <span className="muted">{mode === "jour" ? `Remplace l'ordre et la répartition des arrêts non livrés de ce jour${sansPeage ? ", itinéraires sans péage" : ""}. Vous pourrez encore tout déplacer à la main.` : "Met à jour les tournées types (établissements et ordre de passage) et leur heure de départ. Les plans des jours déjà préparés ne changent pas."}</span>
            <button>{tourneeId ? `Appliquer ce nouvel ordre à ${listeTournees.find((t) => t.id === tourneeId)?.nom}` : mode === "jour" ? "Appliquer au plan de livraison" : "Appliquer aux tournées types"}</button>
          </form>
        </>
      ) : p.cuisine && <div className="carte">{mode === "jour" ? "Aucun établissement à livrer ce jour-là (ou tous sans position GPS)." : "Aucun établissement actif avec une position GPS."}</div>}
    </>
  );
}
