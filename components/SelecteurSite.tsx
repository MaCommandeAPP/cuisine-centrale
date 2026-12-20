"use client";

import { useRouter } from "next/navigation";

// Liste déroulante pour passer d'un établissement (code de gestion) à un autre
export default function SelecteurSite({ actuel, sites }: { actuel: number; sites: { id: number; code: string; nom: string }[] }) {
  const router = useRouter();
  return (
    <label className="selecteur-site">
      <span>Changer d&apos;établissement</span>
      <select value={actuel} onChange={(e) => router.push(`/gestion/${e.target.value}`)} aria-label="Changer d'établissement">
        {sites.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.nom}</option>)}
      </select>
    </label>
  );
}
