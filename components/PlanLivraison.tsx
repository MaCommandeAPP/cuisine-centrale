"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deplacerArret, affecterTourneeJour, reinitialiserTourneeJour } from "@/lib/actions-livraisons";

export type CarteArret = {
  etablissementId: number; nom: string; type: string; adresse: string | null;
  heurePrevue?: string; midi: number; soir: number; total: number;
  livreA?: string | null; arriveA?: string | null; temperature?: number | null; alerte?: boolean; reserves?: string | null;
  fenetre?: string | null; attente?: number; enRetard?: boolean;
};
export type ColonneTournee = {
  id: number; nom: string; couleur: string; statut: "PREVUE" | "EN_COURS" | "TERMINEE";
  heureDepart: string; retourPrevu: string; duree?: string; depasse?: boolean; chargement?: number | null; km?: number | null; chauffeurId: number | null; vehiculeId: number | null;
  livres: number; portions: number; arrets: CarteArret[];
};

const LIBELLE = { PREVUE: "Prévue", EN_COURS: "En cours", TERMINEE: "Terminée" };
const CLASSE = { PREVUE: "gris", EN_COURS: "bleu", TERMINEE: "vert" };

// Plan de livraison du jour : colonnes par tournée, cartes déplaçables entre tournées et dans l'ordre de passage
export default function PlanLivraison({ dateISO, tournees, aAffecter, chauffeurs, vehicules }: {
  dateISO: string; tournees: ColonneTournee[]; aAffecter: CarteArret[];
  chauffeurs: { id: number; nom: string }[]; vehicules: { id: number; nom: string; immatriculation: string }[];
}) {
  const router = useRouter();
  const [cols, setCols] = useState(tournees);
  const [libres, setLibres] = useState(aAffecter);
  const [glisse, setGlisse] = useState<{ etab: number; depuis: number | null } | null>(null);
  const [cible, setCible] = useState<{ col: number | null; pos: number } | null>(null);
  const [erreur, setErreur] = useState("");
  const [enCours, demarrer] = useTransition();

  useEffect(() => { setCols(tournees); setLibres(aAffecter); }, [tournees, aAffecter]);

  const deposer = (col: number | null, pos: number) => {
    if (!glisse) return;
    const { etab, depuis } = glisse;
    setGlisse(null); setCible(null);
    const carte = depuis === null ? libres.find((c) => c.etablissementId === etab) : cols.find((c) => c.id === depuis)?.arrets.find((a) => a.etablissementId === etab);
    if (!carte) return;
    // Position corrigée si la carte remonte ou descend dans sa propre colonne
    const indexActuel = depuis !== null && depuis === col ? cols.find((c) => c.id === col)!.arrets.findIndex((a) => a.etablissementId === etab) : -1;
    const position = indexActuel >= 0 && indexActuel < pos ? pos - 1 : pos;
    if (depuis === col && indexActuel === position) return;
    // Mise à jour immédiate de l'écran, puis enregistrement
    const sans = cols.map((c) => ({ ...c, arrets: c.arrets.filter((a) => a.etablissementId !== etab) }));
    if (col === null) { setCols(sans); setLibres([...libres.filter((x) => x.etablissementId !== etab), carte]); }
    else {
      setCols(sans.map((c) => c.id === col ? { ...c, arrets: [...c.arrets.slice(0, position), carte, ...c.arrets.slice(position)] } : c));
      setLibres(libres.filter((x) => x.etablissementId !== etab));
    }
    demarrer(async () => {
      const r = await deplacerArret(dateISO, etab, col, position);
      if (r && "erreur" in r && r.erreur) { setErreur(r.erreur); setTimeout(() => setErreur(""), 4000); }
      router.refresh();
    });
  };

  const zone = (col: number | null, pos: number) => ({
    onDragOver: (ev: React.DragEvent) => { ev.preventDefault(); ev.stopPropagation(); if (cible?.col !== col || cible?.pos !== pos) setCible({ col, pos }); },
    onDrop: (ev: React.DragEvent) => { ev.preventDefault(); ev.stopPropagation(); deposer(col, pos); },
  });

  const carteVue = (a: CarteArret, col: number | null, i: number, verrouillee: boolean, dernier = false) => {
    const livre = !!a.livreA;
    const deplacable = !livre && !verrouillee;
    return (
      <div key={a.etablissementId}
        className={`arret${livre ? " livre" : ""}${a.alerte || a.reserves ? " anomalie" : ""}${glisse?.etab === a.etablissementId ? " glisse" : ""}${cible?.col === col && cible?.pos === i && glisse ? " cible-avant" : ""}${cible?.col === col && cible?.pos === i + 1 && glisse && dernier ? " cible-apres" : ""}`}
        draggable={deplacable}
        onDragStart={(ev) => { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", String(a.etablissementId)); setGlisse({ etab: a.etablissementId, depuis: col }); }}
        onDragEnd={() => { setGlisse(null); setCible(null); }}
        onDragOver={(ev) => {
          ev.preventDefault(); ev.stopPropagation();
          const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
          const pos = ev.clientY < r.top + r.height / 2 ? i : i + 1;
          if (cible?.col !== col || cible?.pos !== pos) setCible({ col, pos });
        }}
        onDrop={(ev) => { ev.preventDefault(); ev.stopPropagation(); if (cible) deposer(cible.col, cible.pos); }}>
        <div className="arret-tete">
          {col !== null && <span className="rang">{i + 1}</span>}
          <strong>{a.nom}</strong>
          {a.heurePrevue && <span className="heure">{livre ? `✓ ${a.livreA}` : a.heurePrevue}</span>}
        </div>
        <div className="arret-detail">
          <span>{a.type}</span>
          <span>{a.midi > 0 && `${a.midi} midi`}{a.midi > 0 && a.soir > 0 && " · "}{a.soir > 0 && `${a.soir} soir`}</span>
        </div>
        {a.fenetre && !livre && <div className={`arret-fenetre${a.enRetard ? " texte-alerte" : ""}`}>Réception : {a.fenetre}{a.attente ? ` · attente ${a.attente} min` : ""}</div>}
        {livre && <div className={`arret-releve${a.alerte ? " alerte-temp" : ""}`}>{a.temperature?.toLocaleString("fr-FR")} °C{a.reserves && <> · Réserve : {a.reserves}</>}</div>}
        {!livre && a.arriveA && <div className="arret-releve">Sur place depuis {a.arriveA}</div>}
      </div>
    );
  };

  return (
    <div className={`plan-livraison${enCours ? " occupe" : ""}`}>
      {erreur && <div className="erreur flottante">{erreur}</div>}
      <section className={`colonne-tournee a-affecter${cible?.col === null && glisse ? " survol" : ""}`} {...zone(null, libres.length)}>
        <header><div><h4>À affecter</h4><span className="muted">{libres.length ? "Glissez vers une tournée" : "Tous les établissements sont placés"}</span></div><span className="compteur">{libres.length}</span></header>
        <div className="arrets">{libres.map((a, i) => carteVue(a, null, i, false, i === libres.length - 1))}</div>
      </section>
      {cols.map((t) => {
        const verrouillee = t.statut === "TERMINEE";
        const pct = t.arrets.length ? Math.round((t.livres / t.arrets.length) * 100) : 0;
        return (
          <section key={t.id} className={`colonne-tournee${cible?.col === t.id && glisse ? " survol" : ""}`} style={{ "--couleur": t.couleur } as React.CSSProperties} {...(verrouillee ? {} : zone(t.id, t.arrets.length))}>
            <header>
              <div>
                <h4>{t.nom} <span className={`badge ${CLASSE[t.statut]}`}>{LIBELLE[t.statut]}</span></h4>
                <span className="muted">{t.heureDepart} → {t.retourPrevu}{t.duree && t.arrets.length > 0 && <> · <span className={t.depasse ? "texte-alerte" : ""}>{t.duree}</span></>}{t.km ? ` · ${t.km} km` : ""} · {t.arrets.length} arrêt(s) · {t.portions.toLocaleString("fr-FR")} portions{t.chargement != null && t.arrets.length > 0 && <> · <span className={t.chargement > 100 ? "texte-alerte" : ""}>chargement {t.chargement} %</span></>}</span>
              </div>
            </header>
            {t.arrets.length > 0 && <div className="progression" title={`${t.livres} / ${t.arrets.length} livrés`}><span style={{ width: `${pct}%` }} /></div>}
            <form action={affecterTourneeJour} className="affectation">
              <input type="hidden" name="id" value={t.id} />
              <select name="chauffeurId" defaultValue={t.chauffeurId ?? ""} disabled={verrouillee} aria-label="Chauffeur" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
                <option value="">Chauffeur…</option>
                {chauffeurs.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
              <select name="vehiculeId" defaultValue={t.vehiculeId ?? ""} disabled={verrouillee} aria-label="Véhicule" onChange={(e) => e.currentTarget.form?.requestSubmit()}>
                <option value="">Véhicule…</option>
                {vehicules.map((v) => <option key={v.id} value={v.id} title={v.immatriculation}>{v.nom}</option>)}
              </select>
              <input type="time" name="heureDepart" defaultValue={t.heureDepart} disabled={t.statut !== "PREVUE"} aria-label="Heure de départ" onBlur={(e) => { if (e.currentTarget.value !== t.heureDepart) e.currentTarget.form?.requestSubmit(); }} />
            </form>
            <div className="arrets">
              {t.arrets.map((a, i) => carteVue(a, t.id, i, verrouillee, i === t.arrets.length - 1))}
              {!t.arrets.length && <div className="depot-vide">Déposez un établissement ici</div>}
            </div>
            <footer>
              <Link href={`/livraisons/imprimer?date=${dateISO}&tournee=${t.id}`} target="_blank">Feuille de route et bons</Link>
              {t.statut === "PREVUE" && <form action={reinitialiserTourneeJour}><input type="hidden" name="id" value={t.id} /><button className="lien-bouton">Ordre habituel</button></form>}
            </footer>
          </section>
        );
      })}
    </div>
  );
}
