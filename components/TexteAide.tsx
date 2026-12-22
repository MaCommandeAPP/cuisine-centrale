import type { ReactNode } from "react";

// Mise en forme des réponses du tchat : paragraphes, listes, gras et liens vers les pages de l'application.
// Le texte n'est jamais interprété comme du HTML, et un lien vers un autre site reste du simple texte.

const INTERNE = /^(\/(?![/\\])|#)[^\s]*$/;

function enLigne(t: string, aller: (href: string) => void): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^()\s]+\))/).map((x, i) => {
    const gras = x.match(/^\*\*([^*]+)\*\*$/), lien = x.match(/^\[([^\]]+)\]\(([^()\s]+)\)$/);
    if (gras) return <strong key={i}>{gras[1]}</strong>;
    if (!lien) return x;
    if (!INTERNE.test(lien[2])) return lien[1];
    return <a key={i} href={lien[2]} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; if (lien[2].startsWith("/")) e.preventDefault(); aller(lien[2]); }}>{lien[1].replace(/\*\*/g, "")}</a>;
  });
}

export default function TexteAide({ texte, aller }: { texte: string; aller: (href: string) => void }) {
  const blocs: { type: "p" | "ul" | "ol"; debut?: number; lignes: string[] }[] = [];
  let vide = true;
  for (const brute of texte.split("\n")) {
    const l = brute.trim();
    if (!l) { vide = true; continue; }
    const puce = l.match(/^[-*•]\s+(.*)$/), numero = l.match(/^(\d+)[.)]\s+(.*)$/);
    const type = puce ? "ul" : numero ? "ol" : "p", contenu = puce?.[1] ?? numero?.[2] ?? l.replace(/^#+\s*/, "");
    const dernier = blocs.at(-1);
    if (dernier?.type === type && (type !== "p" || !vide)) dernier.lignes.push(contenu);
    else blocs.push({ type, debut: numero ? Number(numero[1]) : undefined, lignes: [contenu] });
    vide = false;
  }
  return blocs.map((b, i) => {
    if (b.type === "p") return <p key={i}>{b.lignes.flatMap((l, k) => [k > 0 && <br key={`r${k}`} />, <span key={k}>{enLigne(l, aller)}</span>])}</p>;
    const items = b.lignes.map((l, k) => <li key={k}>{enLigne(l, aller)}</li>);
    return b.type === "ul" ? <ul key={i}>{items}</ul> : <ol key={i} start={b.debut}>{items}</ol>;
  });
}
