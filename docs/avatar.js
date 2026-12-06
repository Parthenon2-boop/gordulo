/* Gördülünk – avatarok és a saját hely jelei a térképen.
   Avatar: 8 jegyű kód (36-os számrendszer), sorrendben: háttér, bőrszín, frizura, hajszín, kiegészítő, arckifejezés,
   szakáll, póló. A régi 6 jegyű kódok is érvényesek (szakáll nélkül, fehér pólóval); az új lehetőségek mindig a
   listák végére kerülnek, hogy a mentett avatarok ne változzanak.
   A profiles.avatar oszlopban tárolódik, így a hozzászólásoknál mások is látják. */
const AV = {
  hatter: ['#5b6cff', '#ff7a59', '#ffc857', '#3ccf91', '#ff6fa8', '#38bdf8', '#a78bfa', '#334155',
           '#fda4af', '#a3e635', '#94a3b8', '#c4b5fd', '#fdba74', '#5eead4', '#ef4444', '#f1e4cc'],
  bor: ['#ffe2c6', '#f3c79b', '#dba477', '#b07a4f', '#7c4a2d', '#4a2c1d', '#ffd6c8'],
  // 0 kopasz, 1 rövid, 2 hosszú, 3 göndör, 4 konty, 5 tüskés, 6 lófarok, 7 afro, 8 oldalválaszték,
  // 9 copfok, 10 gépi rövid, 11 frufru, 12 kétoldalt konty, 13 hullámos hosszú
  haj: 14,
  hajszin: ['#2a1d17', '#5c3a21', '#b5793e', '#e9c46a', '#c2413b', '#9aa0a6', '#e8e8e8', '#3b6fd8', '#22a06b', '#8b5cf6', '#f472b6', '#fb923c'],
  // 0 semmi, 1 szemüveg, 2 napszemüveg, 3 baseballsapka, 4 masni, 5 fejhallgató, 6 kötött sapka, 7 virág,
  // 8 korona, 9 cicafül, 10 hajpánt, 11 fülbevaló, 12 kerek szemüveg, 13 nyuszifül
  kieg: 14,
  // 0 mosoly, 1 nagy nevetés, 2 kacsintás, 3 meglepett, 4 nyelvöltés, 5 félmosoly, 6 szív szem, 7 csukott szem mosoly
  szaj: 8,
  // 0 nincs, 1 borosta, 2 bajusz, 3 kecskeszakáll, 4 teli szakáll
  szakall: 5,
  polo: ['#f8fafc', '#4f5bd5', '#ff7a59', '#ffc857', '#22a06b', '#ec4899', '#1f2937', '#0ea5e9', '#8b5cf6', '#dc2626']
};
const AV_DB = [AV.hatter.length, AV.bor.length, AV.haj, AV.hajszin.length, AV.kieg, AV.szaj, AV.szakall, AV.polo.length];
const avKod = k => {
  if (typeof k !== 'string' || !/^[0-9a-z]{6}([0-9a-z]{2})?$/.test(k)) return null;
  return AV_DB.map((n, i) => (i < k.length ? parseInt(k[i], 36) : 0) % n);
};
const avSzoveg = t => t.map(x => x.toString(36)).join('');
const avVeletlen = () => avSzoveg(AV_DB.map((n, i) => i === 6 ? (Math.random() < .7 ? 0 : 1 + Math.floor(Math.random() * (n - 1))) : Math.floor(Math.random() * n)));

