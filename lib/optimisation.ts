// Optimisation des tournées de livraison (problème de tournées de véhicules avec durée maximale).
// 1. Économies de Clarke et Wright : on part d'un aller-retour par client et on fusionne les tournées
//    qui économisent le plus de temps, tant que la durée (départ → retour) reste sous le maximum
//    et que les heures limites de livraison sont tenues.
// 2. Améliorations locales : 2-opt et déplacement de clients dans une tournée, puis entre tournées.
// Tout est déterministe : mêmes données, même proposition.

// arret, limite, ouverture et pause en minutes (heures exprimées depuis le départ) ; demande en portions
export type ClientTournee = { id: number; arret: number; limite: number | null; demande?: number; ouverture?: number | null; pause?: [number, number] | null };
export type Route = { clients: number[] }; // index dans la matrice (0 = cuisine)
export type Evaluation = { duree: number; km: number; arrivees: number[]; retard: number; charge: number; attente: number; faisable: boolean };

export function evaluer(seq: number[], clients: ClientTournee[], minutes: number[][], km: number[][], dureeMax: number, capacite: number | null = null): Evaluation {
  let t = 0, d = 0, prec = 0, retard = 0, charge = 0, attente = 0;
  const arrivees: number[] = [];
  for (const i of seq) {
    t += minutes[prec][i]; d += km[prec][i];
    const c = clients[i - 1];
    // Horaires de réception : on attend l'ouverture, ou la fin de la fermeture
    if (c.ouverture != null && t < c.ouverture) { attente += c.ouverture - t; t = c.ouverture; }
    if (c.pause && t >= c.pause[0] && t < c.pause[1]) { attente += c.pause[1] - t; t = c.pause[1]; }
    arrivees.push(t);
    if (c.limite !== null && t > c.limite) retard += t - c.limite;
    charge += c.demande ?? 0;
    t += c.arret; prec = i;
  }
  t += minutes[prec][0]; d += km[prec][0];
  return { duree: t, km: d, arrivees, retard, charge, attente, faisable: t <= dureeMax && retard === 0 && (capacite === null || charge <= capacite) };
}

const cout = (e: Evaluation) => e.duree + e.retard * 100;

function ameliorerRoute(seq: number[], ev: (s: number[]) => Evaluation) {
  let meilleur = seq.slice(), best = ev(meilleur), progres = true;
  while (progres) {
    progres = false;
    // 2-opt : inverse un segment
    for (let i = 0; i < meilleur.length - 1 && !progres; i++) for (let k = i + 1; k < meilleur.length && !progres; k++) {
      const s = [...meilleur.slice(0, i), ...meilleur.slice(i, k + 1).reverse(), ...meilleur.slice(k + 1)];
      const e = ev(s);
      if (cout(e) < cout(best) - 0.01 && (e.faisable || !best.faisable)) { meilleur = s; best = e; progres = true; }
    }
    // déplacement d'un client à une autre position
    for (let i = 0; i < meilleur.length && !progres; i++) for (let k = 0; k < meilleur.length && !progres; k++) {
      if (i === k) continue;
      const s = meilleur.slice(); const [x] = s.splice(i, 1); s.splice(k, 0, x);
      const e = ev(s);
      if (cout(e) < cout(best) - 0.01 && (e.faisable || !best.faisable)) { meilleur = s; best = e; progres = true; }
    }
  }
  return meilleur;
}

