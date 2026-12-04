/* Gördülünk – offline útvonaltervező.
   Net mellett a megnézett környékek gyalogos úthálózatát letöltjük az OpenStreetMapből (Overpass),
   tömörítve eltesszük (app.js: IndexedDB „uthalo”), net nélkül pedig ezen a hálózaton tervezünk A*-gal,
   babakocsis súlyokkal: a lépcső szinte tilos, a macskakő, a földút és a rossz burkolat drágább. */
const Uthalo = (() => {
  // egy cella kb. 2,2 × 2,3 km
  const CL = 0.02, CG = 0.03;
  const cella = (lat, lng) => Math.floor(lat / CL) + ':' + Math.floor(lng / CG);
  const cellaKeret = k => { const [i, j] = k.split(':').map(Number); return [i * CL, j * CG, (i + 1) * CL, (j + 1) * CG].map(x => +x.toFixed(6)); };   // D, Ny, É, K
  // a keretet lefedő cellák
  function cellak(d, ny, e, k) {
    const out = [];
    for (let i = Math.floor(d / CL); i <= Math.floor(e / CL); i++) for (let j = Math.floor(ny / CG); j <= Math.floor(k / CG); j++) out.push(i + ':' + j);
    return out;
  }
  const UTAK = 'footway|pedestrian|path|living_street|residential|service|unclassified|tertiary|tertiary_link|secondary|secondary_link|primary|primary_link|steps|cycleway|track|corridor|elevator|road';
  const lekeres = k => { const [d, ny, e, kk] = cellaKeret(k);
    return `[out:json][timeout:40];(way["highway"~"^(${UTAK})$"](${d},${ny},${e},${kk});node["kerb"](${d},${ny},${e},${kk});node["barrier"="kerb"](${d},${ny},${e},${kk}););out geom qt;`; };
  // a cellaadat formátumának verziója (2: járdaszegélyekkel); régebbit újra letöltünk
  const VERZIO = 2;
  // járdaszegély (padka) büntetése méterben: a magas padkán át nehéz a babakocsi
  const PADKA = {raised: 60, regular: 60, yes: 45, normal: 60, rolled: 12, lowered: 0, flush: 0, no: 0};

  // babakocsis szorzó a hossz mellé (0 = nem használható)
  function koltseg(t) {
    const h = t.highway;
    if (t.foot === 'no' || t.foot === 'private') return 0;
    if (/^(private|no)$/.test(t.access || '') && !/^(yes|designated|permissive)$/.test(t.foot || '')) return 0;
    if (t.area === 'yes' && h !== 'pedestrian') return 0;
    let k = {footway: 1, pedestrian: 1, living_street: 1, corridor: 1, elevator: 1, cycleway: 1.1, residential: 1.1, service: 1.2, unclassified: 1.2, road: 1.3,
      tertiary: 1.25, tertiary_link: 1.25, secondary: 1.35, secondary_link: 1.35, primary: 1.45, primary_link: 1.45, path: 1.4, track: 1.8, steps: 1}[h] || 1.5;
    if (h === 'steps') k *= /^(yes|designated)$/.test(t['ramp:stroller'] || t['ramp:wheelchair'] || t.ramp || '') ? 3 : 30;
    if (/^(primary|secondary|tertiary)/.test(h) && t.sidewalk === 'no') k *= 2.5;
    const s = t.surface || '';
    if (/^(sett|cobblestone|unhewn_cobblestone|cobblestone:flattened|stepping_stones)$/.test(s)) k *= 1.8;
    else if (/^(gravel|fine_gravel|compacted|pebblestone|wood|woodchips|grass_paver)$/.test(s)) k *= 1.5;
    else if (/^(grass|dirt|ground|earth|sand|mud|unpaved|rock)$/.test(s)) k *= 3;
    else if (!s && (h === 'path' || h === 'track')) k *= 1.6;
    if (/^(bad|very_bad|horrible|very_horrible|impassable)$/.test(t.smoothness || '')) k *= 2;
    if (t.wheelchair === 'no') k *= 2;
    if (/^(yes|designated)$/.test(t['ramp:stroller'] || '') && h !== 'steps') k *= 0.95;
    const inc = parseFloat(String(t.incline || '').replace(',', '.'));
    if (Math.abs(inc) >= 8) k *= 1.6;
    return Math.round(k * 100) / 100;
  }
  // a névtelen utak fajtája (a mondatokhoz): j = járda, z = zebra, l = lépcső, g = gyalogút, o = ösvény, f = lift
  const fajta = t => t.highway === 'steps' ? 'l' : t.highway === 'elevator' ? 'f' : t.footway === 'crossing' ? 'z' : t.footway === 'sidewalk' ? 'j'
    : /^(footway|pedestrian)$/.test(t.highway) ? 'g' : /^(path|track)$/.test(t.highway) ? 'o' : '';

  // Overpass-válasz → tömör cella: {v, w: [[szorzó, név, fajta, [csúcs-id…], [lat*1e6, lng*1e6, …]], …], k: [[csúcs-id, büntetés m], …]}
  function tomorit(j) {
    const w = [], k = [];
    for (const e of j.elements || []) {
      if (e.type === 'node') {
        const t = e.tags || {}, b = PADKA[t.kerb] ?? (t.barrier === 'kerb' ? PADKA.yes : undefined);
        if (b) k.push([e.id, b]);
        continue;
      }
      if (e.type !== 'way' || !e.nodes || !e.geometry || e.nodes.length !== e.geometry.length) continue;
      const tg = e.tags || {}, kt = koltseg(tg); if (!kt) continue;
      const c = []; for (const g of e.geometry) c.push(Math.round(g.lat * 1e6), Math.round(g.lon * 1e6));
      w.push([kt, tg.name || '', fajta(tg), e.nodes, c]);
    }
    return {v: VERZIO, w, k};
  }

  const tav = (a1, o1, a2, o2) => { const k = Math.cos(a1 * Math.PI / 180); return Math.hypot(a1 - a2, (o1 - o2) * k) * 111320; };
  const irany = (a1, o1, a2, o2) => Math.atan2((o2 - o1) * Math.cos(a1 * Math.PI / 180), a2 - a1) * 180 / Math.PI;

  // gráf a cellákból (a cellahatáron átnyúló utak csúcsai az OSM-azonosító miatt összekapcsolódnak)
  function graf(cellaLista, kerul) {
    const idx = new Map(), lat = [], lng = [], adj = [], utak = [];
    const csucs = (id, a, o) => { let i = idx.get(id); if (i === undefined) { i = lat.length; idx.set(id, i); lat.push(a); lng.push(o); adj.push([]); } return i; };
    const latott = new Set(), padkak = [];
    for (const cella of cellaLista) for (const w of (Array.isArray(cella) ? cella : cella.w)) {
      const kulcs = w[3][0] + '-' + w[3][w[3].length - 1] + '-' + w[3].length; if (latott.has(kulcs)) continue; latott.add(kulcs);
      const ui = utak.length; utak.push({k: w[0], nev: w[1], f: w[2]});
      let elozo = -1;
      for (let n = 0; n < w[3].length; n++) {
        const i = csucs(w[3][n], w[4][2 * n] / 1e6, w[4][2 * n + 1] / 1e6);
        if (elozo >= 0 && elozo !== i) { const d = tav(lat[elozo], lng[elozo], lat[i], lng[i]); adj[elozo].push(i, d, ui); adj[i].push(elozo, d, ui); }
        elozo = i;
      }
    }
    for (const cella of cellaLista) if (!Array.isArray(cella)) padkak.push(...cella.k);
    const padka = new Float32Array(lat.length);
    for (const [id, b] of padkak) { const i = idx.get(id); if (i !== undefined) padka[i] = b; }
    // a „Nem járható” (kerul.r) és „Nehézkes” (kerul.y) jelölések közelében drágább
    const buntet = new Float32Array(lat.length).fill(1);
    for (const [pontok, szorzo] of [[kerul.y || [], 2], [kerul.r || [], 25]]) for (const p of pontok) {
      for (let i = 0; i < lat.length; i++) if (Math.abs(lat[i] - p[0]) < 0.0003 && Math.abs(lng[i] - p[1]) < 0.0005 && tav(lat[i], lng[i], p[0], p[1]) < 20) buntet[i] = Math.max(buntet[i], szorzo);
    }
    // összefüggő részek: a start és a cél csak érdemi méretű hálózatrészhez kapcsolódjon (ne egy elszigetelt útdarabhoz)
    const resz = new Int32Array(lat.length).fill(-1), meret = [];
    for (let s = 0; s < lat.length; s++) {
      if (resz[s] >= 0) continue;
      const v = [s]; let db = 0; resz[s] = meret.length;
      while (v.length) { const u = v.pop(); db++; const a = adj[u]; for (let q = 0; q < a.length; q += 3) if (resz[a[q]] < 0) { resz[a[q]] = meret.length; v.push(a[q]); } }
      meret.push(db);
    }
    return {lat, lng, adj, utak, buntet, padka, resz, meret};
  }
  function legkozelebbi(g, p) {
    const min = Math.min(200, Math.max(...g.meret, 0) / 2);
    let bi = -1, bd = Infinity;
    for (let i = 0; i < g.lat.length; i++) { if (!g.adj[i].length || g.meret[g.resz[i]] < min) continue; const d = tav(p[0], p[1], g.lat[i], g.lng[i]); if (d < bd) { bd = d; bi = i; } }
    return [bi, bd];
  }
  // A* bináris kupaccal
  function astar(g, s, c) {
    const n = g.lat.length, dist = new Float64Array(n).fill(Infinity), elo = new Int32Array(n).fill(-1), eloUt = new Int32Array(n).fill(-1), zart = new Uint8Array(n);
    const h = i => tav(g.lat[i], g.lng[i], g.lat[c], g.lng[c]);
    const kupac = [], kp = [];
    const be = (i, f) => { kupac.push(i); kp.push(f); let x = kupac.length - 1; while (x) { const p = (x - 1) >> 1; if (kp[p] <= kp[x]) break; [kupac[p], kupac[x]] = [kupac[x], kupac[p]]; [kp[p], kp[x]] = [kp[x], kp[p]]; x = p; } };
    const ki = () => { const top = kupac[0], uk = kupac.pop(), uf = kp.pop(); if (kupac.length) { kupac[0] = uk; kp[0] = uf; let x = 0;
      for (;;) { const l = 2 * x + 1, r = l + 1; let m = x; if (l < kupac.length && kp[l] < kp[m]) m = l; if (r < kupac.length && kp[r] < kp[m]) m = r; if (m === x) break;
        [kupac[m], kupac[x]] = [kupac[x], kupac[m]]; [kp[m], kp[x]] = [kp[x], kp[m]]; x = m; } } return top; };
    dist[s] = 0; be(s, h(s));
    while (kupac.length) {
      const u = ki(); if (zart[u]) continue; zart[u] = 1;
      if (u === c) break;
      const a = g.adj[u];
      for (let q = 0; q < a.length; q += 3) {
        const v = a[q]; if (zart[v]) continue;
        const nd = dist[u] + a[q + 1] * g.utak[a[q + 2]].k * Math.max(g.buntet[u], g.buntet[v]) + g.padka[v];
        if (nd < dist[v]) { dist[v] = nd; elo[v] = u; eloUt[v] = a[q + 2]; be(v, nd + h(v)); }
      }
    }
    if (!zart[c]) return null;
    const ut = []; for (let x = c; x !== -1; x = elo[x]) ut.push(x);
    ut.reverse();
    return {csucsok: ut, utak: ut.map(x => eloUt[x])};   // utak[i]: az i-edik csúcsba vezető út (0-nál -1)
  }

  // útvonal: pontok + fordulók (típus a Valhalla számozásával: 1 indulás, 4 cél, 8 egyenesen, 9/16 enyhén, 10/15 jobbra/balra, 11/14 élesen)
  function tervez(cellaLista, start, cel, kerul) {
    const g = graf(cellaLista, kerul);
    const [s, ds] = legkozelebbi(g, start), [c, dc] = legkozelebbi(g, cel);
    if (s < 0 || c < 0 || ds > 400 || dc > 400) return {hiba: 'nincsadat'};
    if (g.resz[s] !== g.resz[c]) return {hiba: 'nincsut'};
    const r = astar(g, s, c);
    if (!r) return {hiba: 'nincsut'};
    const pts = r.csucsok.map(i => [+g.lat[i].toFixed(6), +g.lng[i].toFixed(6)]);
    if (pts.length < 2) pts.push(pts[0].slice());
    const kum = [0]; for (let i = 1; i < pts.length; i++) kum.push(kum[i - 1] + tav(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
    // fordulók: ahol az út iránya jelentősen változik, vagy elágazásnál másik nevű utcára térünk.
    // Az irányt 20 m-es szakaszokon mérjük, és a 30 m-en belüli töréseket egy fordulóvá vonjuk össze
    // (a járda–zebra–járda váltások ne legyenek külön lépések).
    const vissza = (i, m) => { let a = i; while (a > 0 && kum[i] - kum[a] < m) a--; return a; };
    const elore = (i, m) => { let b = i; while (b < pts.length - 1 && kum[b] - kum[i] < m) b++; return b; };
    const fordul = (a, i, b) => { const d = irany(pts[i][0], pts[i][1], pts[b][0], pts[b][1]) - irany(pts[a][0], pts[a][1], pts[i][0], pts[i][1]); return ((d + 540) % 360) - 180; };
    const tipusa = d => { const ad = Math.abs(d); return ad < 25 ? 8 : ad < 55 ? (d > 0 ? 9 : 16) : ad < 140 ? (d > 0 ? 10 : 15) : (d > 0 ? 11 : 14); };
    const lep = [{type: 1, i: 0, ut: g.utak[r.utak[1]] || {}}];
    for (let i = 1; i < pts.length - 1; i++) {
      const u1 = g.utak[r.utak[i]], u2 = g.utak[r.utak[i + 1]];
      const d = fordul(vissza(i, 20), i, elore(i, 20)), ad = Math.abs(d);
      const elagazas = g.adj[r.csucsok[i]].length > 6;
      const ujNev = u2.nev && u1.nev !== u2.nev;
      if (!(ad > 45 || (elagazas && ujNev && ad > 20) || (u2.f === 'z' && u1.f !== 'z' && ad > 20) || (u2.f === 'l' && u1.f !== 'l') || (u2.f === 'f' && u1.f !== 'f'))) continue;
      const elozo = lep[lep.length - 1];
      if (elozo.type !== 1 && kum[i] - kum[elozo.i] < 30) {
        // összevonás az előzővel: az irányt az előző előttől a mostani utánig mérjük
        const dd = fordul(vissza(elozo.i, 20), elozo.i, elore(i, 20));
        elozo.type = tipusa(dd); if (u2.nev || !elozo.ut.nev) elozo.ut = u2;
        if (elozo.type === 8 && !elozo.ut.nev && elozo.ut.f !== 'z' && elozo.ut.f !== 'l') lep.pop();   // kiegyenlítették egymást
        continue;
      }
      const tip = tipusa(d);
      if (tip === 8 && !ujNev && u2.f !== 'z' && u2.f !== 'l' && u2.f !== 'f') continue;
      lep.push({type: tip, i, ut: u2});
    }
    lep.push({type: 4, i: pts.length - 1, ut: {}});
    lep.forEach((m, k) => { m.hossz = k < lep.length - 1 ? (kum[lep[k + 1].i] - kum[m.i]) / 1000 : 0; });
    return {pts, km: kum[kum.length - 1] / 1000, lepesek: lep};
  }
  return {cella, cellak, cellaKeret, lekeres, tomorit, tervez, tav, VERZIO};
})();
