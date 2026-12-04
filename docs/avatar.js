/* Gördülünk – avatarok és a saját hely jelei a térképen.
   Avatar: 6 jegyű kód (36-os számrendszer), sorrendben: háttér, bőrszín, haj, hajszín, kiegészítő, száj.
   A profiles.avatar oszlopban tárolódik, így a hozzászólásoknál mások is látják. */
const AV = {
  hatter: ['#1d2bd8', '#ff5a1f', '#ffd23f', '#1f9d55', '#e84393', '#00a8cc', '#7a5cff', '#2d3436'],
  bor: ['#ffe0bd', '#f1c27d', '#d9a066', '#a86b3c', '#6b3f22'],
  haj: 6,      // 0 kopasz, 1 rövid, 2 hosszú, 3 göndör, 4 konty, 5 tüskés
  hajszin: ['#2b1b10', '#6b3e1e', '#c68642', '#f2d16b', '#d1495b', '#9aa0a6'],
  kieg: 5,     // 0 semmi, 1 szemüveg, 2 napszemüveg, 3 baseballsapka, 4 masni
  szaj: 4      // 0 mosoly, 1 nagy nevetés, 2 kacsintás, 3 meglepett
};
const AV_DB = [AV.hatter.length, AV.bor.length, AV.haj, AV.hajszin.length, AV.kieg, AV.szaj];
const avKod = k => typeof k === 'string' && /^[0-9a-z]{6}$/.test(k) ? [...k].map((c, i) => parseInt(c, 36) % AV_DB[i]) : null;
const avSzoveg = t => t.map(x => x.toString(36)).join('');
const avVeletlen = () => avSzoveg(AV_DB.map(n => Math.floor(Math.random() * n)));

function avatarSvg(kod, meret = 40) {
  const t = avKod(kod);
  if (!t) return '';
  const [hb, bb, h, hs, k, sz] = t, bor = AV.bor[bb], hc = AV.hajszin[hs], bg = AV.hatter[hb];
  const hatul = h === 2 ? `<path d="M17 29 C15 12 49 12 47 29 L50 50 C42 47 22 47 14 50Z" fill="${hc}"/>` : '';
  const elol = [
    '',
    `<path d="M19 28 C18 14 46 12 45 28 C40 21 29 20 19 28Z" fill="${hc}"/>`,
    `<path d="M19 29 C17 13 47 13 45 29 C42 22 36 19 31 19 C26 20 22 24 19 29Z" fill="${hc}"/>`,
    `<g fill="${hc}"><circle cx="20" cy="24" r="5"/><circle cx="25" cy="18" r="5.5"/><circle cx="32" cy="16" r="6"/><circle cx="39" cy="18" r="5.5"/><circle cx="44" cy="24" r="5"/></g>`,
    `<g fill="${hc}"><circle cx="32" cy="11" r="6"/><path d="M19 28 C18 14 46 12 45 28 C40 21 29 20 19 28Z"/></g>`,
    `<path d="M19 27 L21 16 L25 21 L28 12 L32 19 L36 11 L39 20 L43 15 L45 27 C40 22 26 22 19 27Z" fill="${hc}"/>`
  ][h];
  const szem = sz === 2
    ? '<circle cx="27" cy="31" r="1.9" fill="#222"/><path d="M34.5 31.5 Q37 29.5 39.5 31.5" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    : '<circle cx="27" cy="31" r="1.9" fill="#222"/><circle cx="37" cy="31" r="1.9" fill="#222"/>';
  const szaj = [
    '<path d="M27.5 37.5 Q32 41.5 36.5 37.5" stroke="#5a2a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    '<path d="M26.5 36.5 Q32 44 37.5 36.5Z" fill="#7a2a1e"/><path d="M28.5 37.2 H35.5" stroke="#fff" stroke-width="1.4"/>',
    '<path d="M28 37.5 Q32.5 41 36.5 37" stroke="#5a2a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    '<ellipse cx="32" cy="38.5" rx="2.2" ry="2.6" fill="#7a2a1e"/>'
  ][sz];
  const kieg = [
    '',
    '<g fill="none" stroke="#222" stroke-width="1.6"><circle cx="27" cy="31" r="4.4"/><circle cx="37" cy="31" r="4.4"/><path d="M31.4 31 H32.6 M22.6 30 L19.5 29 M41.4 30 L44.5 29"/></g>',
    '<g fill="#111"><rect x="21.5" y="27.5" width="10" height="6.5" rx="3"/><rect x="32.5" y="27.5" width="10" height="6.5" rx="3"/></g><path d="M31.5 30 H32.5" stroke="#111" stroke-width="1.6"/>',
    `<path d="M18 25 C18 12 46 12 46 25 Z" fill="${hb === 1 ? '#1d2bd8' : '#ff5a1f'}"/><path d="M30 24.2 C38 22.5 47 23 53 25.5 C47 27 38 26.6 30 26.2Z" fill="${hb === 1 ? '#121a8a' : '#c63f0e'}"/><circle cx="32" cy="13.4" r="1.6" fill="#fff" opacity=".7"/>`,
    '<g fill="#ff4f9a"><path d="M43 19 L49 15.5 L49 22.5Z"/><path d="M43 19 L37 15.5 L37 22.5Z"/><circle cx="43" cy="19" r="2"/></g>'
  ][k];
  return `<svg class="avatar" width="${meret}" height="${meret}" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="avk${meret}"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#avk${meret})">
<rect width="64" height="64" fill="${bg}"/>${hatul}
<path d="M9 66 C11 51 21 47 32 47 C43 47 53 51 55 66Z" fill="#fff" opacity=".88"/><rect x="28" y="41" width="8" height="8" rx="3" fill="${bor}"/>
<circle cx="19.5" cy="32" r="3.2" fill="${bor}"/><circle cx="44.5" cy="32" r="3.2" fill="${bor}"/>
<ellipse cx="32" cy="30.5" rx="13" ry="14.5" fill="${bor}"/>
<circle cx="23.5" cy="36" r="2.4" fill="#ff7d7d" opacity=".35"/><circle cx="40.5" cy="36" r="2.4" fill="#ff7d7d" opacity=".35"/>
${elol}${szem}${szaj}${kieg}</g></svg>`;
}