export function optimiserTournees(clients: ClientTournee[], minutes: number[][], km: number[][], dureeMax: number, capacite: number | null = null) {
  const n = clients.length;
  const ev = (s: number[]) => evaluer(s, clients, minutes, km, dureeMax, capacite);
  // Clients impossibles à livrer seuls dans la durée maximale : signalés, servis chacun par une tournée dédiée
  let routes: number[][] = Array.from({ length: n }, (_, i) => [i + 1]);
  const economies: { i: number; k: number; s: number }[] = [];
  for (let i = 1; i <= n; i++) for (let k = i + 1; k <= n; k++) economies.push({ i, k, s: minutes[i][0] + minutes[0][k] - minutes[i][k] });
  economies.sort((a, b) => b.s - a.s || a.i - b.i || a.k - b.k);
  const routeDe = (c: number) => routes.findIndex((r) => r.includes(c));
  for (const { i, k, s } of economies) {
    if (s <= 0) break;
    const ri = routeDe(i), rk = routeDe(k);
    if (ri === rk) continue;
    const a = routes[ri], b = routes[rk];
    // i et k doivent être en bout de tournée pour être reliés
    const candidats: number[][] = [];
    if (a[a.length - 1] === i && b[0] === k) candidats.push([...a, ...b]);
    if (b[b.length - 1] === k && a[0] === i) candidats.push([...b, ...a]);
    if (a[0] === i && b[0] === k) candidats.push([...a.slice().reverse(), ...b]);
    if (a[a.length - 1] === i && b[b.length - 1] === k) candidats.push([...a, ...b.slice().reverse()]);
    const ok = candidats.map((c) => ({ c, e: ev(c) })).filter((x) => x.e.faisable).sort((x, y) => cout(x.e) - cout(y.e))[0];
    if (!ok) continue;
    routes = routes.filter((_, x) => x !== ri && x !== rk);
    routes.push(ok.c);
  }
  routes = routes.map((r) => ameliorerRoute(r, ev));
  // Déplacements entre tournées : vide les plus petites tournées si les clients tiennent ailleurs
  let progres = true;
  while (progres) {
    progres = false;
    routes.sort((a, b) => a.length - b.length);
    for (let ri = 0; ri < routes.length && !progres; ri++) {
      for (const c of routes[ri]) {
        let meilleur: { rk: number; seq: number[]; gain: number } | null = null;
        const sansC = routes[ri].filter((x) => x !== c);
        const avant = cout(ev(routes[ri])) - (sansC.length ? cout(ev(sansC)) : 0);
        for (let rk = 0; rk < routes.length; rk++) {
          if (rk === ri) continue;
          for (let pos = 0; pos <= routes[rk].length; pos++) {
            const s = routes[rk].slice(); s.splice(pos, 0, c);
            const e = ev(s);
            if (!e.faisable) continue;
            const ajout = cout(e) - cout(ev(routes[rk]));
            const gain = avant - ajout + (sansC.length === 0 ? 60 : 0); // supprimer une tournée vaut 1 h
            if (gain > 0.5 && (!meilleur || gain > meilleur.gain)) meilleur = { rk, seq: s, gain };
          }
        }
        if (meilleur) {
          routes[meilleur.rk] = ameliorerRoute(meilleur.seq, ev);
          routes[ri] = sansC.length ? ameliorerRoute(sansC, ev) : [];
          routes = routes.filter((r) => r.length);
          progres = true;
          break;
        }
      }
    }
  }
  // Regroupement de tournées : une tournée de moins (un chauffeur et un véhicule de moins) vaut jusqu'à 1 h 30 de route en plus
  const PENALITE_TOURNEE = 90;
  for (;;) {
    let meilleur: { i: number; k: number; seq: number[]; delta: number } | null = null;
    for (let i = 0; i < routes.length; i++) for (let k = i + 1; k < routes.length; k++) {
      const a = routes[i], b = routes[k];
      for (const c of [[...a, ...b], [...b, ...a], [...a, ...b.slice().reverse()], [...a.slice().reverse(), ...b]]) {
        const seq = ameliorerRoute(c, ev);
        const e = ev(seq);
        if (!e.faisable) continue;
        const delta = cout(e) - cout(ev(a)) - cout(ev(b));
        if (delta < PENALITE_TOURNEE && (!meilleur || delta < meilleur.delta)) meilleur = { i, k, seq, delta };
      }
    }
    if (!meilleur) break;
    const { i, k, seq } = meilleur;
    routes = [...routes.filter((_, x) => x !== i && x !== k), seq];
  }
  // Équilibrage : on soulage la tournée la plus longue tant que cela coûte peu de route en plus (15 min au plus par déplacement)
  for (let tour = 0; tour < 60 && routes.length > 1; tour++) {
    const durees = routes.map((r) => ev(r).duree);
    const li = durees.indexOf(Math.max(...durees));
    let meilleur: { rk: number; longue: number[]; autre: number[]; max: number } | null = null;
    for (const c of routes[li]) {
      const sansC = ameliorerRoute(routes[li].filter((x) => x !== c), ev);
      if (!sansC.length) continue;
      for (let rk = 0; rk < routes.length; rk++) {
        if (rk === li) continue;
        for (let pos = 0; pos <= routes[rk].length; pos++) {
          const s2 = routes[rk].slice(); s2.splice(pos, 0, c);
          const e2 = ev(s2), e1 = ev(sansC);
          if (!e2.faisable || !e1.faisable) continue;
          const nouveauMax = Math.max(e1.duree, e2.duree);
          const surcout = e1.duree + e2.duree - durees[li] - durees[rk];
          if (nouveauMax < durees[li] - 1 && surcout <= 15 && (!meilleur || nouveauMax < meilleur.max)) meilleur = { rk, longue: sansC, autre: s2, max: nouveauMax };
        }
      }
    }
    if (!meilleur) break;
    routes[li] = meilleur.longue;
    routes[meilleur.rk] = ameliorerRoute(meilleur.autre, ev);
  }
  return routes
    .map((r) => ({ clients: r, eval: ev(r) }))
    .sort((a, b) => b.eval.duree - a.eval.duree);
}

// Optimise l'ordre de passage d'une seule tournée (mêmes arrêts) : ordre actuel et plus proche voisin, améliorés par 2-opt et déplacements
export function optimiserOrdre(seqActuelle: number[], clients: ClientTournee[], minutes: number[][], km: number[][], dureeMax: number, capacite: number | null = null) {
  const ev = (s: number[]) => evaluer(s, clients, minutes, km, dureeMax, capacite);
  const voisin: number[] = [];
  const reste = new Set(seqActuelle);
  let p = 0;
  while (reste.size) { const n = [...reste].sort((a, b) => minutes[p][a] - minutes[p][b] || a - b)[0]; voisin.push(n); reste.delete(n); p = n; }
  const candidats = [seqActuelle, voisin].map((s) => ameliorerRoute(s, ev));
  const best = candidats.sort((a, b) => cout(ev(a)) - cout(ev(b)))[0];
  return { clients: best, eval: ev(best) };
}
