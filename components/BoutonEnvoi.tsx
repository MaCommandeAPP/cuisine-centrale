"use client";
import { useFormStatus } from "react-dom";

/** Bouton d'envoi qui affiche un message d'attente pendant le traitement (ex. rédaction par l'IA). */
export default function BoutonEnvoi({ children, attente, className, formAction }: {
  children: React.ReactNode; attente: string; className?: string; formAction?: (f: FormData) => void | Promise<void>;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <button className={className} disabled={pending} formAction={formAction}>{pending ? "Patientez…" : children}</button>
      {pending && <span className="attente-ia" role="status"><span className="rond-attente" /> {attente}</span>}
    </>
  );
}