/* ---------- a saját hely jele a térképen (navigációkor és a „Hol vagyok?” gombnál) ---------- */
// a nyíl az iránnyal együtt fordul; a többi jel áll, körülötte egy kis nyíl mutatja az irányt
const JELEK = {
  nyil: {nev: 'Nyíl', svg: '<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="18" fill="#1d6bff" stroke="#fff" stroke-width="3"/><path d="M20 8 L29 29 L20 24.5 L11 29Z" fill="#fff"/></svg>'},
  baba: {nev: 'Babakocsi', svg: '<svg viewBox="0 0 40 40" width="100%" height="100%"><path d="M7 18 H31 C31 25 26 28 19 28 H13 C9 28 7 24 7 18Z" fill="#1d2bd8"/><path d="M7.5 17 A12 12 0 0 1 20 5 L19 17Z" fill="#16202a"/><path d="M31 18 L35 9 Q36 7.5 38 7.5" stroke="#16202a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="12" cy="32" r="4" fill="#fff" stroke="#16202a" stroke-width="2.4"/><circle cx="27" cy="32" r="4" fill="#fff" stroke="#16202a" stroke-width="2.4"/></svg>'},
  langolo: {nev: 'Lángoló babakocsi', svg: '<svg viewBox="0 0 40 40" width="100%" height="100%"><path d="M2 30 C5 27 8 29 11 26 C10 30 12 31 15 31 C11 33 10 35 13 37 C8 37 5 34 2 30Z M17 30 C20 27 23 29 26 26 C25 30 27 31 30 31 C26 33 25 35 28 37 C23 37 20 34 17 30Z" fill="#ff5a1f"/><path d="M5 31 C7 30 9 31 11 29.5 C10.5 32 12 33 13.5 33.5 C10 34 8 33.5 5 31Z M20 31 C22 30 24 31 26 29.5 C25.5 32 27 33 28.5 33.5 C25 34 23 33.5 20 31Z" fill="#ffd23f"/><path d="M8 15 H32 C32 22 27 25 20 25 H14 C10 25 8 21 8 15Z" fill="#1d2bd8"/><path d="M8.5 14 A12 12 0 0 1 21 2.5 L20 14Z" fill="#16202a"/><path d="M32 15 L36 7 Q37 5.5 39 5.5" stroke="#16202a" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="13" cy="29" r="3.6" fill="#fff" stroke="#16202a" stroke-width="2.2"/><circle cx="28" cy="29" r="3.6" fill="#fff" stroke="#16202a" stroke-width="2.2"/><path d="M33 20 H39 M34 24 H38" stroke="#ff5a1f" stroke-width="1.8" stroke-linecap="round"/></svg>'},
  raketa: {nev: 'Rakéta', svg: '<svg viewBox="0 0 40 40" width="100%" height="100%"><path d="M20 2 C28 8 30 18 27 28 H13 C10 18 12 8 20 2Z" fill="#eef0ff" stroke="#16202a" stroke-width="1.6"/><circle cx="20" cy="15" r="4" fill="#00a8cc" stroke="#16202a" stroke-width="1.6"/><path d="M13 21 L6 29 L13 28Z M27 21 L34 29 L27 28Z" fill="#d93a2b"/><path d="M15 28 C15 33 18 36 20 39 C22 36 25 33 25 28Z" fill="#ff5a1f"/><path d="M17.5 28 C17.5 31 19 33 20 35 C21 33 22.5 31 22.5 28Z" fill="#ffd23f"/></svg>'},
  maci: {nev: 'Maci', svg: '<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="9" cy="10" r="6" fill="#a86b3c"/><circle cx="31" cy="10" r="6" fill="#a86b3c"/><circle cx="9" cy="10" r="3" fill="#e8b98a"/><circle cx="31" cy="10" r="3" fill="#e8b98a"/><circle cx="20" cy="22" r="15" fill="#c68642"/><ellipse cx="20" cy="27" rx="7.5" ry="6" fill="#f1d2b0"/><circle cx="14.5" cy="19" r="2" fill="#2b1b10"/><circle cx="25.5" cy="19" r="2" fill="#2b1b10"/><ellipse cx="20" cy="24.5" rx="2.6" ry="2" fill="#2b1b10"/><path d="M17 28.5 Q20 31 23 28.5" stroke="#2b1b10" stroke-width="1.5" fill="none" stroke-linecap="round"/></svg>'},
  kacsa: {nev: 'Gumikacsa', svg: '<svg viewBox="0 0 40 40" width="100%" height="100%"><path d="M4 24 C4 19 9 18 14 20 C17 21 22 21 24 19 C30 21 35 24 34 30 C33 35 26 37 18 37 C9 37 4 32 4 24Z" fill="#ffd23f" stroke="#c99a00" stroke-width="1.2"/><circle cx="23" cy="13" r="9" fill="#ffd23f" stroke="#c99a00" stroke-width="1.2"/><path d="M30 13 C35 12 38 14 38 15.5 C36 17 33 17.5 29.5 16.5Z" fill="#ff7a1a"/><circle cx="25.5" cy="11" r="1.8" fill="#16202a"/><circle cx="26" cy="10.4" r=".6" fill="#fff"/><path d="M11 26 C14 30 20 30 23 27" stroke="#c99a00" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>'}
};
let jelNev = 'nyil';
try { const j = localStorage.getItem('gordulo-jel'); if (JELEK[j] || j === 'avatar') jelNev = j; } catch (e) {}
function jelBeallit(n) { jelNev = n; try { localStorage.setItem('gordulo-jel', n); } catch (e) {} }
// a jel képe: a választott jel, vagy a saját avatar (ha van)
function jelKep(nev, avatarKod) {
  if (nev === 'avatar' && avKod(avatarKod)) return avatarSvg(avatarKod, 40).replace('width="40" height="40"', 'width="100%" height="100%"');
  return (JELEK[nev] || JELEK.nyil).svg;
}
// Leaflet-ikon a saját helyhez; irany: fok (észak = 0) vagy null
function jelIkon(nev, avatarKod, irany) {
  const van = irany != null && !isNaN(irany);
  const kep = jelKep(nev, avatarKod), nyil = (nev === 'nyil' || !JELEK[nev]) && nev !== 'avatar';
  const html = nyil
    ? `<div class="sajatjel nyil" style="transform:rotate(${van ? irany : 0}deg)">${kep}</div>`
    : `<div class="sajatjel">${van ? `<div class="sajatirany" style="transform:rotate(${irany}deg)"><i></i></div>` : ''}<div class="sajatkep${nev === 'avatar' ? ' av' : ''}">${kep}</div></div>`;
  return L.divIcon({className: 'sajatjelw', iconSize: [62, 62], iconAnchor: [31, 31], html});
}
