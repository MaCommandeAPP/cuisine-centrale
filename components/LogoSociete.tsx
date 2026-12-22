import { adresseLogo } from "@/lib/logo";
import LogoLogiciel from "./LogoLogiciel";

// Logo de la société s'il a été envoyé, sinon le logo du logiciel (repli="logiciel") ou une pastille de lettres
export default async function LogoSociete({ repli, className = "logo" }: { repli?: string; className?: string }) {
  const src = await adresseLogo();
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className={`${className} logo-image`} />;
  if (repli === "logiciel") return <LogoLogiciel className={className} />;
  return repli ? <div className={className}>{repli}</div> : null;
}
