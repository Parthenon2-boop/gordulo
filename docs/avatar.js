/* Gördülünk – avatarok és a saját hely jelei a térképen.
   Avatar: 8 jegyű kód (36-os számrendszer), sorrendben: háttér, bőrszín, frizura, hajszín, kiegészítő, arckifejezés,
   szakáll, póló. A régi 6 jegyű kódok is érvényesek (szakáll nélkül, fehér pólóval); az új lehetőségek mindig a
   listák végére kerülnek, hogy a mentett avatarok ne változzanak.
   A profiles.avatar oszlopban tárolódik, így a hozzászólásoknál mások is látják. */
const AV = {
  hatter: ['#1d2bd8', '#ff5a1f', '#ffd23f', '#1f9d55', '#e84393', '#00a8cc', '#7a5cff', '#2d3436',
           '#ff8fab', '#8bc34a', '#90a4ae', '#b388ff', '#ffb74d', '#26c6da', '#c0392b', '#f5e6c8'],
  bor: ['#ffe0bd', '#f1c27d', '#d9a066', '#a86b3c', '#6b3f22', '#3d2314', '#ffd1c1'],
  // 0 kopasz, 1 rövid, 2 hosszú, 3 göndör, 4 konty, 5 tüskés, 6 lófarok, 7 afro, 8 oldalválaszték,
  // 9 copfok, 10 gépi rövid, 11 frufru, 12 kétoldalt konty, 13 hullámos hosszú
  haj: 14,
  hajszin: ['#2b1b10', '#6b3e1e', '#c68642', '#f2d16b', '#d1495b', '#9aa0a6', '#eeeeee', '#3b6fd8', '#2fb37a', '#9b59d0', '#ff7eb6', '#ff8c1a'],
  // 0 semmi, 1 szemüveg, 2 napszemüveg, 3 baseballsapka, 4 masni, 5 fejhallgató, 6 kötött sapka, 7 virág,
  // 8 korona, 9 cicafül, 10 hajpánt, 11 fülbevaló, 12 kerek szemüveg, 13 nyuszifül
  kieg: 14,
  // 0 mosoly, 1 nagy nevetés, 2 kacsintás, 3 meglepett, 4 nyelvöltés, 5 félmosoly, 6 szív szem, 7 csukott szem mosoly
  szaj: 8,
  // 0 nincs, 1 borosta, 2 bajusz, 3 kecskeszakáll, 4 teli szakáll
  szakall: 5,
  polo: ['#ffffff', '#1d2bd8', '#ff5a1f', '#ffd23f', '#1f9d55', '#e84393', '#2d3436', '#00a8cc', '#7a5cff', '#c0392b']
};
const AV_DB = [AV.hatter.length, AV.bor.length, AV.haj, AV.hajszin.length, AV.kieg, AV.szaj, AV.szakall, AV.polo.length];
const avKod = k => {
  if (typeof k !== 'string' || !/^[0-9a-z]{6}([0-9a-z]{2})?$/.test(k)) return null;
  return AV_DB.map((n, i) => (i < k.length ? parseInt(k[i], 36) : 0) % n);
};
const avSzoveg = t => t.map(x => x.toString(36)).join('');
const avVeletlen = () => avSzoveg(AV_DB.map((n, i) => i === 6 ? (Math.random() < .7 ? 0 : 1 + Math.floor(Math.random() * (n - 1))) : Math.floor(Math.random() * n)));

function avatarSvg(kod, meret = 40) {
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
  const SZEM = '<circle cx="27" cy="31" r="1.9" fill="#222"/><circle cx="37" cy="31" r="1.9" fill="#222"/>';
  const szem = sz === 2
    ? '<circle cx="27" cy="31" r="1.9" fill="#222"/><path d="M34.5 31.5 Q37 29.5 39.5 31.5" stroke="#222" stroke-width="1.6" fill="none" stroke-linecap="round"/>'
    : sz === 6
      ? '<g fill="#e8264d"><path d="M27 34 C23.5 31.5 23.8 28.8 25.6 28.5 C26.4 28.4 27 29 27 29.6 C27 29 27.6 28.4 28.4 28.5 C30.2 28.8 30.5 31.5 27 34Z"/><path d="M37 34 C33.5 31.5 33.8 28.8 35.6 28.5 C36.4 28.4 37 29 37 29.6 C37 29 37.6 28.4 38.4 28.5 C40.2 28.8 40.5 31.5 37 34Z"/></g>'
      : sz === 7
        ? '<path d="M24.5 31.5 Q27 29 29.5 31.5 M34.5 31.5 Q37 29 39.5 31.5" stroke="#222" stroke-width="1.7" fill="none" stroke-linecap="round"/>'
        : SZEM;
  const MOSOLY = '<path d="M27.5 37.5 Q32 41.5 36.5 37.5" stroke="#5a2a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
  const szaj = [
    MOSOLY,
    '<path d="M26.5 36.5 Q32 44 37.5 36.5Z" fill="#7a2a1e"/><path d="M28.5 37.2 H35.5" stroke="#fff" stroke-width="1.4"/>',
    '<path d="M28 37.5 Q32.5 41 36.5 37" stroke="#5a2a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    '<ellipse cx="32" cy="38.5" rx="2.2" ry="2.6" fill="#7a2a1e"/>',
    '<path d="M30 38.6 Q32 44.5 34 38.6Z" fill="#ff6b8b"/>' + MOSOLY,
    '<path d="M28 38.6 Q33 39.6 37.2 36.4" stroke="#5a2a1a" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    '<path d="M26.5 36.5 Q32 44 37.5 36.5Z" fill="#7a2a1e"/>',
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
  return `<svg class="avatar" width="${meret}" height="${meret}" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="avk${meret}"><circle cx="32" cy="32" r="32"/></clipPath></defs><g clip-path="url(#avk${meret})">
<rect width="64" height="64" fill="${bg}"/>${hatul}
<path d="M9 66 C11 51 21 47 32 47 C43 47 53 51 55 66Z" fill="${AV.polo[po]}" opacity="${po ? 1 : .88}"/><rect x="28" y="41" width="8" height="8" rx="3" fill="${bor}"/>
<circle cx="19.5" cy="32" r="3.2" fill="${bor}"/><circle cx="44.5" cy="32" r="3.2" fill="${bor}"/>
<ellipse cx="32" cy="30.5" rx="13" ry="14.5" fill="${bor}"/>
<circle cx="23.5" cy="36" r="2.4" fill="#ff7d7d" opacity=".35"/><circle cx="40.5" cy="36" r="2.4" fill="#ff7d7d" opacity=".35"/>
${szakall}${elol}${szem}${szaj}${kieg}</g></svg>`;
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