// két szín keveréke (x = 0…1), az árnyékoláshoz és a fényekhez
const avKever = (a, b, x) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A = p(a), B = p(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * x).toString(16).padStart(2, '0')).join(''); };
// minden avatar saját azonosítókat kap a színátmenetekhez és a szűrőhöz: ha több avatar osztozna egy id-n, a böngésző
// az elsőt használja, és ha az rejtett (display:none) vagy eltűnt, a fej, a haj, a póló kitöltése üres marad
let avSorszam = 0;
function avatarSvg(kod, meret = 40) {
  const svg = avatarSvgNyers(kod, meret);
  if (!svg) return '';
  const u = '_' + (++avSorszam).toString(36);
  return svg.replace(/id="(av[a-z]+\d*)"/g, `id="$1${u}"`).replace(/url\(#(av[a-z]+\d*)\)/g, `url(#$1${u})`);
}
function avatarSvgNyers(kod, meret) {
  const t = avKod(kod);
  if (!t) return '';
  const [hb, bb, h, hs, k, sz, sk, po] = t, bor = AV.bor[bb], hc = AV.hajszin[hs], bg = AV.hatter[hb];
  const RIDS = '<path d="M19 28 C18 14 46 12 45 28 C40 21 29 20 19 28Z" fill="' + hc + '"/>';     // rövid haj eleje
  const HOSSZU = `<path d="M19 29 C17 13 47 13 45 29 C42 22 36 19 31 19 C26 20 22 24 19 29Z" fill="${hc}"/>`;
  const hatul = {
    2: `<path d="M17 29 C15 12 49 12 47 29 L50 50 C42 47 22 47 14 50Z" fill="${hc}"/>`,
    6: `<path d="M43 20 C55 19 57 35 51 45 C51 37 49 30 42 27Z" fill="${hc}"/><circle cx="45" cy="21.5" r="2" fill="#ff4f9a"/>`,
    7: `<circle cx="32" cy="24" r="19" fill="${hc}"/>`,
    9: `<g fill="${hc}"><path d="M17 24 C9 26 8 38 12 44 C13 37 16 32 19 29Z"/><path d="M47 24 C55 26 56 38 52 44 C51 37 48 32 45 29Z"/></g><circle cx="17.5" cy="26" r="2" fill="#ff4f9a"/><circle cx="46.5" cy="26" r="2" fill="#ff4f9a"/>`,
    12: `<g fill="${hc}"><circle cx="18" cy="15" r="6"/><circle cx="46" cy="15" r="6"/></g>`,
    13: `<path d="M17 28 C14 12 50 12 47 28 C49 33 47 37 50 41 C46 45 48 49 44 51 C36 49 28 49 20 51 C16 49 18 45 14 41 C17 37 15 33 17 28Z" fill="${hc}"/>`
  }[h] || '';
  const elol = [
    '', RIDS, HOSSZU,
    `<g fill="${hc}"><circle cx="20" cy="24" r="5"/><circle cx="25" cy="18" r="5.5"/><circle cx="32" cy="16" r="6"/><circle cx="39" cy="18" r="5.5"/><circle cx="44" cy="24" r="5"/></g>`,
    `<g fill="${hc}"><circle cx="32" cy="11" r="6"/>${RIDS}</g>`,
    `<path d="M19 27 L21 16 L25 21 L28 12 L32 19 L36 11 L39 20 L43 15 L45 27 C40 22 26 22 19 27Z" fill="${hc}"/>`,
    `<path d="M19 28 C18 15 46 13 45 28 C41 22 30 19 19 28Z" fill="${hc}"/>`,
    `<g fill="${hc}"><circle cx="21" cy="23" r="4.5"/><circle cx="26.5" cy="19.5" r="4.5"/><circle cx="32" cy="18.5" r="4.5"/><circle cx="37.5" cy="19.5" r="4.5"/><circle cx="43" cy="23" r="4.5"/></g>`,
    `<path d="M19 29 C17 15 45 12 45.5 27 C43 21 37 19 30.5 20.5 C27 21.5 22 24 19 29Z" fill="${hc}"/><path d="M30.5 16.5 Q31 19 30.5 20.5" stroke="#000" stroke-opacity=".25" stroke-width="1" fill="none"/>`,
    HOSSZU,
    `<path d="M19.5 27 C19.5 15 44.5 15 44.5 27 C40 22.5 24 22.5 19.5 27Z" fill="${hc}" opacity=".9"/>`,
    `<path d="M19 30 C17 14 47 14 45 30 C45 26 43 24 41 24 L39.5 27 L37 24 L34.5 27.5 L32 24 L29.5 27.5 L27 24 L24.5 27 L23 24 C21 24 19 26 19 30Z" fill="${hc}"/>`,
    RIDS, HOSSZU
  ][h];
  const hajF = x => x.split(`fill="${hc}"`).join(`fill="url(#avh${hs})"`);
  const irisz = ['#5b3a1e', '#3d6b8f', '#4f7a3a', '#6b4a2b'][(bb + hs) % 4];
  const ajak = avKever(bor, '#b8424f', .5), ajakS = avKever(bor, '#5a1f1a', .7);
  const SZEM1 = x => `<ellipse cx="${x}" cy="31" rx="2.75" ry="2" fill="#fff"/><circle cx="${x}" cy="31.1" r="1.6" fill="${irisz}"/><circle cx="${x}" cy="31.1" r=".8" fill="#141414"/><circle cx="${x + .6}" cy="30.4" r=".5" fill="#fff"/><path d="M${x - 3} 30.7 Q${x} 28.2 ${x + 3} 30.7" stroke="#1f2430" stroke-width="1" fill="none" stroke-linecap="round"/>`;
  const CSUKOTT = x => `<path d="M${x - 2.6} 31.3 Q${x} 33.2 ${x + 2.6} 31.3" stroke="#1f2430" stroke-width="1.3" fill="none" stroke-linecap="round"/>`;
  const szem = sz === 2
    ? SZEM1(27) + CSUKOTT(37)
    : sz === 6
      ? '<g fill="#e8264d"><path d="M27 34 C23.5 31.5 23.8 28.8 25.6 28.5 C26.4 28.4 27 29 27 29.6 C27 29 27.6 28.4 28.4 28.5 C30.2 28.8 30.5 31.5 27 34Z"/><path d="M37 34 C33.5 31.5 33.8 28.8 35.6 28.5 C36.4 28.4 37 29 37 29.6 C37 29 37.6 28.4 38.4 28.5 C40.2 28.8 40.5 31.5 37 34Z"/></g>'
      : sz === 7
        ? `<path d="M24.5 31.6 Q27 29.2 29.5 31.6 M34.5 31.6 Q37 29.2 39.5 31.6" stroke="#1f2430" stroke-width="1.5" fill="none" stroke-linecap="round"/>`
        : SZEM1(27) + SZEM1(37);
  const ALSO = `<path d="M30.2 40.3 Q32 41.1 33.8 40.3" stroke="${ajak}" stroke-width="1.3" fill="none" stroke-linecap="round" opacity=".7"/>`;
  const MOSOLY = `<path d="M27.6 37.5 Q32 41.2 36.4 37.5" stroke="${ajakS}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` + ALSO;
  const NYITOTT = `<path d="M26.6 36.6 Q32 44.2 37.4 36.6 Q32 38 26.6 36.6Z" fill="#6e2420" stroke="${ajak}" stroke-width="1"/><path d="M28.6 37.4 Q32 38.4 35.4 37.4 L35 38.6 Q32 39.4 29 38.6Z" fill="#fff"/>`;
  const szaj = [
    MOSOLY,
    NYITOTT + `<path d="M29.8 41.4 Q32 42.6 34.2 41.4" stroke="#ff8a8a" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".8"/>`,
    `<path d="M28 37.6 Q32.5 40.8 36.5 37.1" stroke="${ajakS}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` + ALSO,
    `<ellipse cx="32" cy="38.6" rx="2.1" ry="2.5" fill="#6e2420" stroke="${ajak}" stroke-width="1"/>`,
    `<path d="M30 38.8 Q32 44.5 34 38.8Z" fill="#ff6b8b"/><path d="M27.6 37.5 Q32 41 36.4 37.5" stroke="${ajakS}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    `<path d="M28 38.7 Q33 39.6 37.2 36.5" stroke="${ajakS}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    NYITOTT,
    MOSOLY
  ][sz];
  const BAJUSZ = `<path d="M26 36.2 C28.5 34 31 35 32 36 C33 35 35.5 34 38 36.2 C36 37.6 33.5 37.4 32 36.8 C30.5 37.4 28 37.6 26 36.2Z" fill="${hc}"/>`;
  const szakall = [
    '',
    `<path d="M20 34 C21 44 26 46 32 46 C38 46 43 44 44 34 C41 41 36 43 32 43 C28 43 23 41 20 34Z" fill="${hc}" opacity=".35"/>`,
    BAJUSZ,
    BAJUSZ + `<path d="M28.5 41.2 Q32 47 35.5 41.2 Q32 42.8 28.5 41.2Z" fill="${hc}"/>`,
    `<path d="M19.5 31 C19 42 25 47.5 32 47.5 C39 47.5 45 42 44.5 31 C43 37 39 40.5 32 40.5 C25 40.5 21 37 19.5 31Z" fill="${hc}"/>` + BAJUSZ
  ][sk];
  const sapka = hb === 1 ? ['#1d2bd8', '#121a8a'] : ['#ff5a1f', '#c63f0e'];
  const SZEMUVEG = '<g fill="none" stroke="#222" stroke-width="1.6"><circle cx="27" cy="31" r="4.4"/><circle cx="37" cy="31" r="4.4"/><path d="M31.4 31 H32.6 M22.6 30 L19.5 29 M41.4 30 L44.5 29"/></g>';
  const kieg = [
    '', SZEMUVEG,
    '<g fill="#111"><rect x="21.5" y="27.5" width="10" height="6.5" rx="3"/><rect x="32.5" y="27.5" width="10" height="6.5" rx="3"/></g><path d="M31.5 30 H32.5" stroke="#111" stroke-width="1.6"/>',
    `<path d="M18 25 C18 12 46 12 46 25 Z" fill="${sapka[0]}"/><path d="M30 24.2 C38 22.5 47 23 53 25.5 C47 27 38 26.6 30 26.2Z" fill="${sapka[1]}"/><circle cx="32" cy="13.4" r="1.6" fill="#fff" opacity=".7"/>`,
    '<g fill="#ff4f9a"><path d="M43 19 L49 15.5 L49 22.5Z"/><path d="M43 19 L37 15.5 L37 22.5Z"/><circle cx="43" cy="19" r="2"/></g>',
    `<path d="M17.5 31 C17.5 9 46.5 9 46.5 31" stroke="#2d3436" stroke-width="3" fill="none"/><rect x="13.5" y="26" width="7" height="11" rx="3.5" fill="${sapka[0]}"/><rect x="43.5" y="26" width="7" height="11" rx="3.5" fill="${sapka[0]}"/>`,
    `<path d="M18 24 C18 9 46 9 46 24Z" fill="${sapka[0]}"/><rect x="17" y="20.5" width="30" height="6" rx="3" fill="${sapka[1]}"/><circle cx="32" cy="8.5" r="3.6" fill="${sapka[0]}"/><path d="M24 12 V20 M32 10 V20 M40 12 V20" stroke="${sapka[1]}" stroke-width="1.2" opacity=".6"/>`,
    '<g transform="translate(42 18)"><g fill="#ff7eb6"><circle cx="0" cy="-3" r="2.6"/><circle cx="2.9" cy="-.9" r="2.6"/><circle cx="1.8" cy="2.4" r="2.6"/><circle cx="-1.8" cy="2.4" r="2.6"/><circle cx="-2.9" cy="-.9" r="2.6"/></g><circle r="1.9" fill="#ffd23f"/></g>',
    '<path d="M21 19 L22.5 8.5 L27.5 14 L32 6 L36.5 14 L41.5 8.5 L43 19Z" fill="#ffc83d" stroke="#d49b00" stroke-width="1"/><circle cx="32" cy="14.5" r="1.6" fill="#e84393"/><circle cx="25.5" cy="16" r="1.2" fill="#00a8cc"/><circle cx="38.5" cy="16" r="1.2" fill="#00a8cc"/>',
    `<g fill="${hc}"><path d="M18 22 L19 8 L28 16Z"/><path d="M46 22 L45 8 L36 16Z"/></g><g fill="#ffb3c7"><path d="M20 19 L20.6 11.5 L25.5 16Z"/><path d="M44 19 L43.4 11.5 L38.5 16Z"/></g>`,
    `<path d="M18.5 24 C20 13 44 13 45.5 24" stroke="${sapka[0]}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
    '<g fill="#ffc83d"><circle cx="19.5" cy="37" r="1.7"/><circle cx="44.5" cy="37" r="1.7"/></g>',
    '<g fill="none" stroke="#b07a2a" stroke-width="1.5"><circle cx="27" cy="31" r="4"/><circle cx="37" cy="31" r="4"/><path d="M31 31 Q32 30 33 31"/></g>',
    '<g fill="#fff" stroke="#e0d6d6" stroke-width="1"><ellipse cx="25" cy="7" rx="3.6" ry="10"/><ellipse cx="39" cy="7" rx="3.6" ry="10"/></g><g fill="#ffb3c7"><ellipse cx="25" cy="8" rx="1.6" ry="7"/><ellipse cx="39" cy="8" rx="1.6" ry="7"/></g>'
  ][k];
  const pc = AV.polo[po], dy = sz === 3 ? -1.4 : 0;
  const szoszin = h === 0 && hs > 4 ? '#5c3a21' : avKever(hc, '#000000', .15);
  const szemold = `<path d="M23.9 ${27.1 + dy} Q26.8 ${25 + dy} 29.8 ${26.4 + dy} L29.7 ${27.2 + dy} Q26.8 ${26.2 + dy} 24.1 ${27.7 + dy}Z M34.2 ${26.4 + dy} Q37.2 ${25 + dy} 40.1 ${27.1 + dy} L39.9 ${27.7 + dy} Q37.2 ${26.2 + dy} 34.3 ${27.2 + dy}Z" fill="${szoszin}" stroke="${szoszin}" stroke-width=".6" stroke-linejoin="round"/>`;
  const FEJ = 'M19.4 29.5 C19.4 19.5 25 15.8 32 15.8 C39 15.8 44.6 19.5 44.6 29.5 C44.6 38.6 39.4 45.4 32 45.4 C24.6 45.4 19.4 38.6 19.4 29.5Z';
  const arny = avKever(bor, '#3b1d10', .28);
  return `<svg class="avatar" width="${meret}" height="${meret}" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="avk${meret}"><circle cx="32" cy="32" r="32"/></clipPath>
<radialGradient id="avfeny" cx=".28" cy=".18" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".7" stop-color="#fff" stop-opacity=".08"/></radialGradient>
<radialGradient id="avb${bb}" cx=".42" cy=".36" r=".72"><stop offset="0" stop-color="${avKever(bor, '#ffffff', .22)}"/><stop offset=".62" stop-color="${bor}"/><stop offset="1" stop-color="${arny}"/></radialGradient>
<linearGradient id="avh${hs}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${avKever(hc, '#ffffff', .2)}"/><stop offset=".55" stop-color="${hc}"/><stop offset="1" stop-color="${avKever(hc, '#000000', .3)}"/></linearGradient>
<linearGradient id="avp${po}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${avKever(pc, '#ffffff', .12)}"/><stop offset="1" stop-color="${avKever(pc, '#000000', .25)}"/></linearGradient>
<filter id="avmatrica" x="-15%" y="-15%" width="130%" height="130%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="v"/><feFlood flood-color="#fff"/><feComposite in2="v" operator="in" result="kontur"/><feGaussianBlur in="v" stdDeviation="1.4"/><feOffset dy="1.3"/><feComponentTransfer result="arnyek"><feFuncA type="linear" slope=".4"/></feComponentTransfer><feMerge><feMergeNode in="arnyek"/><feMergeNode in="kontur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<g clip-path="url(#avk${meret})"><rect width="64" height="64" fill="${bg}"/><rect width="64" height="64" fill="url(#avfeny)"/>
<g filter="url(#avmatrica)">${hajF(hatul)}
<path d="M10 66 C11 53.5 20 48.6 32 48.6 C44 48.6 53 53.5 54 66Z" fill="url(#avp${po})"/>
<path d="M19 60 Q20.5 55.5 23 54 M45 60 Q43.5 55.5 41 54" stroke="#000" stroke-opacity=".12" stroke-width="1.2" fill="none" stroke-linecap="round"/>
<path d="M27.6 40 H36.4 V48 C36.4 51.4 27.6 51.4 27.6 48Z" fill="${bor}"/><path d="M27.6 41.6 Q32 47 36.4 41.6 V45.2 Q32 48.6 27.6 45.2Z" fill="${arny}" opacity=".55"/>
<path d="M25.4 49 Q32 54.6 38.6 49" stroke="#000" stroke-opacity=".15" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<ellipse cx="19.9" cy="31.6" rx="2.6" ry="3.4" fill="${bor}"/><ellipse cx="44.1" cy="31.6" rx="2.6" ry="3.4" fill="${bor}"/>
<path d="M20.4 30 Q19.2 31.6 20.4 33.4 M43.6 30 Q44.8 31.6 43.6 33.4" stroke="${arny}" stroke-width="1" fill="none" stroke-linecap="round"/>
<path d="${FEJ}" fill="url(#avb${bb})"/>
<circle cx="24.2" cy="36" r="2.6" fill="#ff6b6b" opacity=".16"/><circle cx="39.8" cy="36" r="2.6" fill="#ff6b6b" opacity=".16"/>
${szakall}${hajF(elol)}${szem}${szemold}
<path d="M32.4 29.6 Q33.6 33.4 33.1 34.4" stroke="${arny}" stroke-width="1" fill="none" stroke-linecap="round" opacity=".8"/><path d="M30.4 34.6 Q31.2 35.4 32 35 Q32.8 35.4 33.6 34.6" stroke="${arny}" stroke-width=".9" fill="none" stroke-linecap="round"/><ellipse cx="31.6" cy="32.6" rx=".7" ry="1.3" fill="#fff" opacity=".25"/>
${szaj}${kieg}</g></g></svg>`;
}

/* ---------- a saját hely jele a térképen (navigációkor és a „Hol vagyok?” gombnál) ---------- */
// animált jelek: a mozgó részek osztályt kapnak (kerek, rug, lang, lebeg, pislog, ring…), a mozgás a stilus.css-ben van.
// a nyíl az iránnyal együtt fordul; a többi jel áll, körülötte egy kis nyíl mutatja az irányt
const KEREK = (x, y, r) => `<g class="kerek"><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#16202a" stroke-width="2.3"/><path d="M${x - r + 1.2} ${y} H${x + r - 1.2} M${x} ${y - r + 1.2} V${y + r - 1.2}" stroke="#16202a" stroke-width="1.1"/><circle cx="${x}" cy="${y}" r="1.1" fill="#16202a"/></g>`;
const KOCSI = dy => `<g class="rug"><path d="M7 ${18 + dy} H31 C31 ${25 + dy} 26 ${28 + dy} 19 ${28 + dy} H13 C9 ${28 + dy} 7 ${24 + dy} 7 ${18 + dy}Z" fill="#4f5bd5"/><path d="M7.5 ${17 + dy} A12 12 0 0 1 20 ${5 + dy} L19 ${17 + dy}Z" fill="#1f2937"/><rect x="6.5" y="${16.6 + dy}" width="25" height="2.4" rx="1.2" fill="#8e97ff"/><path d="M31 ${18 + dy} L35 ${9 + dy} Q36 ${7.5 + dy} 38 ${7.5 + dy}" stroke="#1f2937" stroke-width="2.2" fill="none" stroke-linecap="round"/></g>`;
const JELEK = {
  nyil: {nev: 'Nyíl', svg: '<svg class="jelk" viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="18" fill="#1d6bff" stroke="#fff" stroke-width="3"/><path class="lebeg" d="M20 8 L29 29 L20 24.5 L11 29Z" fill="#fff"/></svg>'},
  baba: {nev: 'Babakocsi', svg: `<svg class="jelk" viewBox="0 0 40 40" width="100%" height="100%">${KOCSI(0)}${KEREK(12, 32, 4.2)}${KEREK(27, 32, 4.2)}</svg>`},
  langolo: {nev: 'Lángoló babakocsi', svg: `<svg class="jelk" viewBox="0 0 40 40" width="100%" height="100%"><g class="lang"><g transform="matrix(-1 0 0 1 40 0)"><path d="M1 29 C4 26 7 28 10 25 C9 29 11 30 14 30 C10 32 9 34 12 36 C7 36 4 33 1 29Z M16 29 C19 26 22 28 25 25 C24 29 26 30 29 30 C25 32 24 34 27 36 C22 36 19 33 16 29Z" fill="#ff5a1f"/><path d="M4 30 C6 29 8 30 10 28.5 C9.5 31 11 32 12.5 32.5 C9 33 7 32.5 4 30Z M19 30 C21 29 23 30 25 28.5 C24.5 31 26 32 27.5 32.5 C24 33 22 32.5 19 30Z" fill="#ffd23f"/></g></g>${KOCSI(-3)}${KEREK(13, 29, 3.8)}${KEREK(28, 29, 3.8)}<path class="csik" d="M33 19 H39 M34 23 H38" stroke="#ff5a1f" stroke-width="1.8" stroke-linecap="round"/></svg>`},
  raketa: {nev: 'Rakéta', svg: '<svg class="jelk" viewBox="0 0 40 40" width="100%" height="100%"><g class="lebeg"><path class="lang2" d="M15 27 C15 32 18 35 20 39 C22 35 25 32 25 27Z" fill="#ff5a1f"/><path class="lang2" d="M17.5 27 C17.5 30 19 32 20 34 C21 32 22.5 30 22.5 27Z" fill="#ffd23f"/><path d="M20 2 C28 8 30 18 27 28 H13 C10 18 12 8 20 2Z" fill="#eef0ff" stroke="#1f2937" stroke-width="1.6"/><circle cx="20" cy="15" r="4" fill="#38bdf8" stroke="#1f2937" stroke-width="1.6"/><circle cx="18.8" cy="13.8" r="1.1" fill="#fff" opacity=".8"/><path d="M13 21 L6 29 L13 28Z M27 21 L34 29 L27 28Z" fill="#ef4444"/></g></svg>'},
  maci: {nev: 'Maci', svg: '<svg class="jelk" viewBox="0 0 40 40" width="100%" height="100%"><g class="biccent"><circle cx="9" cy="10" r="6" fill="#a86b3c"/><circle cx="31" cy="10" r="6" fill="#a86b3c"/><circle cx="9" cy="10" r="3" fill="#e8b98a"/><circle cx="31" cy="10" r="3" fill="#e8b98a"/><circle cx="20" cy="22" r="15" fill="#c68642"/><ellipse cx="20" cy="27" rx="7.5" ry="6" fill="#f1d2b0"/><g class="pislog"><circle cx="14.5" cy="19" r="2" fill="#2b1b10"/><circle cx="25.5" cy="19" r="2" fill="#2b1b10"/></g><ellipse cx="20" cy="24.5" rx="2.6" ry="2" fill="#2b1b10"/><path d="M17 28.5 Q20 31 23 28.5" stroke="#2b1b10" stroke-width="1.5" fill="none" stroke-linecap="round"/></g></svg>'},
  kacsa: {nev: 'Gumikacsa', svg: '<svg class="jelk" viewBox="0 0 40 40" width="100%" height="100%"><path class="hullam" d="M2 37 Q6 34.5 10 37 T18 37 T26 37 T34 37 T40 37" stroke="#38bdf8" stroke-width="2" fill="none" stroke-linecap="round"/><g class="ring"><path d="M4 24 C4 19 9 18 14 20 C17 21 22 21 24 19 C30 21 35 24 34 30 C33 35 26 37 18 37 C9 37 4 32 4 24Z" fill="#ffd23f" stroke="#c99a00" stroke-width="1.2"/><circle cx="23" cy="13" r="9" fill="#ffd23f" stroke="#c99a00" stroke-width="1.2"/><path d="M30 13 C35 12 38 14 38 15.5 C36 17 33 17.5 29.5 16.5Z" fill="#ff7a1a"/><g class="pislog"><circle cx="25.5" cy="11" r="1.8" fill="#16202a"/></g><circle cx="26" cy="10.4" r=".6" fill="#fff"/><path d="M11 26 C14 30 20 30 23 27" stroke="#c99a00" stroke-width="1.4" fill="none" stroke-linecap="round"/></g></svg>'}
};
let jelNev = 'nyil';
try { const j = localStorage.getItem('gordulo-jel'); if (JELEK[j] || j === 'avatar') jelNev = j; } catch (e) {}
function jelBeallit(n) { jelNev = n; try { localStorage.setItem('gordulo-jel', n); } catch (e) {} }
// a jel képe: a választott jel, vagy a saját avatar (ha van)
function jelKep(nev, avatarKod) {
  if (nev === 'avatar' && avKod(avatarKod)) return avatarSvg(avatarKod, 40).replace('width="40" height="40"', 'width="100%" height="100%"');
  return (JELEK[nev] || JELEK.nyil).svg;
}
const jelNyil = nev => (nev === 'nyil' || !JELEK[nev]) && nev !== 'avatar';
// Leaflet-ikon a saját helyhez; irany: fok (észak = 0) vagy null
function jelIkon(nev, avatarKod, irany) {
  const van = irany != null && !isNaN(irany);
  const kep = jelKep(nev, avatarKod);
  const html = jelNyil(nev)
    ? `<div class="sajatjel nyil" style="transform:rotate(${van ? irany : 0}deg)">${kep}</div>`
    : `<div class="sajatjel">${van ? `<div class="sajatirany" style="transform:rotate(${irany}deg)"><i></i></div>` : ''}<div class="sajatkep${nev === 'avatar' ? ' av' : ''}">${kep}</div></div>`;
  return L.divIcon({className: 'sajatjelw', iconSize: [62, 62], iconAnchor: [31, 31], html});
}
// a jel frissítése helyváltozáskor: ha ugyanaz a jel, csak az irányt forgatjuk (így az animáció nem indul újra)
function jelFrissit(marker, nev, avatarKod, irany) {
  const kulcs = nev + '|' + (nev === 'avatar' ? avatarKod : ''), el = marker.getElement && marker.getElement();
  const van = irany != null && !isNaN(irany);
  if (el && marker._jelKulcs === kulcs) {
    if (jelNyil(nev)) { const n = el.querySelector('.sajatjel.nyil'); if (n) { if (van) n.style.transform = `rotate(${irany}deg)`; return; } }
    else {
      const ir = el.querySelector('.sajatirany');
      if (ir && van) { ir.style.transform = `rotate(${irany}deg)`; return; }
      if (!ir && !van) return;
    }
  }
  marker.setIcon(jelIkon(nev, avatarKod, irany)); marker._jelKulcs = kulcs;
}
