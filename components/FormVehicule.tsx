"use client";

import { useState } from "react";
import { ENERGIES, MODELES_VEHICULES, capaciteConteneurs, volumeUtile } from "@/lib/vehicules";

type V = { id: number; nom: string; immatriculation: string; type: string; capacite: number | null; marque: string | null; modele: string | null; configuration: string | null; longueurUtile: number | null; largeurUtile: number | null; hauteurUtile: number | null; chargeUtile: number | null; energie: string; autonomieKm: number | null; actif: boolean };
const virgule = (n: number | null | undefined) => (n == null ? "" : String(n).replace(".", ","));
const nombre = (s: string) => { const n = Number(s.replace(",", ".")); return s.trim() && Number.isFinite(n) ? n : null; };

// Fiche véhicule : un modèle du catalogue préremplit marque, configuration L/H, dimensions et charge utile
export default function FormVehicule({ v, action, portionsParConteneur, children }: { v?: V; action: (f: FormData) => void; portionsParConteneur: number; children?: React.ReactNode }) {
  const [d, setD] = useState({
    type: v?.type ?? "Frigorifique", marque: v?.marque ?? "", modele: v?.modele ?? "", configuration: v?.configuration ?? "",
    L: virgule(v?.longueurUtile), l: virgule(v?.largeurUtile), H: virgule(v?.hauteurUtile), charge: v?.chargeUtile?.toString() ?? "", capacite: v?.capacite?.toString() ?? "",
    energie: v?.energie ?? "GAZOLE", autonomie: v?.autonomieKm?.toString() ?? "",
  });
  const [capaciteManuelle, setManuelle] = useState(false);
  const L = nombre(d.L), l = nombre(d.l), H = nombre(d.H);
  const calc = L && l && H ? capaciteConteneurs(L, l, H) : null;
  const capacite = capaciteManuelle || calc === null ? d.capacite : String(calc);
  const maj = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value });
  const choisir = (cle: string) => {
    const m = MODELES_VEHICULES.find((x) => x.cle === cle);
    if (!m) return;
    setManuelle(false);
    setD({ ...d, type: m.type, marque: m.marque, modele: m.modele, configuration: m.configuration, L: virgule(m.L), l: virgule(m.l), H: virgule(m.H), charge: String(m.charge), energie: m.energie ?? "GAZOLE" });
  };
  return (
    <form action={action} className={`carte formulaire-vehicule${v && !v.actif ? " inactif" : ""}`}>
      <input type="hidden" name="id" value={v?.id ?? ""} />
      <div className="ligne">
        <label className="champ">Nom<input name="nom" defaultValue={v?.nom} placeholder="Camion 1" required /></label>
        <label className="champ">Immatriculation<input name="immatriculation" defaultValue={v?.immatriculation} placeholder="AB-123-CD" required className="moyen" /></label>
        <label className="champ">Modèle courant<select defaultValue="" onChange={(e) => choisir(e.target.value)} aria-label="Choisir un modèle courant">
          <option value="">Choisir pour préremplir…</option>
          {MODELES_VEHICULES.map((m) => <option key={m.cle} value={m.cle}>{m.marque} {m.modele} · {m.configuration}</option>)}
        </select></label>
        <label className="champ">Type<select name="type" value={d.type} onChange={maj("type")}><option>Frigorifique</option><option>Isotherme</option><option>Autre</option></select></label>
        <label className="champ">Énergie<select name="energie" value={d.energie} onChange={maj("energie")}>{ENERGIES.map((e) => <option key={e.v} value={e.v}>{e.libelle}</option>)}</select></label>
        {d.energie === "ELECTRIQUE" && <label className="champ">Autonomie réelle (km)<input name="autonomieKm" type="number" min="20" max="1000" value={d.autonomie} onChange={maj("autonomie")} placeholder="ex. 150" className="petit" /></label>}
      </div>
      <div className="ligne">
        <label className="champ">Marque<input name="marque" value={d.marque} onChange={maj("marque")} className="moyen" /></label>
        <label className="champ">Modèle<input name="modele" value={d.modele} onChange={maj("modele")} /></label>
        <label className="champ">Configuration<input name="configuration" value={d.configuration} onChange={maj("configuration")} placeholder="L2H2" className="petit" /></label>
        <label className="champ">Longueur utile (m)<input name="longueurUtile" inputMode="decimal" value={d.L} onChange={maj("L")} className="petit" /></label>
        <label className="champ">Largeur (m)<input name="largeurUtile" inputMode="decimal" value={d.l} onChange={maj("l")} className="petit" /></label>
        <label className="champ">Hauteur (m)<input name="hauteurUtile" inputMode="decimal" value={d.H} onChange={maj("H")} className="petit" /></label>
        <label className="champ">Charge utile (kg)<input name="chargeUtile" type="number" min="0" value={d.charge} onChange={maj("charge")} className="petit" /></label>
        <label className="champ">Conteneurs isothermes<input name="capacite" type="number" min="0" value={capacite} onChange={(e) => { setManuelle(true); setD({ ...d, capacite: e.target.value }); }} className="petit" /></label>
      </div>
      <div className="ligne">
        <span className="muted">
          {L && l && H ? <>Volume utile <strong>{volumeUtile(L, l, H).toLocaleString("fr-FR")} m³</strong> · </> : null}
          {capacite ? <>environ <strong>{(Number(capacite) * portionsParConteneur).toLocaleString("fr-FR")} portions</strong> ({portionsParConteneur} par conteneur 64 × 44 × 34 cm)</> : "Indiquez les dimensions pour calculer la capacité."}
          {!capaciteManuelle && calc !== null && " · capacité calculée"}
        </span>
        <span style={{ flex: 1 }} />
        {v && <label className="coche"><input type="checkbox" name="actif" defaultChecked={v.actif} /> Actif</label>}
        {children}
        <button className={v ? "second" : ""}>{v ? "Enregistrer" : "Ajouter"}</button>
      </div>
    </form>
  );
}
