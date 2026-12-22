"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LONGUEUR_QUESTION, type MessageAide } from "@/lib/aide-messages";
import { NOM_LOGICIEL } from "@/lib/logiciel";
import Marmite from "./Marmite";
import TexteAide from "./TexteAide";
import s from "./Aide.module.css";

// Tchat d'aide, sur toutes les pages : la marmite en bas à droite l'ouvre.
// Le serveur (app/aide/route.ts) sait à qui il parle ; la conversation reste dans l'onglet du navigateur, rien n'est enregistré.

type Message = MessageAide & { autres?: string[] };
type Infos = { profil: string; ia: boolean; suggestions: string[] };

const MEMOIRE = "aide";
function relire(profil: string): Message[] {
  try {
    const m = JSON.parse(sessionStorage.getItem(MEMOIRE) ?? "null");
    return m?.profil === profil && Array.isArray(m.messages) ? m.messages : [];
  } catch { return []; }
}

export default function Aide() {
  const chemin = usePathname(), router = useRouter();
  const [infos, setInfos] = useState<Infos | null>(null);
  const [ouvert, setOuvert] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [saisie, setSaisie] = useState("");
  const [attente, setAttente] = useState(false);
  const fil = useRef<HTMLDivElement>(null), champ = useRef<HTMLTextAreaElement>(null), bouton = useRef<HTMLButtonElement>(null);
  const profil = useRef<string | null>(null), envoi = useRef<AbortController | null>(null);

  // Une autre personne s'est connectée sur ce poste : sa conversation repart de zéro
  const actualiser = useCallback(async () => {
    const r = await fetch("/aide", { cache: "no-store" }).catch(() => null);
    if (!r?.ok || (r.status !== 204 && !r.headers.get("content-type")?.includes("json"))) return;
    const lu: Infos | null = r.status === 204 ? null : await r.json();
    if ((lu?.profil ?? null) !== profil.current) {
      envoi.current?.abort();
      profil.current = lu?.profil ?? null;
      setMessages(lu ? relire(lu.profil) : []);
    }
    setInfos(lu);
  }, []);
  useEffect(() => { actualiser(); }, [actualiser, chemin, ouvert]);

  useEffect(() => {
    if (attente || !profil.current) return;
    try { sessionStorage.setItem(MEMOIRE, JSON.stringify({ profil: profil.current, messages: messages.slice(-40) })); } catch { /* mémoire du navigateur pleine ou fermée */ }
  }, [messages, attente]);
  useEffect(() => { fil.current?.scrollTo({ top: fil.current.scrollHeight }); }, [messages, attente, ouvert]);

  const fermer = useCallback(() => { setOuvert(false); setTimeout(() => bouton.current?.focus(), 0); }, []);
  useEffect(() => {
    if (!ouvert) return;
    champ.current?.focus();
    const clavier = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); };
    window.addEventListener("keydown", clavier);
    return () => window.removeEventListener("keydown", clavier);
  }, [ouvert, fermer]);

  const aller = (href: string) => {
    if (href.startsWith("/")) router.push(href);
    if (window.innerWidth <= 700) setOuvert(false);
  };

  async function demander(question: string) {
    const q = question.trim();
    if (!q || attente) return;
    const suite: Message[] = [...messages, { role: "user", content: q }];
    const repondre = (content: string, autres?: string[]) => setMessages([...suite, { role: "assistant", content, autres }]);
    const c = new AbortController();
    envoi.current = c;
    setMessages(suite); setSaisie(""); setAttente(true);
    try {
      const r = await fetch("/aide", { method: "POST", headers: { "Content-Type": "application/json" }, signal: c.signal, body: JSON.stringify({ chemin, messages: suite.slice(-8).map(({ role, content }) => ({ role, content })) }) });
      if (!r.ok || !r.body) throw new Error();
      if (r.headers.get("content-type")?.includes("json")) {
        const j = await r.json();
        repondre(j.texte, j.autres);
      } else {
        const lecteur = r.body.pipeThrough(new TextDecoderStream()).getReader();
        let texte = "";
        for (;;) {
          const { done, value } = await lecteur.read();
          if (done) break;
          texte += value;
          repondre(texte);
        }
      }
    } catch {
      if (!c.signal.aborted) repondre("Je n'arrive pas à répondre pour le moment. Vérifiez votre connexion Internet, puis reposez votre question.");
    } finally {
      if (envoi.current === c) { envoi.current = null; setAttente(false); }
    }
  }
  const effacer = () => { envoi.current?.abort(); envoi.current = null; setAttente(false); setMessages([]); champ.current?.focus(); };

  if (!infos) return null;
  const dernier = messages.at(-1), sujets = !messages.length ? infos.suggestions : !attente && dernier?.autres?.length ? dernier.autres : [];
  return (
    <div data-aide className="no-print">
      <button ref={bouton} type="button" className={`${s.bouton}${ouvert ? ` ${s.ouvert}` : ""}`} onClick={() => setOuvert(true)} aria-label="Ouvrir l'aide" title="Une question ?"><Marmite className={s.marmite} /></button>
      {ouvert && (
        <section className={s.panneau} role="dialog" aria-label={`Aide ${NOM_LOGICIEL}`}>
          <header className={s.entete}>
            <Marmite className={s.pastille} />
            <div><strong>Aide {NOM_LOGICIEL}</strong><span>Réponse automatique, 24 h sur 24</span></div>
            {messages.length > 0 && <button type="button" className={s.action} onClick={effacer}>Effacer</button>}
            <button type="button" className={s.action} onClick={fermer} aria-label="Fermer l'aide"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
          </header>
          <div className={s.fil} ref={fil} role="log" aria-live="polite" aria-busy={attente}>
            <div className={`${s.message} ${s.recu}`}><p>Bonjour, posez-moi votre question sur {NOM_LOGICIEL}.</p></div>
            {messages.map((m, i) => (
              <div key={i} className={`${s.message} ${m.role === "user" ? s.envoye : s.recu}`}>{m.role === "user" ? m.content : <TexteAide texte={m.content} aller={aller} />}</div>
            ))}
            {attente && dernier?.role === "user" && <div className={`${s.message} ${s.recu} ${s.attente}`}><Marmite />Ça mijote…</div>}
            {sujets.length > 0 && <div className={s.sujets}>{sujets.map((q) => <button key={q} type="button" onClick={() => demander(q)}>{q}</button>)}</div>}
          </div>
          <form className={s.saisie} onSubmit={(e) => { e.preventDefault(); demander(saisie); }}>
            <textarea ref={champ} rows={1} value={saisie} maxLength={LONGUEUR_QUESTION} aria-label="Votre question" placeholder="Votre question" onChange={(e) => setSaisie(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); demander(saisie); } }} />
            <button disabled={attente || !saisie.trim()} aria-label="Envoyer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
          </form>
          <p className={s.mention}>{infos.ia ? "Réponses rédigées par une IA (Claude, d'Anthropic) : elles peuvent contenir des erreurs. N'écrivez ni mot de passe ni donnée personnelle." : "Réponses tirées de l'aide du logiciel."}</p>
        </section>
      )}
    </div>
  );
}
