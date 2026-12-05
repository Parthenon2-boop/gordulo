/* Gördülünk – akadálymentes tömegközlekedés (Budapest, BKK)
   Adat: docs/bkk/halozat.json (tools/bkk_halozat.py, a BKK nyilvános GTFS-éből, hetente frissül).
   Járatsűrűségre épülő tervező (nem pontos menetrend): gyalog → jármű → (átszállás →) jármű → gyalog.
   Csak akadálymentes megállóban száll fel/le, és csak olyan járatmintán, amelynek legalább 80%-a alacsonypadlós. */
var Tomeg = (() => {
  const GYALOG = 60;          // m/perc babakocsival
  const KERULO = 1.3;         // légvonal → valós gyalogút
  const ELER = 800;           // legfeljebb ennyit gyalogol a megállóig (légvonal, m)
  const ATSZ = 350;           // átszálláskor legfeljebb ennyit gyalogol (m)
  const ATSZ_BUN = 3;         // átszállás büntetése (perc): fel-le szállás babakocsival
  const MIN_AKAD = 80;        // a járatminta legalább ennyi %-a alacsonypadlós
  const BP = [47.33, 18.86, 47.66, 19.36];   // a hálózat befoglalója (lat, lng)
  let adat = null, tolt = null;

  const tav = (a, b) => { const k = Math.cos(a[0] * Math.PI / 180); return Math.hypot(a[0] - b[0], (a[1] - b[1]) * k) * 111320; };
  const gyPerc = m => m * KERULO / GYALOG;

  function betolt() {
    if (adat) return Promise.resolve(adat);
    if (!tolt) tolt = fetch('bkk/halozat.json').then(r => { if (!r.ok) throw new Error('nincs adat'); return r.json(); }).then(j => {
      const S = j.megallok.map(m => ({nev: j.nevek[m[0]], p: [m[1] / 1e5, m[2] / 1e5], w: m[3]}));
      const racs = new Map(), kulcs = (la, lo) => Math.floor(la / .005) + ':' + Math.floor(lo / .0075);
      S.forEach((s, i) => { const k = kulcs(s.p[0], s.p[1]); if (!racs.has(k)) racs.set(k, []); racs.get(k).push(i); });
      const P = j.mintak.filter(p => p.a >= MIN_AKAD && p.n > 0).map(p => ({...p,
        varas: Math.max(1, Math.min(15, 840 / p.n / 2))}));   // 6–20 óra között átlagos várakozás (perc)
      const megPm = S.map(() => []);
      P.forEach((p, pi) => p.s.forEach((s, i) => megPm[s].push(pi)));
      const kozel = (p, r) => {
        const out = [], la0 = Math.floor((p[0] - r / 111320) / .005), la1 = Math.floor((p[0] + r / 111320) / .005);
        const dlo = r / (111320 * Math.cos(p[0] * Math.PI / 180));
        const lo0 = Math.floor((p[1] - dlo) / .0075), lo1 = Math.floor((p[1] + dlo) / .0075);
        for (let a = la0; a <= la1; a++) for (let b = lo0; b <= lo1; b++) for (const i of racs.get(a + ':' + b) || []) {
          const d = tav(p, S[i].p); if (d <= r && S[i].w === 1) out.push([i, d]);
        }
        return out;
      };
      adat = {S, P, megPm, kozel, nap: j.nap, verzio: j.verzio};
      return adat;
    }).catch(e => { tolt = null; throw e; });
    return tolt;
  }

  const budapestE = p => p[0] > BP[0] && p[0] < BP[2] && p[1] > BP[1] && p[1] < BP[3];

  // RAPTOR-szerű körök járatsűrűséggel; legfeljebb 3 járat
  function tervez(start, cel) {
    const {S, P, megPm, kozel} = adat;
    const KOR = 3, lab = [new Map()], jarLab = [null];
    for (const [i, d] of kozel(start, ELER)) lab[0].set(i, {t: gyPerc(d), tip: 'gy'});
    const celKozel = kozel(cel, ELER);
    if (!lab[0].size || !celKozel.length) return {hiba: !lab[0].size ? 'start' : 'cel'};
    for (let k = 1; k <= KOR; k++) {
      const elozo = lab[k - 1], jar = new Map();
      const pk = new Set();
      for (const s of elozo.keys()) for (const pi of megPm[s]) pk.add(pi);
      for (const pi of pk) {
        const p = P[pi];
        let leg = Infinity, bi = -1;
        for (let i = 0; i < p.s.length; i++) {
          const s = p.s[i];
          if (bi >= 0 && S[s].w === 1) {
            const t = leg + p.o[i];
            if (t < (jar.get(s)?.t ?? Infinity)) jar.set(s, {t, tip: 'jar', pi, bi, ji: i, v: p.r});
          }
          const l = elozo.get(s);
          if (l && S[s].w === 1 && l.v !== p.r) {   // ugyanarra a vonalra nem száll át
            const c = l.t + p.varas - p.o[i];
            if (c < leg) { leg = c; bi = i; }
          }
        }
      }
      const uj = new Map(jar);
      if (k < KOR) for (const [s, l] of jar) for (const [q, d] of kozel(S[s].p, ATSZ)) {
        if (q === s) continue;
        const t = l.t + gyPerc(d) + ATSZ_BUN;
        if (t < (uj.get(q)?.t ?? Infinity)) uj.set(q, {t, tip: 'at', tol: s, v: l.v});
      }
      for (const [s, l] of jar) if (l.t + ATSZ_BUN < (uj.get(s)?.t ?? Infinity)) uj.set(s, {t: l.t + ATSZ_BUN, tip: 'at', tol: s, v: l.v});
      lab.push(uj); jarLab.push(jar);
    }

    // célba érés: járatról leszállva gyalog
    const jelolt = [];
    for (let k = 1; k <= KOR; k++) for (const [s, d] of celKozel) {
      const l = jarLab[k].get(s); if (!l) continue;
      jelolt.push({k, s, ossz: l.t + gyPerc(d), vegGy: gyPerc(d)});
    }
    jelolt.sort((a, b) => a.ossz - b.ossz);
    const opciok = [], latott = new Set();
    for (const j of jelolt) {
      const o = rekonstrual(lab, jarLab, j, start, cel);
      const kulcs = o.lepesek.filter(l => l.tip === 'jar').map(l => l.vonal).join('>');
      if (latott.has(kulcs)) continue;
      latott.add(kulcs); opciok.push(o);
      if (opciok.length >= 3) break;
    }
    // ha egy átszállásos alig gyorsabb egy közvetlennél, a közvetlen legyen elöl
    opciok.sort((a, b) => (a.atsz - b.atsz) * 5 + (a.perc - b.perc));
    // több átszállás csak akkor, ha legalább 5 perccel gyorsabb; egymegállós „ugrás” átszállással nem kell
    const jo = opciok.filter(o => !opciok.some(q => q.atsz < o.atsz && q.perc <= o.perc + 5)
      && !(o.atsz && o.lepesek.some(l => l.tip === 'jar' && l.db === 1)));
    const leg = Math.min(...jo.map(o => o.perc));
    return {opciok: jo.filter(o => o.perc <= leg + 20), gyalog: Math.round(gyPerc(tav(start, cel)))};
  }

  function rekonstrual(lab, jarLab, j, start, cel) {
    const {S, P} = adat, lep = [];
    let k = j.k, l = jarLab[k].get(j.s), s = j.s;
    lep.unshift({tip: 'gy', a: S[s].p, b: cel, perc: j.vegGy, nev: ''});
    while (k > 0) {
      const p = P[l.pi], fel = p.s[l.bi];
      lep.unshift({tip: 'jar', vonal: p.r, k: p.k, szin: '#' + p.c, fej: p.h, tol: S[fel].nev, ig: S[s].nev, db: l.ji - l.bi,
        menet: p.o[l.ji] - p.o[l.bi], varas: p.varas, akad: p.a, pts: p.s.slice(l.bi, l.ji + 1).map(x => S[x].p)});
      k--; s = fel; l = lab[k].get(s);
      if (l.tip === 'at') {
        if (l.tol !== s) lep.unshift({tip: 'gy', a: S[l.tol].p, b: S[s].p, perc: gyPerc(tav(S[l.tol].p, S[s].p)), atsz: true});
        s = l.tol; l = jarLab[k].get(s);
      }
    }
    lep.unshift({tip: 'gy', a: start, b: S[s].p, perc: l.t, nev: S[s].nev});
    lep.forEach(x => { if (x.perc != null) x.perc = Math.max(1, Math.round(x.perc)); });
    return {perc: Math.max(1, Math.round(j.ossz)), lepesek: lep, atsz: j.k - 1,
      gyalog: lep.filter(x => x.tip === 'gy').reduce((a, x) => a + x.perc, 0)};
  }

  return {betolt, tervez, budapestE, tav};
})();
