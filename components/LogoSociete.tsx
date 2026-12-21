import { adresseLogo } from "@/lib/logo";

// Logo de la société s'il a été envoyé, sinon la pastille de lettres habituelle
export default async function LogoSociete({ repli, className = "logo" }: { repli?: string; className?: string }) {
  const src = await adresseLogo();
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className={`${className} logo-image`} />;
  return repli ? <div className={className}>{repli}</div> : null;
}
