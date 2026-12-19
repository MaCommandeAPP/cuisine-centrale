import Link from "next/link";
import { exigerEspaceHaccp, tachesDues, parametresHaccp, FREQUENCES } from "@/lib/haccp";
import { validerNettoyage } from "@/lib/actions-haccp";
import { db } from "@/lib/db";
import { aujourdhuiISO, versDate, formatDate } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ espace: string }>; searchParams: Promise<{ date?: string }> }) {
  const ctx = await exigerEspaceHaccp((await params).espace);
  const sp = await searchParams;
  await parametresHaccp(ctx.espace);
  const jour = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : aujourdhuiISO();
  const taches = await tachesDues(ctx.espace, jour);
  const faits = await db.haccpNettoyage.findMany({ where: { date: versDate(jour), tache: { espace: ctx.espace } } });
  const zones = [...new Set(taches.map((t) => t.zone))];
  const b = `/haccp/${ctx.espace}`;
  const dues = taches.filter((t) => t.due);
  return (
    <>
      <h2>Nettoyage et désinfection</h2>
      <p className="sous">{formatDate(versDate(jour))} : {dues.filter((t) => faits.some((x) => x.tacheId === t.id && x.fait)).length} tâche(s) faite(s) sur {dues.length} prévue(s). Le plan (zones, produits, méthodes, fréquences) se règle dans le <Link href={`${b}/parametres#nettoyage`}>paramétrage</Link>.</p>
      <form className="ligne no-print"><label className="champ">Date<input type="date" name="date" defaultValue={jour} /></label><button className="second">Afficher</button></form>
      {zones.map((z) => (
        <div key={z} className="carte">
          <h3 style={{ marginTop: 0 }}>{z}</h3>
          <table className="table-haccp"><tbody>
            {taches.filter((t) => t.zone === z).map((t) => {
              const f = faits.find((x) => x.tacheId === t.id);
              return (
                <tr key={t.id} className={t.due && !f ? "" : ""} style={{ opacity: t.due || f ? 1 : 0.55 }}>
                  <td><strong>{t.element}</strong><div className="muted petit-texte">{FREQUENCES[t.frequence] ?? t.frequence}{t.produit ? ` · ${t.produit}` : ""}{t.methode ? ` · ${t.methode}` : ""}</div></td>
                  <td>{f ? (f.fait ? <span className="badge vert">fait · {f.auteur}</span> : <span className="badge rouge">non fait</span>) : t.due ? <span className="badge orange">à faire</span> : <span className="muted petit-texte">pas prévu ce jour{t.derniere ? ` (dernier : ${formatDate(t.derniere).toLowerCase()})` : ""}</span>}</td>
                  <td>
                    <form action={validerNettoyage} className="form-compact">
                      <input type="hidden" name="espace" value={ctx.espace} /><input type="hidden" name="tacheId" value={t.id} /><input type="hidden" name="date" value={jour} />
                      <input type="hidden" name="retour" value={`${b}/nettoyage?date=${jour}`} />
                      <input name="commentaire" placeholder="commentaire" className="moyen" defaultValue={f?.commentaire ?? ""} />
                      <button name="fait" value="1" className="petit-bouton">Fait</button>
                      <button name="fait" value="0" className="second petit-bouton">Non fait</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody></table>
        </div>
      ))}
    </>
  );
}
