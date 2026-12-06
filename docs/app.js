/* Gördülünk – babakocsis térkép */
{
const SB_URL = 'https://snjrccztjdadjmpodhpc.supabase.co';
const SB_KEY = 'sb_publishable_cusqYposASgZL4IPe3WGTA_8GXkJhqq'; // nyilvános kulcs, a böngészőbe való
const sb = supabase.createClient(SB_URL, SB_KEY);

const ST = {g: 'Könnyen járható', y: 'Nehézkes', r: 'Nem járható'};
const COL = {g: '#1f9d55', y: '#e39b0f', r: '#d93a2b'};
const TAGS = ['széles járda', 'keskeny járda', 'sima burkolat', 'macskakő', 'magas padka', 'süllyesztett padka', 'lépcső', 'rámpa', 'lift', 'autók a járdán', 'építkezés', 'kátyú', 'pelenkázó', 'árnyékos', 'pad'];
// külön helyfajták (pontként jelölve): saját értékelési szintek, címkék, tűikon
const HELYEK = {
  jatszoter: {nev: 'Játszótér', tobb: 'Játszóterek', st: {g: 'Kiváló játszótér', y: 'Megfelelő', r: 'Nem ajánlott'},
    tags: ['babahinta', 'homokozó', 'csúszda', 'kisgyereknek való', 'kerítéses', 'babakocsival bejárható', 'gumiburkolat', 'árnyékos', 'fedett', 'pad', 'ivókút', 'mosdó', 'pelenkázó', 'tiszta', 'zsúfolt'],
    kerdes: 'Milyen a játszótér?', pelda: 'pl. Városmajori játszótér', hsz: 'Milyen ez a játszótér?'},
  pelenkazo: {nev: 'Pelenkázó', tobb: 'Pelenkázók', st: {g: 'Tiszta, jól felszerelt', y: 'Megfelelő', r: 'Nem ajánlott'},
    tags: ['ingyenes', 'fizetős', 'csak vásárlóknak', 'babakocsival bejárható', 'akadálymentes', 'férfimosdóban is', 'külön babaszoba', 'szoptatósarok', 'meleg víz', 'pelenkakuka', 'kézmosó', 'tiszta', 'nyitvatartáshoz kötött'],
    kerdes: 'Milyen a pelenkázó?', pelda: 'pl. Pelenkázó a bevásárlóközpont földszintjén', hsz: 'Milyen ez a pelenkázó?'},
  szoptato: {nev: 'Szoptatóhely', tobb: 'Szoptatóhelyek', st: {g: 'Nyugodt, kényelmes', y: 'Megfelelő', r: 'Nem ajánlott'},
    tags: ['ingyenes', 'csak vásárlóknak', 'külön szoba', 'zárható', 'paraván, függöny', 'kényelmes ülés', 'csendes', 'fűtött', 'pelenkázó a közelben', 'kézmosó', 'ivóvíz', 'babakocsival bejárható', 'nyitvatartáshoz kötött'],
    kerdes: 'Milyen a szoptatóhely?', pelda: 'pl. Babaszoba a könyvtár első emeletén', hsz: 'Milyen ez a szoptatóhely?'},
  lift: {nev: 'Lift', tobb: 'Liftek', st: {g: 'Működik, kényelmes', y: 'Néha nem működik, szűkös', r: 'Nem működik'},
    tags: ['metró', 'aluljáró', 'vasútállomás', 'villamos-, HÉV-megálló', 'felüljáró', 'bevásárlóközpont', 'tágas, befér a babakocsi', 'szűk', 'gyakran rossz', 'üvegfalú', 'tiszta', 'koszos', 'nyitvatartáshoz kötött'],
    kerdes: 'Milyen a lift?', pelda: 'pl. Lift a metróállomás déli kijáratánál', hsz: 'Milyen ez a lift?'},
  csaladbarat: {nev: 'Családbarát hely', tobb: 'Családbarát helyek', st: {g: 'Nagyon családbarát', y: 'Megfelelő', r: 'Nem ajánlott'},
    tags: ['kávézó', 'étterem', 'cukrászda', 'bolt', 'múzeum, kiállítás', 'könyvtár', 'játszóház', 'etetőszék', 'gyerekmenü', 'játszósarok', 'pelenkázó', 'babakocsival bejárható', 'akadálymentes', 'szoptatásbarát', 'bébiétel melegítése', 'terasz', 'fedett'],
    kerdes: 'Mennyire családbarát?', pelda: 'pl. Kávézó játszósarokkal a Bartók Béla úton', hsz: 'Milyen ez a hely gyerekkel?'},
  // ideiglenes akadály: lejárattal (supabase: jelolesek.lejar), a címke egyben az oka
  akadaly: {nev: 'Ideiglenes akadály', tobb: 'Akadályok', st: {g: 'Kis akadály, kikerülhető', y: 'Nehezen járható', r: 'Nem lehet átjutni'},
    tags: ['a lift nem működik', 'építkezés', 'autó a járdán', 'lezárt út', 'kátyú, gödör', 'hó, jég', 'víz, sár', 'kidőlt fa, ág', 'egyéb akadály'],
    kerdes: 'Mennyire akadályoz?', pelda: 'pl. Építkezés a járdán', hsz: 'Ott van még az akadály?', ideiglenes: true}
};
// a gyors jelentés okai: ikon, címke, hány napig él, alapállapot
const AKADALY_OK = [['🛗', 'a lift nem működik', 3, 'r'], ['🚧', 'építkezés', 30, 'r'], ['🚗', 'autó a járdán', 1, 'y'], ['⛔', 'lezárt út', 14, 'r'],
  ['🕳️', 'kátyú, gödör', 30, 'y'], ['❄️', 'hó, jég', 3, 'y'], ['💧', 'víz, sár', 2, 'y'], ['🌳', 'kidőlt fa, ág', 7, 'r'], ['📦', 'egyéb akadály', 7, 'y']];
const akadalyNap = tags => { const o = AKADALY_OK.find(a => tags.includes(a[1])); return o ? o[2] : 7; };
const LEJAR_NAP = [1, 3, 7, 14, 30];
const TIPUS = {pont: 'Pont', szakasz: 'Útszakasz', jatszoter: 'Játszótér', pelenkazo: 'Pelenkázó', szoptato: 'Szoptatóhely', lift: 'Lift', csaladbarat: 'Családbarát hely', akadaly: 'Ideiglenes akadály'};
const stNev = (tipus, s) => t((HELYEK[tipus]?.st || ST)[s]);

let partnerFiok = false;   // partnerfiók (profiles.fiok_tipus = 'partner'): a sima felhasználói funkciók nélkül, az adatlap és az akciók a partner.html-en
const tag = () => !!user && !partnerFiok;   // sima felhasználó: jelölhet, értékelhet, hozzászólhat…
let user = null, profil = null, sel = null, view = 'list', draft = null, recovery = false, nagyLista = false;
const flt = {g: true, y: true, r: true, jatszoter: true, pelenkazo: true, szoptato: true, lift: true, csaladbarat: true, akadaly: true};
// lejárt ideiglenes akadály: a térképen már nem látszik (linkről megnyitva igen)
const lejart = it => !!(it.lejar && new Date(it.lejar).getTime() <= Date.now());
// további szűrők: „Most nyitva” (a nyitvatartás ismert és most zárva → elrejtjük), és címke (pl. eső: fedett helyek)
let nyitvaSzuro = false, idoSzuro = '';
const latszik = it => {
  if (lejart(it) && it.id !== sel) return false;
  if (!(HELYEK[it.tipus] ? flt[it.tipus] : flt[it.allapot])) return false;
  if (nyitvaSzuro && nyitvaAllapot(it)?.most === false) return false;
  if (idoSzuro && !IDO_SZURO[idoSzuro].jo(it)) return false;
  return true;
};
const items = new Map(), layers = new Map();
const $ = id => document.getElementById(id);
const panel = $('panel');
// a lista oldalra becsukható (a térkép szélén egy fül marad); a választás megmarad
let csukva = false;
try { csukva = localStorage.getItem('gordulo-csukva') === '1'; } catch (e) {}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const starStr = v => [1, 2, 3, 4, 5].map(i => i <= Math.round(v || 0) ? '★' : '<span class="off">★</span>').join('');
const fotoUrl = p => p ? sb.storage.from('fotok').getPublicUrl(p).data.publicUrl : '';
const mikor = d => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 90) return t('most');
  if (s < 3600) return t('{0} perce', Math.round(s / 60));
  if (s < 86400) return t('{0} órája', Math.round(s / 3600));
  if (s < 86400 * 30) return t('{0} napja', Math.round(s / 86400));
  return new Date(d).toLocaleDateString(NYELV_LOC[nyelv]);
};
// jövőbeli időpont: „2 óra múlva”, „3 nap múlva”
const hatraSzoveg = d => {
  const s = (new Date(d) - Date.now()) / 1000;
  if (s < 3600) return t('{0} perc múlva', Math.max(1, Math.round(s / 60)));
  if (s < 86400 * 1.5) return t('{0} óra múlva', Math.round(s / 3600));
  return t('{0} nap múlva', Math.round(s / 86400));
};
const hibaSzoveg = e => {
  const m = (e && (e.message || e.error_description)) || String(e);
  if (/Invalid login credentials/i.test(m)) return t('Hibás e-mail-cím vagy jelszó.');
  if (/Email not confirmed/i.test(m)) return t('Előbb erősítsd meg az e-mail-címedet a levélben kapott linkkel.');
  if (/already registered/i.test(m)) return t('Ezzel az e-mail-címmel már regisztráltak. Lépj be, vagy kérj új jelszót.');
  if (/Password should be at least/i.test(m)) return t('A jelszó legalább 6 karakter legyen.');
  if (/rate limit/i.test(m)) return t('Túl sok próbálkozás, kérlek várj egy kicsit.');
  if (profil?.tiltva && /row-level security|permission denied|42501/i.test(m + (e?.code || ''))) return t('A fiókod korlátozva van: a moderátor letiltotta az új jelöléseket és hozzászólásokat.');
  if (/Magyarországon kívül/.test(m)) return t('A jelölés Magyarországon kívül esik.');
  if (/Failed to fetch|NetworkError/i.test(m)) return t('Nincs internetkapcsolat, vagy a szerver nem érhető el.');
  return t('Hiba történt: ') + m;
};

/* ---------- offline: helyi adattár (IndexedDB) ---------- */
// jelolesek: a már betöltött jelölések; hozzaszolasok: jelölésenként a hozzászólások és a saját értékelésed;
// sor: a net nélkül elmentett jelölések, értékelések, megerősítések, hozzászólások (net esetén feltöltjük őket)
const tar = (() => {
  let dbp = null;
  const nyit = () => dbp || (dbp = new Promise((ok, no) => {
    const r = indexedDB.open('gordulo', 2);
    r.onupgradeneeded = () => {
      const d = r.result, van = n => d.objectStoreNames.contains(n);
      if (!van('jelolesek')) d.createObjectStore('jelolesek', {keyPath: 'id'});
      if (!van('hozzaszolasok')) d.createObjectStore('hozzaszolasok');
      if (!van('sor')) d.createObjectStore('sor', {keyPath: 'k', autoIncrement: true});
      if (!van('uthalo')) d.createObjectStore('uthalo');      // offline útvonaltervezéshez: cellánként a gyalogos úthálózat
    };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }).catch(e => { dbp = null; throw e; }));
  const muv = async (st, mod, fn) => { const d = await nyit();
    return new Promise((ok, no) => { const tx = d.transaction(st, mod); let ered; const r = fn(tx.objectStore(st));
      if (r) r.onsuccess = () => { ered = r.result; };
      tx.oncomplete = () => ok(ered); tx.onerror = tx.onabort = () => no(tx.error); }); };
  return {
    osszes: st => muv(st, 'readonly', s => s.getAll()),
    get: (st, k) => muv(st, 'readonly', s => s.get(k)),
    tesz: (st, v, k) => muv(st, 'readwrite', s => k === undefined ? s.put(v) : s.put(v, k)),
    sok: (st, l) => muv(st, 'readwrite', s => { l.forEach(v => s.put(v)); }),
    torol: (st, ks) => muv(st, 'readwrite', s => { [].concat(ks).forEach(k => s.delete(k)); }),
    urit: st => muv(st, 'readwrite', s => s.clear())
  };
})();
// hálózati hiba-e (ilyenkor a helyi adatot mutatjuk, a mentést pedig sorba tesszük)
const halozatHiba = e => {
  if (!navigator.onLine) return true;
  const m = (e && (e.message || e.error_description || e.details)) || String(e);
  return /Failed to fetch|NetworkError|Load failed|Network request failed|fetch failed|ERR_INTERNET|ERR_NAME|timeout|AbortError/i.test(m) || e?.name === 'AbortError' || e?.name === 'StorageUnknownError';
};
let offline = !navigator.onLine, sorLista = [];
const sajatSor = () => user ? sorLista.filter(s => s.u === user.id) : [];
function offSav() {
  const s = $('offsav'); if (!s) return;
  const db = sajatSor().length;
  s.hidden = !offline && !db;
  s.textContent = (offline ? '📴 ' + t('Offline vagy: a korábban betöltött jelöléseket és térképrészleteket látod.') : '⏳ ' + t('Feltöltés folyamatban…'))
    + (db ? ' ' + t('{0} mentés vár feltöltésre.', db) : '');
}
function setOffline(on) { if (offline === on) return; offline = on; offSav(); vektorFrissit(); }

/* ---------- térkép ---------- */
let start = {c: [47.4979, 19.0402], z: 13};
try { const s = JSON.parse(localStorage.getItem('gordulo-nezet')); if (s && s.c) start = s; } catch (e) {}
const HU_KERET = L.latLngBounds([45.55, 15.75], [48.75, 23.25]);
const map = L.map('map', {zoomControl: false, minZoom: 7, maxBounds: HU_KERET, maxBoundsViscosity: 1}).setView(start.c, Math.max(start.z, 7));
if (!HU_KERET.contains(map.getCenter())) map.setView([47.4979, 19.0402], 13);
map.createPane('maszk').style.zIndex = 350;
// az országon kívüli rész kitakarva
L.polygon([[[89, -179], [89, 179], [-89, 179], [-89, -179]], HU_HATAR], {pane: 'maszk', interactive: false, stroke: false, fillColor: '#eef0f5', fillOpacity: .92}).addTo(map);
L.polygon(HU_HATAR, {pane: 'maszk', interactive: false, fill: false, color: '#1d2bd8', weight: 2, opacity: .55}).addTo(map);
const magyarE = ([lat, lng]) => { let be = false;
  for (let i = 0, j = HU_HATAR.length - 1; i < HU_HATAR.length; j = i++) { const [ya, xa] = HU_HATAR[i], [yb, xb] = HU_HATAR[j];
    if ((ya > lat) !== (yb > lat) && lng < (xb - xa) * (lat - ya) / (yb - ya) + xa) be = !be; }
  return be; };
let zoomVez = null;
const OSM_ATTR = () => '&copy; <a href="https://www.openstreetmap.org/copyright">' + t('OpenStreetMap-közreműködők') + '</a> · ' + t('Útvonal:') + ' <a href="https://routing.openstreetmap.de/about.html">FOSSGIS</a>';
// a térkép gombjainak és a forrásmegjelölésnek a feliratai (nyelvváltáskor újra)
function terkepFeliratok() {
  if (zoomVez) map.removeControl(zoomVez);
  zoomVez = L.control.zoom({zoomInTitle: t('Nagyítás'), zoomOutTitle: t('Kicsinyítés')}).addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com" title="' + t('Térképkezelő program') + '">Leaflet</a>');
}
terkepFeliratok();
// crossOrigin: így a service worker el tudja tenni a megnézett csempéket offline használatra
const csempe = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, crossOrigin: true, attribution: OSM_ATTR()}).addTo(map);
const featLayer = L.layerGroup().addTo(map);
const draftLayer = L.layerGroup().addTo(map);

// a játszótér tűjében hinta, a többiben fehér pont
const HINTA = '<path d="M-8.5 -16 L-5.5 -33 H5.5 L8.5 -16" fill="none" stroke="#fff" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><path d="M-2.5 -33 V-23.5 M2.5 -33 V-23.5" stroke="#fff" stroke-width="1.4"/><rect x="-4.5" y="-24.5" width="9" height="2.6" rx="1.2" fill="#fff"/>';
const CUMI = '<rect x="-2.6" y="-37" width="5.2" height="4" rx="2.4" fill="#fff"/><rect x="-5" y="-33.4" width="10" height="3" rx="1" fill="#fff"/><rect x="-5.6" y="-29.6" width="11.2" height="14" rx="3.4" fill="#fff"/><path d="M-5.6 -24.5 H-1.5 M-5.6 -20.5 H-1.5" stroke="var(--pinc)" stroke-width="1.3"/>';
// tejcsepp szívvel (szoptatóhely)
const CSEPP = '<path d="M0 -37 C-3 -32 -7.5 -27.5 -7.5 -22.5 A7.5 7.5 0 0 0 7.5 -22.5 C7.5 -27.5 3 -32 0 -37Z" fill="#fff"/><path d="M0 -18.6 C-4.2 -21.2 -4.4 -24.6 -2.1 -25.4 C-1 -25.8 -0.2 -25.1 0 -24.3 C0.2 -25.1 1 -25.8 2.1 -25.4 C4.4 -24.6 4.2 -21.2 0 -18.6Z" fill="var(--pinc)"/>';
// liftfülke fel-le nyíllal
const LIFT = '<rect x="-8" y="-35" width="16" height="18" rx="2.5" fill="#fff"/><path d="M0 -32.5 L4 -28 H-4Z M0 -19.5 L4 -24 H-4Z" fill="var(--pinc)"/>';
// bögre gőzzel (családbarát hely)
const BOGRE = '<path d="M-3.5 -36 q-2 2.5 0 5 M1.5 -36 q-2 2.5 0 5" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/><path d="M-8 -29 H5 V-22 A5 5 0 0 1 0 -17 H-3 A5 5 0 0 1 -8 -22Z" fill="#fff"/><path d="M5 -27 h1.5 a3 3 0 0 1 0 6 H4.5" fill="none" stroke="#fff" stroke-width="1.8"/>';
// figyelmeztető háromszög (ideiglenes akadály)
const FIGYEL = '<path d="M0 -37 L9 -19 H-9Z" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path d="M0 -31.5 V-25.5" stroke="var(--pinc)" stroke-width="2.4" stroke-linecap="round"/><circle cy="-22" r="1.4" fill="var(--pinc)"/>';
const IKON = {jatszoter: HINTA, pelenkazo: CUMI, szoptato: CSEPP, lift: LIFT, csaladbarat: BOGRE, akadaly: FIGYEL};
const pinIcon = (st, on, fajta, regi, partner) => L.divIcon({
  className: 'pin' + (on ? ' on' : '') + (regi && !partner ? ' regi' : '') + (partner ? ' partner' : ''),
  iconSize: IKON[fajta] ? [34, 44] : [30, 40], iconAnchor: IKON[fajta] ? [17, 44] : [15, 40],
  html: IKON[fajta] ? `<svg width="34" height="44" viewBox="-17 -44 34 44" style="--pinc:${COL[st]}"><path d="M0 0 C-8 -10 -16 -17 -16 -26 A16 16 0 1 1 16 -26 C16 -17 8 -10 0 0Z" fill="${COL[st]}" stroke="#fff" stroke-width="2.5"/><g transform="translate(0 -1)">${IKON[fajta]}</g></svg>`
  : `<svg width="30" height="40" viewBox="-15 -40 30 40"><path d="M0 0 C-8 -10 -14 -17 -14 -25 A14 14 0 1 1 14 -25 C14 -17 8 -10 0 0Z" fill="${COL[st]}" stroke="#fff" stroke-width="2.5"/><circle cy="-25" r="5" fill="#fff"/></svg>`
});
const ll = c => [c[1], c[0]];
// Régi az a jelölés, amit 90 napja senki nem erősített meg, vagy amire a legutóbbi visszajelzés „Már nem így van” volt.
const REGI_NAP = 90;
const elavult = it => {
  if (it.lejar) return new Date(it.lejar).getTime() - Date.now() < 86400000;
  if (it.osm || !it.utoljara_megerositve) return false;
  const meg = new Date(it.utoljara_megerositve).getTime();
  if (it.utoljara_mar_nem && new Date(it.utoljara_mar_nem).getTime() > meg && it.mar_nem_db >= it.igy_van_db) return true;
  return Date.now() - meg > REGI_NAP * 86400000;
};
// az OpenStreetMapből jövő (még nem értékelt) hely: kisebb, szürke tű ugyanazzal a jellel
const OSM_SZIN = '#8a94a6';
const osmIcon = (on, fajta) => L.divIcon({
  className: 'pin osm' + (on ? ' on' : ''), iconSize: [28, 36], iconAnchor: [14, 36],
  html: `<svg width="28" height="36" viewBox="-17 -44 34 44" style="--pinc:${OSM_SZIN}"><path d="M0 0 C-8 -10 -16 -17 -16 -26 A16 16 0 1 1 16 -26 C16 -17 8 -10 0 0Z" fill="${OSM_SZIN}" stroke="#fff" stroke-width="2.5"/><g transform="translate(0 -1)">${IKON[fajta] || ''}</g></svg>`
});

function drawItem(it) {
  const old = layers.get(it.id);
  if (old) featLayer.removeLayer(old);
  layers.delete(it.id);
  if (!latszik(it)) return;
  const on = sel === it.id;
  let lay;
  if (it.osm) {
    lay = L.marker(ll(it.geom.coordinates), {icon: osmIcon(on, it.tipus), title: it.nev, zIndexOffset: on ? 1000 : -500, keyboard: true});
    const lj = liftJel(it); if (lj) lay.options.icon.options.className += lj.mukodik ? ' liftg' : ' liftr';
  } else if (it.tipus !== 'szakasz') {
    const lj = liftJel(it);
    lay = L.marker(ll(it.geom.coordinates), {icon: pinIcon(lj ? (lj.mukodik ? 'g' : 'r') : it.allapot, on, it.tipus, elavult(it) && !lj, it.partner), title: it.nev, zIndexOffset: on ? 1000 : it.partner ? 500 : 0, keyboard: true});
    if (lj) lay.options.icon.options.className += lj.mukodik ? ' liftg' : ' liftr';
  } else {
    lay = L.polyline(it.geom.coordinates.map(ll), {color: COL[it.allapot], weight: on ? 11 : 7, opacity: elavult(it) && !on ? .35 : .9, dashArray: elavult(it) ? '10 10' : null, lineCap: 'round', lineJoin: 'round'});
  }
  lay.on('click', e => { if (view === 'new') { onMapClick(e); return; } if (view === 'gyors' || (view === 'setaUj' && !setaUj?.fix) || (view === 'cimek' && cimUj?.terkep)) { map.fire('click', {latlng: e.latlng}); L.DomEvent.stop(e); return; } L.DomEvent.stop(e); open(it.id); });
  lay.addTo(featLayer);
  if (on && lay.bringToFront) lay.bringToFront();
  layers.set(it.id, lay);
}
const drawAll = () => items.forEach(drawItem);

let loadTimer = null, loadSeq = 0;
async function load() {
  const b = map.getBounds(), seq = ++loadSeq;
  const {data, error} = await sb.from('jelolesek_osszes').select('*')
    .lte('min_lat', b.getNorth()).gte('max_lat', b.getSouth())
    .lte('min_lng', b.getEast()).gte('max_lng', b.getWest())
    .order('letrehozva', {ascending: false}).limit(500);
  if (seq !== loadSeq) return;
  if (error) {
    if (halozatHiba(error)) return loadHelyi(b, seq);
    if (view === 'list') panel.innerHTML = `<p class="msg">${esc(hibaSzoveg(error))}</p>`; return;
  }
  const voltOffline = offline;
  setOffline(false);
  const ids = new Set(data.map(d => d.id));
  items.forEach((v, k) => { if (!ids.has(k) && k !== sel && !v.helyi && !v.osm) { items.delete(k); const l = layers.get(k); if (l) featLayer.removeLayer(l); layers.delete(k); } });
  data.forEach(d => items.set(d.id, d));
  osmFrissit(false);
  drawAll();
  liftFrissit();
  if (view === 'list') renderList();
  mentHelyi(data, b);
  if (voltOffline || sajatSor().length) szinkron();
}
const bentVan = (d, b) => d.max_lat >= b.getSouth() && d.min_lat <= b.getNorth() && d.max_lng >= b.getWest() && d.min_lng <= b.getEast();
// a betöltött jelölések eltétele; ami ezen a részleten már nincs a szerveren, azt a helyi tárból is töröljük
async function mentHelyi(data, b) {
  try {
    if (data.length < 500) {
      const ids = new Set(data.map(d => d.id));
      const regi = (await tar.osszes('jelolesek')).filter(d => bentVan(d, b) && !ids.has(d.id)).map(d => d.id);
      if (regi.length) await tar.torol('jelolesek', regi);
    }
    await tar.sok('jelolesek', data);
    localStorage.setItem('gordulo-mentve', String(Date.now()));
  } catch (e) {}
}
// net nélkül: a korábban eltett jelölések erről a részletről
async function loadHelyi(b, seq) {
  let l = [];
  try { l = await tar.osszes('jelolesek'); } catch (e) {}
  if (seq !== loadSeq) return;
  setOffline(true);
  l.forEach(d => { if (!items.has(d.id) && bentVan(d, b)) items.set(d.id, d); });
  drawAll();
  if (view === 'list') renderList();
}
map.on('moveend', () => {
  clearTimeout(loadTimer); loadTimer = setTimeout(load, 250);
  osmFrissit(true);
  uhNezet();
  liftFrissit();
  idoBetolt();
  try { const c = map.getCenter(); localStorage.setItem('gordulo-nezet', JSON.stringify({c: [c.lat, c.lng], z: map.getZoom()})); } catch (e) {}
});

async function refreshItem(id) {
  if (items.get(id)?.helyi || items.get(id)?.osm) return items.get(id);
  const {data, error} = await sb.from('jelolesek_osszes').select('*').eq('id', id).maybeSingle();
  if (error) return items.get(id) || null;          // net nélkül marad, ami volt
  if (data) { items.set(id, data); drawItem(data); tar.tesz('jelolesek', data).catch(() => {}); }
  else { items.delete(id); const l = layers.get(id); if (l) featLayer.removeLayer(l); layers.delete(id); tar.torol('jelolesek', id).catch(() => {}); }
  return data;
}

/* ---------- helyek az OpenStreetMapből (docs/osm/helyek.json, hetente frissül) ---------- */
// Utcaszintű nagyításnál a még nem értékelt OSM-helyek is látszanak (szürke tű); ha a közelben (30 m)
// már van ugyanilyen saját jelölés, az OSM-es nem jelenik meg.
const OSM_TIP = {j: 'jatszoter', p: 'pelenkazo', s: 'szoptato', l: 'lift'};
let osmAdat = null;
fetch('osm/helyek.json').then(r => r.ok ? r.json() : null).then(j => {
  if (!j) return;
  osmAdat = j.h.map(h => ({id: 'osm:' + h[4], osm: h[4], tipus: OSM_TIP[h[0]], geom: {type: 'Point', coordinates: [h[2], h[1]]},
    nev: h[3] || '', cimkek: h[5], ny: h[6] || '', min_lat: h[1], max_lat: h[1], min_lng: h[2], max_lng: h[2], allapot: 'g', ertekeles_db: 0, hozzaszolas_db: 0}));
  osmNyitva = osmAdat.concat(osmVend || []).filter(o => o.ny);
  nyitvaCache.clear();
  osmFrissit(true);
}).catch(() => {});
/* kávézók, éttermek, cukrászdák (docs/osm/vendeglatas.json, hetente frissül): nagy, ezért csak utcaszintű
   nagyításnál töltjük be, és csak ott mutatjuk (a „Családbarát” szűrő alatt) */
const VEND_FAJTA = {k: 'Kávézó', e: 'Étterem', c: 'Cukrászda'};
let osmVend = null, osmVendTolt = null;
function osmVendBetolt() {
  if (!osmVendTolt) osmVendTolt = fetch('osm/vendeglatas.json').then(r => r.ok ? r.json() : null).then(j => {
    osmVend = (j?.h || []).map(h => ({id: 'osm:' + h[4], osm: h[4], tipus: 'csaladbarat', vf: h[0], geom: {type: 'Point', coordinates: [h[2], h[1]]},
      nev: h[3] || '', cimkek: h[5], ny: h[6] || '', min_lat: h[1], max_lat: h[1], min_lng: h[2], max_lng: h[2], allapot: 'g', ertekeles_db: 0, hozzaszolas_db: 0}));
    if (osmNyitva) osmNyitva = osmNyitva.concat(osmVend.filter(o => o.ny));
    osmFrissit(true);
  }).catch(() => { osmVendTolt = null; });
  return osmVendTolt;
}
function osmFrissit(rajzol) {
  if (!osmAdat) return;
  const b = map.getBounds().pad(0.2), lathato = map.getZoom() >= 13, kell = new Set();
  if (map.getZoom() >= 15 && !osmVend) osmVendBetolt();
  if (lathato) {
    const sajat = [...items.values()].filter(it => !it.osm && HELYEK[it.tipus]);
    const forras = [[osmAdat, 400]].concat(map.getZoom() >= 15 && osmVend ? [[osmVend, 300]] : []);
    for (const [lista, max] of forras) {
      let db = 0;
      for (const o of lista) {
        if (db >= max) break;
        if (!b.contains([o.min_lat, o.min_lng])) continue;
        if (sajat.some(it => it.tipus === o.tipus && tavM(ll(it.geom.coordinates), [o.min_lat, o.min_lng]) < 30)) continue;
        kell.add(o.id); db++;
        if (!items.has(o.id)) { items.set(o.id, o); if (rajzol) drawItem(o); }
      }
    }
  }
  items.forEach((v, k) => { if (v.osm && !kell.has(k) && k !== sel) { items.delete(k); const l = layers.get(k); if (l) featLayer.removeLayer(l); layers.delete(k); } });
  if (rajzol && view === 'list') renderList();
}
const osmNev = it => it.nev || t(HELYEK[it.tipus].nev);
/* ---------- nyitvatartás (OSM opening_hours) ---------- */
// A gyakori formákat érti: „Mo-Fr 08:00-18:00; Sa 09:00-13:00”, „24/7”, „Apr-Oct 08:00-20:00”, „Su off”.
// Amit nem ért (pl. sunrise, ünnepnapok, hetek), arra null: a nyitvatartás ismeretlen, nem szűrjük ki.
const NAPOK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], HONAPOK = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function nyitvaErtelmez(s) {
  const szab = [];
  for (let r of String(s).split(/;|,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b)/)) {
    r = r.trim(); if (!r) continue;
    if (r === '24/7') { szab.push({nap: null, ho: null, ido: [[0, 1440]]}); continue; }
    let ho = null, nap = null, m;
    if ((m = /^((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?(?:,(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:-(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec))?)*)(?::)?\s*/.exec(r))) {
      ho = new Set(); for (const d of m[1].split(',')) { const [a, b = a] = d.split('-').map(x => HONAPOK.indexOf(x)); for (let i = a; ; i = (i + 1) % 12) { ho.add(i); if (i === b) break; } }
      r = r.slice(m[0].length);
    }
    if ((m = /^((?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?(?:,(?:Mo|Tu|We|Th|Fr|Sa|Su|PH)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)\s*/.exec(r))) {
      nap = new Set();
      for (const d of m[1].split(',')) { if (d === 'PH') continue; const [a, b = a] = d.split('-').map(x => NAPOK.indexOf(x)); for (let i = a; ; i = (i + 1) % 7) { nap.add(i); if (i === b) break; } }
      if (!nap.size) continue;                         // csak ünnepnapi szabály: kihagyjuk
      r = r.slice(m[0].length);
    }
    r = r.trim().replace(/^"[^"]*"$/, '');
    if (/^(off|closed)$/i.test(r)) { szab.push({nap, ho, ido: []}); continue; }
    if (r === '24/7' || r === '') { if (r === '' && !nap && !ho) return null; szab.push({nap, ho, ido: [[0, 1440]]}); continue; }
    const ido = [];
    for (const x of r.split(',')) {
      const t2 = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\+?$/.exec(x.trim());
      if (!t2) return null;
      ido.push([+t2[1] * 60 + +t2[2], +t2[3] * 60 + +t2[4]]);
    }
    szab.push({nap, ho, ido});
  }
  return szab.length ? szab : null;
}
// most nyitva van-e: {most: true/false, zar: 'HH:MM' | null, ny: az eredeti szöveg}; ismeretlennél null
function nyitvaMost(s, d = new Date()) {
  const szab = nyitvaErtelmez(s); if (!szab) return null;
  const napI = (d.getDay() + 6) % 7, perc = d.getHours() * 60 + d.getMinutes(), ho = d.getMonth();
  const illik = (sz, n) => (!sz.nap || sz.nap.has(n)) && (!sz.ho || sz.ho.has(ho));
  // a későbbi szabály felülírja a korábbit ugyanarra a napra
  const mai = szab.filter(sz => illik(sz, napI)), tegnapi = szab.filter(sz => illik(sz, (napI + 6) % 7));
  const ma = mai.length ? mai[mai.length - 1] : null, tegnap = tegnapi.length ? tegnapi[tegnapi.length - 1] : null;
  const hhmm = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  for (const [a, b] of ma?.ido || []) {
    if (b > a ? perc >= a && perc < b : perc >= a) return {most: true, zar: b - a >= 1440 || (a === 0 && b === 1440) ? null : hhmm(b), ny: s};
  }
  for (const [a, b] of tegnap?.ido || []) if (b < a && perc < b) return {most: true, zar: hhmm(b), ny: s};   // éjfélen átnyúló
  // amire nincs szabály (más nap, más hónap), az az OSM szerint zárva
  const kov = (ma?.ido || []).filter(([a]) => a > perc).sort((x, y) => x[0] - y[0])[0];
  return {most: false, nyit: kov ? hhmm(kov[0]) : null, ny: s};
}
// egy jelölés nyitvatartása: OSM-helynél a saját, saját jelölésnél a 30 m-en belüli azonos fajtájú OSM-helyé
let osmNyitva = [];
const nyitvaCache = new Map();
function nyitvaSzoveg(it) {
  if (it.osm) return it.ny || '';
  if (it.partner_info?.nyitva) return it.partner_info.nyitva;
  if (!HELYEK[it.tipus] || !it.geom || it.geom.type !== 'Point') return '';
  if (nyitvaCache.has(it.id)) return nyitvaCache.get(it.id);
  const p = ll(it.geom.coordinates), o = osmNyitva.find(o => o.tipus === it.tipus && Math.abs(o.min_lat - p[0]) < .0004 && tavM(p, [o.min_lat, o.min_lng]) < 30);
  const sz = o ? o.ny : '';
  if (osmAdat) nyitvaCache.set(it.id, sz);
  return sz;
}
function nyitvaAllapot(it) { const s = nyitvaSzoveg(it); return s ? nyitvaMost(s) : null; }
function nyitvaHtml(it) {
  const a = nyitvaAllapot(it), s = nyitvaSzoveg(it); if (!s) return '';
  const fej = !a ? '' : a.most ? `<b class="nyitva">🟢 ${t('Most nyitva')}</b>${a.zar ? ' · ' + t('zár: {0}', a.zar) : ''}` : `<b class="zarva">🔴 ${t('Most zárva')}</b>${a.nyit ? ' · ' + t('ma nyit: {0}', a.nyit) : ''}`;
  return `<p class="small nyitvasor">🕒 ${fej}${fej ? '<br>' : ''}<span class="nyszov">${esc(s)}</span></p>`;
}
const osmLink = it => 'https://www.openstreetmap.org/' + {n: 'node', w: 'way', r: 'relation'}[it.osm[0]] + '/' + it.osm.slice(1);

/* ---------- megosztható link: gordulunk.hu/#j=<jelölés> vagy #o=<OSM-azonosító> ---------- */
const jelLink = it => location.origin + location.pathname + (it.osm ? '#o=' + it.osm : '#j=' + it.id);
let hashKesz = false;      // induláskor előbb a linket nyitjuk meg, csak utána írjuk át a címsort
function hashFrissit() {
  if (!hashKesz) return;
  const it = view === 'detail' && sel ? items.get(sel) : null;
  const uj = it && !it.helyi ? (it.osm ? '#o=' + it.osm : '#j=' + it.id) : view === 'seta' && setaSel ? '#s=' + setaSel : '';
  if (uj !== location.hash && (uj || /^#[jos]=/.test(location.hash))) history.replaceState(null, '', location.pathname + location.search + uj);
}
async function hashMegnyit() {
  // #vj: a visszajelzésre adott válasz (push-értesítésből)
  if (location.hash === '#vj') { history.replaceState(null, '', location.pathname + location.search); hashKesz = true; view = 'vissza'; vjKuldve = false; render(); return; }
  const m = /^#([jos])=([\w-]+)$/.exec(location.hash);
  if (!m) { hashKesz = true; return; }
  if (m[1] === 's') { hashKesz = true; if (!(await setaNyit(m[2]))) hashFrissit(); return; }
  let it = null;
  if (m[1] === 'j') {
    it = items.get(m[2]) || await refreshItem(m[2]);
    if (!it) { try { it = await tar.get('jelolesek', m[2]); if (it) items.set(it.id, it); } catch (e) {} }
  } else {
    for (let i = 0; i < 40 && !osmAdat; i++) await new Promise(ok => setTimeout(ok, 150));
    let o = osmAdat?.find(x => x.osm === m[2]);
    if (!o) { await osmVendBetolt(); o = osmVend?.find(x => x.osm === m[2]); }
    if (o) { items.set(o.id, o); it = o; }
  }
  hashKesz = true;
  if (!it) { hashFrissit(); return; }
  const c = it.tipus === 'szakasz' ? L.latLngBounds(it.geom.coordinates.map(ll)) : null;
  if (c) map.fitBounds(c, {maxZoom: 17}); else map.setView(ll(it.geom.coordinates), 17);
  open(it.id);
}
addEventListener('hashchange', hashMegnyit);
async function megoszt(it) {
  const url = jelLink(it), cim = (it.osm ? osmNev(it) : it.nev) + ' – Gördülünk';
  try { if (navigator.share) { await navigator.share({title: cim, text: cim, url}); return; } } catch (e) { if (e.name === 'AbortError') return; }
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {}
  const h = $('hint'); h.textContent = ok ? t('A link a vágólapra került.') : url; h.classList.add('on');
  setTimeout(() => { if (view !== 'new') h.classList.remove('on'); }, 3500);
}

/* hely keresése (OpenStreetMap Nominatim) és saját hely */
// gépelés közbeni javaslatok: Photon (OSM-alapú, erre készült; a Nominatim tiltja az automatikus kiegészítést)
const hely = $('hely'), talL = $('talalatok');
let talalatok = [], talAkt = -1, talSeq = 0, talIdo = null;
const talCim = p => {
  const fo = p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || p.city || '';
  const hol = [p.street && p.name ? p.street : '', p.city !== fo ? p.city : '', p.county].filter(Boolean);
  return {fo, hol: [...new Set(hol)].slice(0, 2).join(', ')};
};
function talMutat() {
  const van = talalatok.length > 0;
  talL.hidden = !van; hely.setAttribute('aria-expanded', van);
  talL.innerHTML = talalatok.map((f, i) => { const c = talCim(f.properties);
    return `<li role="option" id="tal${i}" aria-selected="${i === talAkt}" data-i="${i}"><b>${esc(c.fo)}</b>${c.hol ? `<small>${esc(c.hol)}</small>` : ''}</li>`; }).join('');
  if (talAkt >= 0) hely.setAttribute('aria-activedescendant', 'tal' + talAkt); else hely.removeAttribute('aria-activedescendant');
}
function talBezar() { talalatok = []; talAkt = -1; talMutat(); }
// névtelen elemzés (személyes adat nélkül): munkamenetenként egyszer a forrás, és a keresések (gépelés után 2,5 mp-cel)
try {
  if (!sessionStorage.getItem('gordulo-lat')) {
    sessionStorage.setItem('gordulo-lat', '1');
    const prm = new URLSearchParams(location.search);
    let forras = prm.get('utm_source') || prm.get('ref') || '';
    if (!forras && document.referrer) { try { const h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h !== location.hostname) forras = h; } catch (e) {} }
    if (!forras && matchMedia('(display-mode: standalone)').matches) forras = 'telepített alkalmazás';
    if (/GorduloApp/.test(navigator.userAgent)) forras = 'android-alkalmazás';
    sb.rpc('naplo_latogatas', {p_forras: forras || 'közvetlen'}).then(() => {}, () => {});
  }
} catch (e) {}
let kerNaploIdo = null;
function kerNaplo(q, db) { clearTimeout(kerNaploIdo); kerNaploIdo = setTimeout(() => sb.rpc('naplo_kereses', {p_szoveg: q, p_talalat: db}).then(() => {}, () => {}), 2500); }
async function talKeres(q) {
  const s = ++talSeq;
  try {
    const r = await fetch('https://photon.komoot.io/api/?limit=6&lang=default&bbox=16.1,45.7,22.95,48.6&lat=' + map.getCenter().lat.toFixed(3) + '&lon=' + map.getCenter().lng.toFixed(3) + '&q=' + encodeURIComponent(q));
    const j = await r.json();
    if (s !== talSeq) return;
    const latott = new Set();
    talalatok = (j.features || []).filter(f => { const c = talCim(f.properties), k = c.fo + '|' + c.hol; if (!c.fo || latott.has(k) || (f.properties.countrycode && f.properties.countrycode !== 'HU')) return false; latott.add(k); return true; });
    talAkt = -1; talMutat();
    kerNaplo(q, talalatok.length);
    return talalatok;
  } catch (err) { if (s === talSeq) talBezar(); return null; }
}
function talValaszt(f) {
  const e = f.properties.extent, [lng, lat] = f.geometry.coordinates;
  if (e) map.fitBounds([[e[3], e[0]], [e[1], e[2]]], {maxZoom: 17}); else map.setView([lat, lng], 17);
  hely.value = talCim(f.properties).fo; talBezar(); hely.blur();
}
hely.addEventListener('input', () => {
  clearTimeout(talIdo);
  const q = hely.value.trim();
  if (q.length < 3) { talSeq++; talBezar(); return; }
  talIdo = setTimeout(() => talKeres(q), 300);
});
hely.addEventListener('keydown', e => {
  if (!talalatok.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); talAkt = (talAkt + (e.key === 'ArrowDown' ? 1 : -1) + talalatok.length) % talalatok.length; talMutat(); }
  else if (e.key === 'Escape') talBezar();
});
talL.addEventListener('mousedown', e => e.preventDefault());   // ne vesszen el a fókusz a kattintás előtt
talL.addEventListener('click', e => { const li = e.target.closest('li'); if (li) talValaszt(talalatok[+li.dataset.i]); });
hely.addEventListener('blur', () => setTimeout(talBezar, 150));
$('kereso').addEventListener('submit', async e => {
  e.preventDefault();
  const q = hely.value.trim(); if (!q) return;
  clearTimeout(talIdo);
  if (talAkt >= 0 && talalatok[talAkt]) return talValaszt(talalatok[talAkt]);
  const l = await talKeres(q);
  if (l && l[0]) talValaszt(l[0]);
  else { hely.value = ''; hely.placeholder = l ? t('Nem találtam: ') + q : t('A keresés most nem elérhető'); }
});
let holKor = null;
$('holBtn').addEventListener('click', () => map.locate({setView: true, maxZoom: 17}));
let holJel = null;
map.on('locationfound', e => {
  if (holKor) map.removeLayer(holKor); if (holJel) map.removeLayer(holJel);
  holKor = L.circle(e.latlng, {radius: Math.min(e.accuracy, 200), color: '#1d2bd8', weight: 2, fillOpacity: .12, interactive: false}).addTo(map);
  holJel = L.marker(e.latlng, {icon: jelIkon(jelNev, profil?.avatar, e.heading), interactive: false, zIndexOffset: 1500}).addTo(map);
  akadalyKerdes([e.latlng.lat, e.latlng.lng]);
});
map.on('locationerror', () => { $('hint').textContent = t('A helymeghatározás nem engedélyezett.'); $('hint').classList.add('on'); setTimeout(() => { if (view !== 'new') $('hint').classList.remove('on'); }, 3000); });

/* ---------- belépés ---------- */
// a fiókba mentett nyelv dönti el, milyen nyelvű levelet küld a Supabase (jelszócsere stb.)
function nyelvFiokba() {
  if (user && user.user_metadata?.nyelv !== nyelv) sb.auth.updateUser({data: {nyelv}}).then(r => { if (r.data?.user) user = r.data.user; }).catch(() => {});
}
async function loadProfil() {
  profil = null;
  nyelvFiokba();
  if (user) {
    const {data, error} = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    profil = data;
    // net nélkül a legutóbb eltett profil (név, avatar)
    try {
      if (error) { const p = JSON.parse(localStorage.getItem('gordulo-profil')); if (p && p.id === user.id) profil = p; }
      else if (data) localStorage.setItem('gordulo-profil', JSON.stringify(data));
    } catch (e) {}
  }
  partnerFiok = !!user && profil?.fiok_tipus === 'partner';
  document.body.classList.toggle('partnerfiok', partnerFiok);
  const fb = $('fiokBtn');
  fb.classList.toggle('av', !!(user && avKod(profil?.avatar)));
  fb.innerHTML = (user && avKod(profil?.avatar) ? avatarSvg(profil.avatar, 30) : '') + `<span>${esc(user ? (profil?.nev || t('Fiókom')) : t('Belépés'))}</span>`;
}
sb.auth.onAuthStateChange((ev, session) => {
  const was = user?.id;
  user = session?.user || null;
  if (ev === 'PASSWORD_RECOVERY') { recovery = true; view = 'auth'; }
  if (was !== user?.id) setTimeout(async () => { await loadProfil(); await sorOlvas(); kihivas = null; mentesekBetolt().catch(() => {}); csaladBetolt().catch(() => {}); partnerSajatBetolt().catch(() => {}); render(); load(); vjJelzes(); setTimeout(szintEllenoriz, 3000); }, 0);
});

let authKi = 'felhasznalo';   // belépés/regisztráció: sima felhasználóként vagy partnerként (partner → partner.html)
function renderAuth(mode = 'be', uzenet = '') {
  if (recovery) {
    panel.innerHTML = `<h2>${t('Új jelszó')}</h2><form id="authF"><label class="f" for="aJel">${t('Új jelszó (legalább 6 karakter)')}</label><input type="password" id="aJel" autocomplete="new-password" required minlength="6">
    <p class="msg" id="aMsg"></p><div class="row"><button class="btn pri" type="submit">${t('Mentés')}</button></div></form>`;
    $('authF').addEventListener('submit', async e => {
      e.preventDefault();
      const {error} = await sb.auth.updateUser({password: $('aJel').value});
      if (error) { $('aMsg').textContent = hibaSzoveg(error); return; }
      recovery = false; view = 'list'; render();
    });
    return;
  }
  if (user) {
    panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>${t('Fiókom')}</h2>
    <p class="sub">${esc(user.email)}</p>
    <label class="f" for="pNev">${t('Megjelenő név')}</label><input type="text" id="pNev" maxlength="40" value="${esc(profil?.nev)}">
    <p class="small">${t('Ez a név látszik a jelöléseid és hozzászólásaid mellett. Ne a teljes neved legyen, ha nem szeretnéd.')}</p>
    <p class="msg" id="aMsg"></p>
    <div class="row"><button class="btn pri" type="button" data-act="nevMent">${t('Név mentése')}</button><button class="btn" type="button" data-act="kilep">${t('Kilépés')}</button></div>
    <h3>${t('Saját jelöléseim')}</h3><div id="sajatL"><p class="small">${t('Betöltés…')}</p></div>
    ${profil?.tiltva ? `<p class="box" style="outline:2px solid var(--r)">🚫 ${t('A fiókod korlátozva van: a moderátor letiltotta az új jelöléseket és hozzászólásokat.')}${profil.tiltas_oka ? ' ' + esc(profil.tiltas_oka) : ''}</p>` : ''}
    <h3>⭐ ${t('Mentett helyeim')}</h3><div id="mentettL"><p class="small">${t('Betöltés…')}</p></div>
    <h3>🏅 ${t('Jelvényeim')}</h3><div id="jelvenyek"><p class="small">${t('Betöltés…')}</p></div>
    <div id="avSzerk"></div>
    ${nyelvValaszto()}
    ${profil?.moderator ? `<div class="box"><b>${t('Moderátor vagy.')}</b><div class="row"><button class="btn" type="button" data-act="mod">${t('Jelentések megnyitása')}</button><a class="btn" href="admin.html">🛠️ ${t('Admin felület (hírek, termékek)')}</a></div></div>` : ''}
    <p class="small" style="margin-top:24px"><a href="adatvedelem.html">${t('Adatkezelési tájékoztató')}</a></p>`;
    avDraft = avKod(profil?.avatar) ? profil.avatar : (avDraft || avVeletlen());
    avRajz();
    sajatLista(); jelvenyLista(); mentettLista();
    return;
  }
  const reg = mode === 'reg', fel = mode === 'elf';
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button>
  <h2>${reg ? t('Regisztráció') : fel ? t('Elfelejtett jelszó') : t('Belépés')}</h2>
  ${uzenet ? `<p class="box">${esc(uzenet)}</p>` : ''}
  <div class="seg" style="margin-top:12px"><button type="button" data-act="aMode" data-m="be" aria-pressed="${mode === 'be'}">${t('Belépés')}</button><button type="button" data-act="aMode" data-m="reg" aria-pressed="${reg}">${t('Regisztráció')}</button></div>
  ${fel ? '' : `<p class="f" style="margin:14px 0 4px">${reg ? t('Milyen fiókot hozol létre?') : t('Hogyan lépsz be?')}</p>
  <div class="seg kivalaszt" role="group" aria-label="${t('Fiók fajtája')}"><button type="button" data-act="aKi" data-k="felhasznalo" data-m="${mode}" aria-pressed="${authKi === 'felhasznalo'}">👪 ${t('Felhasználó')}</button><button type="button" data-act="aKi" data-k="partner" data-m="${mode}" aria-pressed="${authKi === 'partner'}">🏪 ${t('Partner')}</button></div>
  <p class="small" style="margin:6px 0 0">${authKi === 'partner' ? t('Üzleteknek, intézményeknek: a hely adatlapját és akcióit kezelheted. Belépés után a partneroldalra viszünk.') : t('Szülőknek: jelölések, értékelések, hozzászólások, útvonaltervezés.')}</p>`}
  <form id="authF">
  ${reg ? `<label class="f" for="aNev">${authKi === 'partner' ? t('Üzlet, intézmény neve') : t('Megjelenő név')}</label><input type="text" id="aNev" maxlength="40" autocomplete="${authKi === 'partner' ? 'organization' : 'nickname'}" required placeholder="${authKi === 'partner' ? t('pl. Mókus Kávézó') : t('pl. Kati, Bence apa')}">` : ''}
  <label class="f" for="aEmail">${t('E-mail-cím')}</label><input type="email" id="aEmail" autocomplete="email" required>
  ${fel ? '' : `<label class="f" for="aJel">${t('Jelszó')}${reg ? ' ' + t('(legalább 6 karakter)') : ''}</label><input type="password" id="aJel" autocomplete="${reg ? 'new-password' : 'current-password'}" required minlength="6">`}
  ${reg ? `<label class="row small" style="margin-top:14px;align-items:flex-start"><input type="checkbox" id="aOk" required style="width:22px;height:22px;margin:0"> <span>${t('Elolvastam és elfogadom az <a href="adatvedelem.html" target="_blank">adatkezelési tájékoztatót</a>.')}</span></label>` : ''}
  <p class="msg" id="aMsg"></p>
  <div class="row"><button class="btn pri" type="submit">${reg ? t('Regisztrálok') : fel ? t('Link küldése') : t('Belépés')}</button>
  ${mode === 'be' ? `<button type="button" class="link" data-act="aMode" data-m="elf">${t('Elfelejtettem a jelszavam')}</button>` : ''}</div>
  </form>`;
  $('authF').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('aEmail').value.trim(), msg = $('aMsg'), partnerKent = authKi === 'partner', vissza = location.origin + location.pathname.replace(/[^/]*$/, '') + (partnerKent ? 'partner.html#fiok' : '');
    msg.textContent = '';
    const gomb = e.submitter || $('authF').querySelector('[type=submit]'); gomb.disabled = true;
    try {
      if (reg) {
        const {data, error} = await sb.auth.signUp({email, password: $('aJel').value, options: {data: {nev: $('aNev').value.trim(), nyelv, ...(partnerKent ? {fiok: 'partner'} : {})}, emailRedirectTo: vissza}});
        if (error) throw error;
        if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error('already registered');
        if (data.session && partnerKent) { location.href = 'partner.html#fiok'; return; }
        if (!data.session) renderAuth('be', t('Küldtünk egy megerősítő levelet a(z) {0} címre. Kattints a benne lévő linkre, utána be tudsz lépni.', email));
      } else if (fel) {
        const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname});
        if (error) throw error;
        renderAuth('be', t('Ha van ilyen fiók, küldtünk egy linket az új jelszó megadásához.'));
      } else {
        const {error} = await sb.auth.signInWithPassword({email, password: $('aJel').value});
        if (error) throw error;
        if (partnerKent) { location.href = 'partner.html#fiok'; return; }
        view = draft ? 'new' : 'list';
      }
    } catch (err) { msg.textContent = hibaSzoveg(err); }
    gomb.disabled = false;
  });
}
$('fiokBtn').addEventListener('click', () => { if (partnerFiok) { location.href = 'partner.html#fiok'; return; } view = 'auth'; render(); });
/* ---------- jelvények és toplista (public.felhasznalo_szamok, public.toplista) ---------- */
const JELVENYEK = [
  ['🌱', 'Első jelölés', 'Az első jelölésed', s => s.jelolesek, 1],
  ['🗺️', 'Felfedező', '10 jelölés', s => s.jelolesek, 10],
  ['🧭', 'Térképész', '50 jelölés', s => s.jelolesek, 50],
  ['📸', 'Fotós', '5 jelölés fotóval', s => s.fotok, 5],
  ['🛝', 'Helyismerő', '10 hely (játszótér, pelenkázó, szoptatóhely, lift)', s => s.helyek, 10],
  ['〰️', 'Útkereső', '10 útszakasz', s => s.szakaszok, 10],
  ['💬', 'Segítőkész', '10 hozzászólás', s => s.hozzaszolasok, 10],
  ['✔️', 'Megerősítő', '20 értékelés vagy megerősítés', s => s.megerositesek, 20],
  ['🎂', 'Régi motoros', '1 éve velünk', s => s.regisztralt ? Math.floor((Date.now() - new Date(s.regisztralt)) / 86400e3) : 0, 365],
  ['👍', 'Jó tanácsadó', '10-szer jelölték „Ez segített”-nek a hozzászólásod', s => Number(s.segitett || 0), 10],
  ['🏁', 'Kihívás-bajnok', 'Teljesíts egy heti kihívást', s => Number(s.kihivasok || 0), 1]];
async function jelvenyLista() {
  const u = user;
  const {data} = await sb.rpc('felhasznalo_szamok', {p_user: u.id});
  const l = $('jelvenyek'); if (!l || user !== u) return;
  const s = data?.[0]; if (!s) { l.innerHTML = ''; return; }
  l.innerHTML = `<div class="jelvenyek">${JELVENYEK.map(([ikon, nev, leiras, f, cel]) => {
    const v = Math.min(f(s), cel), kesz = v >= cel;
    return `<div class="jelveny${kesz ? ' kesz' : ''}" title="${esc(t(leiras))}"><span>${ikon}</span><b>${esc(t(nev))}</b><small>${kesz ? '✓' : `${v}/${cel}`}</small></div>`;
  }).join('')}</div>
  ${szintKartya(pontSzam(s))}
  <p class="small">${t('Pontjaid: {0}', pontSzam(s))} · <button type="button" class="link" data-act="top" style="padding:0;min-height:0">🏆 ${t('Toplista')}</button></p>`;
}
let topNapok = 30;
async function renderTop() {
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>🏆 ${t('Toplista')}</h2>
  <div class="seg temasel" role="group"><button type="button" data-act="topNap" data-v="30" aria-pressed="${topNapok === 30}">${t('Elmúlt 30 nap')}</button><button type="button" data-act="topNap" data-v="3650" aria-pressed="${topNapok !== 30}">${t('Mindenkori')}</button></div>
  <p class="small">${t('Pontok: jelölés 10, fotó +5, hozzászólás 2, „Ez segített” 2, értékelés és megerősítés 1.')}</p><div id="topL"><p class="small">${t('Betöltés…')}</p></div>`;
  const n = topNapok;
  const {data, error} = await sb.rpc('toplista', {p_napok: n, p_db: 20});
  const l = $('topL'); if (!l || view !== 'top' || n !== topNapok) return;
  if (error) { l.innerHTML = `<p class="msg">${esc(hibaSzoveg(error))}</p>`; return; }
  l.innerHTML = data.length ? `<ol class="toplista">${data.map((r, i) => `<li${user && r.user_id === user.id ? ' class="en"' : ''}>
    <span class="hely">${['🥇', '🥈', '🥉'][i] || i + 1 + '.'}</span>${avKod(r.avatar) ? avatarSvg(r.avatar, 34) : '<span class="avures"></span>'}
    <span class="nev"><b>${topNapok !== 30 ? `<span title="${esc(t(szintje(r.pont).nev))}">${szintje(r.pont).ikon}</span> ` : ''}${esc(r.nev)}</b><small>📍 ${r.jelolesek} · 📸 ${r.fotok} · 💬 ${r.hozzaszolasok} · ✔️ ${r.megerositesek}${r.segitett ? ` · 👍 ${r.segitett}` : ''}</small></span><b class="pont">${r.pont}</b></li>`).join('')}</ol>`
    : `<p class="box">${t('Ebben az időszakban még senki nem gyűjtött pontot. Légy te az első!')}</p>`;
}
/* ---------- mentett helyek, saját listák ---------- */
const ALAP_LISTAK = ['Kedvencek', 'Ahol jártunk', 'Ide szeretnénk elmenni'];
let mentesek = new Map();     // jelölés → a listák neve (Set), a belépett felhasználóé
async function mentesekBetolt() {
  if (!user) { mentesek = new Map(); return; }
  const {data, error} = await sb.from('mentesek').select('jeloles,lista');
  if (error) return;
  mentesek = new Map();
  for (const m of data) { if (!mentesek.has(m.jeloles)) mentesek.set(m.jeloles, new Set()); mentesek.get(m.jeloles).add(m.lista); }
}
const listaNevek = () => [...new Set([...ALAP_LISTAK, ...[...mentesek.values()].flatMap(x => [...x])])];
function mentBox(it) {
  const van = mentesek.get(it.id) || new Set();
  return `<div class="box mentbox"><b>${t('Mentés listába')}</b>
    ${listaNevek().map(l => `<label class="kapcs"><input type="checkbox" data-n="mentLista" data-l="${esc(l)}"${van.has(l) ? ' checked' : ''}> ${esc(ALAP_LISTAK.includes(l) ? t(l) : l)}</label>`).join('')}
    <div class="row" style="margin-top:6px"><input type="text" id="ujLista" maxlength="40" placeholder="${t('Új lista neve')}" style="flex:1;min-width:140px"><button type="button" class="btn" data-act="ujLista">${t('Hozzáadás')}</button></div></div>`;
}
async function mentesValt(it, lista, be) {
  const {error} = be ? await sb.from('mentesek').upsert({user_id: user.id, jeloles: it.id, lista}) : await sb.from('mentesek').delete().eq('jeloles', it.id).eq('lista', lista).eq('user_id', user.id);
  if (error) return hibaSzoveg(error);
  if (!mentesek.has(it.id)) mentesek.set(it.id, new Set());
  if (be) mentesek.get(it.id).add(lista); else { mentesek.get(it.id).delete(lista); if (!mentesek.get(it.id).size) mentesek.delete(it.id); }
  const g = panel.querySelector('[data-act=mentNyit]'); if (g) g.innerHTML = mentesek.has(it.id) ? '★ ' + t('Mentve') : '☆ ' + t('Mentés');
  return '';
}
async function mentettLista() {
  const u = user;
  await mentesekBetolt();
  const l = $('mentettL'); if (!l || view !== 'auth' || user !== u) return;
  const ids = [...mentesek.keys()];
  if (!ids.length) { l.innerHTML = `<p class="small">${t('Még nincs mentett helyed. Egy hely adatlapján a „☆ Mentés” gombbal teheted listába.')}</p>`; return; }
  const {data, error} = await sb.from('jelolesek_osszes').select('*').in('id', ids);
  if (!$('mentettL') || user !== u) return;
  if (error) { l.innerHTML = `<p class="small">${esc(hibaSzoveg(error))}</p>`; return; }
  data.forEach(d => { if (!items.has(d.id)) items.set(d.id, d); });
  const szerint = new Map();
  for (const d of data) for (const lista of mentesek.get(d.id) || []) { if (!szerint.has(lista)) szerint.set(lista, []); szerint.get(lista).push(d); }
  l.innerHTML = [...szerint.entries()].map(([lista, l2]) => `<p class="small" style="margin:10px 0 2px"><b>${esc(ALAP_LISTAK.includes(lista) ? t(lista) : lista)}</b> (${l2.length})</p>
    <ul class="list">${l2.map(it => `<li><button type="button" class="st-${it.allapot}" data-act="sajatNyit" data-id="${esc(it.id)}"><i class="dot${HELYEK[it.tipus] ? ' jt' : ''}"></i><b>${esc(it.nev)}</b><span class="stars">${it.ertekeles_db ? starStr(it.atlag) : ''}</span><small>${t(TIPUS[it.tipus])}</small></button></li>`).join('')}</ul>`).join('');
}

/* ---------- a közelemben ---------- */
let kozel = {tip: '', hely: null, hiba: '', keres: false, lista: []};
function kozelKeres() {
  kozel.keres = true; kozel.hiba = ''; renderKozel();
  helyKer(p => { kozel.hely = [p.coords.latitude, p.coords.longitude]; kozelBetolt(); akadalyKerdes(kozel.hely); }, e => { kozel.keres = false; kozel.hiba = helyHiba(e); renderKozel(); });
}
async function kozelBetolt() {
  const [la, ln] = kozel.hely, dl = 0.03, dn = 0.045;
  const tipusok = kozel.tip ? [kozel.tip] : Object.keys(HELYEK);
  const {data, error} = await sb.from('jelolesek_osszes').select('*').in('tipus', tipusok).eq('rejtett', false)
    .gte('min_lat', la - dl).lte('max_lat', la + dl).gte('min_lng', ln - dn).lte('max_lng', ln + dn).limit(300);
  let l = error ? [] : data.filter(d => !lejart(d)).map(d => (items.has(d.id) || items.set(d.id, d), d));
  const osm = (osmAdat || []).filter(o => tipusok.includes(o.tipus) && Math.abs(o.min_lat - la) < dl && Math.abs(o.min_lng - ln) < dn
    && !l.some(it => it.tipus === o.tipus && tavM(ll(it.geom.coordinates), [o.min_lat, o.min_lng]) < 30));
  l = l.concat(osm).map(it => ({it, m: tavM([la, ln], [(it.min_lat + it.max_lat) / 2, (it.min_lng + it.max_lng) / 2])})).sort((a, b) => a.m - b.m).slice(0, 40);
  kozel.lista = l; kozel.keres = false; kozel.hiba = error && !l.length ? hibaSzoveg(error) : '';
  if (view === 'kozel') renderKozel();
}
function renderKozel() {
  const g = (k, s) => `<button type="button" data-act="kozelTip" data-v="${k}" aria-pressed="${kozel.tip === k}">${s}</button>`;
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>📍 ${t('A közelemben')}</h2>
  <div class="seg temasel kozelsel" role="group">${g('', t('Mind'))}${Object.entries(HELYEK).map(([k, h]) => g(k, t(h.tobb))).join('')}</div>
  ${kozel.keres ? `<p class="box">${t('Helymeghatározás…')}</p>` : ''}${kozel.hiba ? `<p class="msg">${esc(kozel.hiba)}</p>` : ''}
  ${kozel.hely && !kozel.keres ? (kozel.lista.length ? `<ul class="list">${kozel.lista.map(({it, m}) => `<li><button type="button" class="${it.osm ? 'osm' : 'st-' + it.allapot}" data-act="kozelNyit" data-id="${esc(it.id)}"><i class="dot jt${it.osm ? ' osm' : ''}"></i><b>${esc(it.osm ? osmNev(it) : it.nev)}</b><span class="tav">${tavSzoveg(m / 1000)}</span><small>${t(TIPUS[it.tipus])}${it.ertekeles_db ? ' · ' + starStr(it.atlag) : it.osm ? ' · ' + t('OpenStreetMap-adat') : ''}</small></button></li>`).join('')}</ul>`
    : `<p class="box">${t('3 km-en belül nem találtam ilyen helyet. Ha tudsz egyet, jelöld be!')}</p>`) : ''}
  <div class="row"><button type="button" class="btn" data-act="kozelUjra">🔄 ${t('Helyem frissítése')}</button></div>`;
}

/* ---------- heti kihívás ---------- */
let kihivas = null, kihivasIdo = 0;
async function kihivasBetolt() {
  if (Date.now() - kihivasIdo < 600e3 && kihivas !== null) return kihivas;
  kihivasIdo = Date.now();
  const {data} = await sb.rpc('kihivas_allas', {p_user: user?.id || null});
  kihivas = data?.[0] || false;
  return kihivas;
}
function kihivasHtml(k) {
  if (!k || new Date(k.vege + 'T23:59:59') < new Date()) return '';
  const hatra = Math.max(0, Math.ceil((new Date(k.vege + 'T23:59:59') - new Date()) / 86400e3));
  const kesz = k.sajat >= k.cel_db;
  return `<div class="kihivas${kesz ? ' kesz' : ''}"><b>🏁 ${t('Heti kihívás')}: ${esc(k.cim)}</b>${k.leiras ? `<p>${esc(k.leiras)}</p>` : ''}
    <p class="small">${k.hely_nev ? '📍 ' + esc(k.hely_nev) + ' · ' : ''}${user ? (kesz ? '✅ ' + t('Teljesítetted!') : t('Te: {0}/{1}', k.sajat, k.cel_db)) : t('Cél: {0} jelölés', k.cel_db)} · ${t('{0} résztvevő', k.resztvevok)} · ${t('még {0} nap', hatra)}</p></div>`;
}

/* ---------- push: jól időzített kérdés (jelölés vagy hozzászólás után) ---------- */
let pushKerdes = false;
function pushKerdesHtml() {
  if (!pushKerdes || !tag() || !pushTud() || ANDROID_APP || (IOS && !matchMedia('(display-mode: standalone)').matches) || pushBe()) return '';
  try { if (Notification.permission === 'denied' || Date.now() - (+localStorage.getItem('gordulo-push-kerdes') || 0) < 30 * 86400e3) return ''; } catch (e) { return ''; }
  return `<div class="box pushkerdes">🔔 <b>${t('Szólhatunk, ha valaki válaszol?')}</b><p class="small" style="margin:4px 0 8px">${t('Értesítést kapsz, ha valaki hozzászól a jelölésedhez vagy ott, ahová te is írtál.')}</p>
    <div class="row"><button type="button" class="btn pri" data-act="pushIgen">${t('Igen, kérem')}</button><button type="button" class="btn" data-act="pushNem">${t('Most nem')}</button></div></div>`;
}

async function sajatLista() {
  const u = user;
  const {data, error} = await sb.from('jelolesek_osszes').select('*').eq('szerzo', u.id).order('letrehozva', {ascending: false}).limit(200);
  const l = $('sajatL'); if (!l || view !== 'auth' || user !== u) return;
  if (error) { l.innerHTML = `<p class="small">${esc(hibaSzoveg(error))}</p>`; return; }
  data.forEach(d => { if (!items.has(d.id)) items.set(d.id, d); });
  const varo = sajatSor().filter(s => s.tip === 'uj').length;
  l.innerHTML = (varo ? `<p class="small">⏳ ${t('{0} mentés vár feltöltésre.', varo)}</p>` : '') + (data.length
    ? `<ul class="list">${data.map(it => `<li><button type="button" class="st-${it.allapot}" data-act="sajatNyit" data-id="${esc(it.id)}"><i class="dot${HELYEK[it.tipus] ? ' jt' : ''}"></i><b>${esc(it.nev)}</b><span class="stars">${it.ertekeles_db ? starStr(it.atlag) : ''}</span><small>${t(TIPUS[it.tipus])} · ${mikor(it.letrehozva)} · ${t('{0} hozzászólás', it.hozzaszolas_db)}${it.rejtett ? ' · ' + t('elrejtve') : ''}</small></button></li>`).join('')}</ul>`
    : `<p class="small">${t('Még nincs jelölésed. Az „Új jelölés” menüponttal kezdhetsz.')}</p>`);
}

/* ---------- avatarkészítő ---------- */
let avDraft = null;
const AV_SOR = [['Háttér', 0], ['Bőrszín', 1], ['Frizura', 2], ['Hajszín', 3], ['Kiegészítő', 4], ['Arckifejezés', 5], ['Szakáll', 6], ['Póló', 7]];
function avRajz(uzenet = '') {
  const d = $('avSzerk'); if (!d) return;
  const most = avKod(avDraft) || avKod(avDraft = avVeletlen());
  d.innerHTML = `<h3>${t('Avatarod')}</h3>
  <div class="avfo">${avatarSvg(avDraft, 104)}<div><p class="small">${t('Ez látszik a neved mellett a hozzászólásoknál, és a térképen is választhatod jelnek navigáláskor.')}</p>
    <div class="row"><button type="button" class="btn" data-act="avVel">🎲 ${t('Véletlen')}</button><button type="button" class="btn pri" data-act="avMent">${t('Avatar mentése')}</button></div>
    <p class="msg" id="avMsg">${uzenet}</p></div></div>
  ${AV_SOR.map(([cim, i]) => `<span class="f">${t(cim)}</span><div class="avsor">${Array.from({length: AV_DB[i]}, (_, v) => {
      const p = most.slice(); p[i] = v;
      return `<button type="button" class="avval" data-act="av" data-k="${i}" data-v="${v}" aria-pressed="${most[i] === v}" aria-label="${t(cim)} ${v + 1}">${avatarSvg(avSzoveg(p), 44)}</button>`;
    }).join('')}</div>`).join('')}`;
}

/* ---------- lista ---------- */
/* ---------- telefonra telepítés ---------- */
const APK_URL = 'https://github.com/Parthenon2-boop/gordulo/releases/latest/download/gordulo.apk';
const appban = /GorduloApp/.test(navigator.userAgent) || matchMedia('(display-mode: standalone)').matches;
let telepito = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); telepito = e; if (view === 'telefon') render(); });
function renderTelefon() {
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button>
  <h2>${t('Gördülünk a telefonodon')}</h2>
  <p class="sub">${t('Telepítve saját ikonnal, teljes képernyőn indul, mint bármelyik alkalmazás.')}</p>
  <h3>Android</h3>
  <p><a class="btn pri" href="${APK_URL}">${t('Alkalmazás letöltése (APK)')}</a></p>
  <ol class="lepesek"><li>${t('Töltsd le a fájlt, és nyisd meg.')}</li><li>${t('Ha a telefon rákérdez, engedélyezd a telepítést ebből a forrásból.')}</li><li>${t('Kész: a Gördülünk ott lesz a többi alkalmazás között.')}</li></ol>
  ${telepito ? `<p class="small">${t('Letöltés nélkül is telepítheted, egy koppintással:')}</p><p><button type="button" class="btn" data-act="pwa">${t('Telepítés most')}</button></p>` : ''}
  <h3>iPhone, iPad</h3>
  <ol class="lepesek"><li>${t('Nyisd meg ezt az oldalt a <b>Safari</b>ban.')}</li><li>${t('Koppints a <b>Megosztás</b> gombra (négyzet felfelé mutató nyíllal).')}</li><li>${t('Válaszd a <b>Főképernyőhöz adás</b> lehetőséget, majd a <b>Hozzáadás</b> gombot.')}</li></ol>`;
}

function renderList() {
  if (kerdoivek === null || Date.now() - kerdoivIdo > 600e3) kerdoivBetolt().then(() => { const h = $('kerdoivHely'); if (h) h.innerHTML = kerdoivKartya(); }).catch(() => {});
  if (kihivas === null || Date.now() - kihivasIdo > 600e3) kihivasBetolt().then(k => { const h = $('kihivasHely'); if (h) h.innerHTML = kihivasHtml(k); }).catch(() => {});
  const b = map.getBounds();
  const bent = it => latszik(it) && b.intersects(L.latLngBounds([it.min_lat, it.min_lng], [it.max_lat, it.max_lng]));
  const vis = [...items.values()].filter(it => !it.osm && bent(it)), osmVis = [...items.values()].filter(it => it.osm && bent(it));
  idoBetolt();
  const cnt = s => [...items.values()].filter(it => !it.osm && !lejart(it) && (HELYEK[s] ? it.tipus === s : !HELYEK[it.tipus] && it.allapot === s)).length;
  const idoKicsi = idojaras ? `<span class="lfido">${{ho: '🌨️', eso: '🌧️', hoseg: '☀️', fagy: '❄️'}[idoTipus(idojaras)] || (idojaras.nappal ? '⛅' : '🌙')} ${idojaras.fok} °C</span>` : '';
  panel.innerHTML = `<button type="button" class="lapfej" data-act="nagyit" aria-expanded="${nagyLista}">${nagyLista ? '▾ ' + t('Kicsinyítés') : `<span class="lfcim">${t('Jelölések')} (${vis.length + osmVis.length})</span>${idoKicsi}<span class="lfnyil">▴</span>`}</button>
  <h2>${t('Merre gördüljünk?')}</h2>
  <div id="idoHely">${idoHtml()}</div>
  <button type="button" class="ajgomb" data-act="ajanlo">✨ ${t('Hova menjünk ma?')}<small>${t('3 ötlet a közelben az idő és a nyitvatartás szerint')}</small></button>
  <div id="kihivasHely">${kihivasHtml(kihivas)}</div>
  <div id="kerdoivHely">${kerdoivKartya()}</div>
  <p class="sub bevezeto">${t('Babakocsis szülők térképe: itt jelöljük egymásnak, hol lehet kényelmesen tolni a babakocsit, hol akad el, és hol van jó játszótér vagy pelenkázó.')} ${user ? t('Koppints egy színes vonalra vagy tűre a térképen, vagy jelölj be újat.') : t('Koppints egy színes vonalra vagy tűre a térképen. Jelölni belépés után tudsz.')}</p>
  ${appban ? '' : `<button type="button" class="telefonra" data-act="telefon">📱 ${t('Telepítsd a telefonodra')}</button>`}
  <div class="filters">${['g', 'y', 'r'].map(s => `<button type="button" class="fb st-${s}" data-act="flt" data-s="${s}" aria-pressed="${flt[s]}">${t(ST[s])} (${cnt(s)})</button>`).join('')}${Object.entries(HELYEK).map(([k, h]) => `<button type="button" class="fb jt" data-act="flt" data-s="${k}" aria-pressed="${flt[k]}">${t(h.tobb)} (${cnt(k)})</button>`).join('')}</div>
  <h3>${t('Ezen a térképrészleten')} (${vis.length})</h3>
  <ul class="list">${vis.length ? vis.slice(0, 100).map(it => `<li><button type="button" class="st-${it.allapot}" data-act="open" data-id="${esc(it.id)}"><i class="dot${HELYEK[it.tipus] ? ' jt' : ''}"></i><b>${esc(it.nev)}</b><span class="stars">${it.ertekeles_db ? starStr(it.atlag) : ''}</span><small>${t(TIPUS[it.tipus])}${HELYEK[it.tipus] ? ' · ' + stNev(it.tipus, it.allapot) : ''}${it.cimkek.length ? ' · ' + it.cimkek.map(c => esc(t(c))).join(', ') : ''} · ${t('{0} hozzászólás', it.hozzaszolas_db)}</small></button></li>`).join('')
    : `<li class="box">${t('Itt még nincs jelölés.')} ${user ? t('Legyél te az első: „+ Új jelölés”.') : t('Lépj be, és legyél te az első!')}</li>`}</ul>
  ${osmVis.length ? `<h3>${t('Az OpenStreetMapből, még értékeletlen')} (${osmVis.length})</h3>
  <ul class="list">${osmVis.slice(0, 60).map(it => `<li><button type="button" class="osm" data-act="open" data-id="${esc(it.id)}"><i class="dot jt osm"></i><b>${esc(osmNev(it))}</b><span></span><small>${t(TIPUS[it.tipus])}${it.cimkek.length ? ' · ' + it.cimkek.map(c => esc(t(c))).join(', ') : ''}</small></button></li>`).join('')}</ul>` : ''}
  ${map.getZoom() < 11 ? `<p class="small">${t('Nagyíts rá egy településre, hogy lásd a jelöléseket.')}</p>` : map.getZoom() < 13 && osmAdat ? `<p class="small">${t('Nagyíts közelebb, hogy az OpenStreetMap játszótereit, pelenkázóit és liftjeit is lásd.')}</p>` : ''}
  <p class="small" style="margin-top:20px"><a href="adatvedelem.html">${t('Adatkezelési tájékoztató')}</a> · ${t('Térkép:')} © ${t('OpenStreetMap-közreműködők')}</p>`;
}

/* ---------- részletek ---------- */
let detSeq = 0;
// Bababarát partner (az admin jelöli ki): logó, bemutatkozás, kedvezmény, weboldal
function partnerDoboz(it) {
  const p = it.partner_info || {};
  const logo = p.logo ? `${SB_URL}/storage/v1/object/public/tartalom/${p.logo.split('/').map(encodeURIComponent).join('/')}` : '';
  const link = /^https?:\/\//.test(p.link || '') ? p.link : '';
  return `<div class="partnerdoboz">${logo ? `<img src="${esc(logo)}" alt="" loading="lazy">` : '<span class="pcsillag">⭐</span>'}
    <div><b>⭐ ${t('Bababarát partner')}</b>${p.leiras ? `<p>${esc(p.leiras)}</p>` : ''}${p.kedvezmeny ? `<p>🎁 <b>${t('Kedvezmény:')}</b> ${esc(p.kedvezmeny)}</p>` : ''}${p.telefon ? `<p>📞 <a href="tel:${esc(p.telefon.replace(/[^+\d]/g, ''))}">${esc(p.telefon)}</a></p>` : ''}
    ${link ? `<p><a href="${esc(link)}" target="_blank" rel="noopener">${t('Weboldal')} ↗</a></p>` : ''}</div></div>`;
}
async function renderDetail() {
  const it = items.get(sel);
  if (!it) { view = 'list'; return render(); }
  const seq = ++detSeq;
  const sajat = user && it.szerzo === user.id, mod = profil?.moderator;
  // az OpenStreetMapből jövő, még nem értékelt hely
  if (it.osm) {
    panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a listához')}</button>
    <div><span class="pill osm">${t('OpenStreetMap-adat')}</span><span class="kind">${t(it.vf ? VEND_FAJTA[it.vf] : TIPUS[it.tipus])}</span></div>
    <h2>${esc(osmNev(it))}</h2>
    <div class="row" style="margin:4px 0 10px"><button type="button" class="btn pri" data-act="utnyit">🧭 ${t('Vezess oda')}</button><button type="button" class="btn" data-act="megoszt">🔗 ${t('Megosztás')}</button></div>
    ${it.cimkek.length ? `<div class="chips">${it.cimkek.map(c => `<span class="chip">${esc(t(c))}</span>`).join('')}</div>` : ''}
    ${nyitvaHtml(it)}
    ${liftDoboz(it)}
    <p class="box">${it.vf ? t('Ezt a helyet az OpenStreetMap önkéntesei rögzítették. A Gördülünkön még senki nem értékelte, mennyire családbarát: befér-e a babakocsi, van-e pelenkázó, etetőszék. Ha jártál itt, értékeld!') : t('Ezt a helyet az OpenStreetMap önkéntesei rögzítették, a Gördülünkön még senki nem értékelte. Ha jártál itt, értékeld, hogy a többi szülő is tudja, milyen!')}</p>
    ${partnerFiok ? '' : `<div class="row"><button type="button" class="btn pri" data-act="osmErt">⭐ ${t('Értékelem')}</button></div>`}
    ${partnerSor(it)}
    <p class="small" style="margin-top:16px"><a href="${esc(osmLink(it))}" target="_blank" rel="noopener">${t('Megnézem az OpenStreetMapen')}</a> · ${t('Adatok:')} © ${t('OpenStreetMap-közreműködők')}</p>`;
    return;
  }
  // net nélkül mentett, még fel nem töltött jelölés
  if (it.helyi) {
    panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a listához')}</button>
    <div><span class="pill st-${it.allapot}">${stNev(it.tipus, it.allapot)}</span><span class="kind">${t(TIPUS[it.tipus])}</span></div>
    <h2>${esc(it.nev)}</h2>
    <p class="box">⏳ ${t('Ez a jelölés még csak ezen az eszközön van. Amint lesz internet, automatikusan feltöltöm.')}</p>
    ${it.cimkek.length ? `<div class="chips">${it.cimkek.map(c => `<span class="chip">${esc(t(c))}</span>`).join('')}</div>` : ''}
    ${it.leiras ? `<p class="desc">${esc(it.leiras)}</p>` : ''}
    <div class="row" style="margin-top:20px"><button type="button" class="btn danger" data-act="helyiTorol">${t('Mégse töltsd fel')}</button></div>`;
    return;
  }
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a listához')}</button>
  <div><span class="pill st-${it.allapot}">${stNev(it.tipus, it.allapot)}</span><span class="kind">${t(TIPUS[it.tipus])}</span>${it.rejtett ? `<span class="kind">· ${t('elrejtve')}</span>` : ''}</div>
  <h2>${esc(it.nev)}</h2>
  ${pushKerdesHtml()}
  ${it.partner ? partnerDoboz(it) : ''}
  ${partnerSor(it)}
  <div class="row" style="margin:4px 0 10px"><button type="button" class="btn pri" data-act="utnyit">🧭 ${t('Vezess oda')}</button><button type="button" class="btn" data-act="megoszt">🔗 ${t('Megosztás')}</button>${tag() ? `<button type="button" class="btn" data-act="mentNyit">${mentesek.has(it.id) ? '★ ' + t('Mentve') : '☆ ' + t('Mentés')}</button>` : ''}</div>
  <div id="mentHely"></div>
  ${it.foto_ut ? `<figure><img src="${esc(fotoUrl(it.foto_ut))}" crossorigin="anonymous" alt="${t('Fotó:')} ${esc(it.nev)}" loading="lazy"></figure>` : ''}
  <p class="small jelolte" style="margin-top:8px"><span id="szerzoAv"></span>${t('Jelölte:')} ${esc(it.szerzo_nev)}, ${mikor(it.letrehozva)}</p>
  ${it.lejar ? `<p class="box lejarbox">${lejart(it) ? '✅ ' + t('Ez az akadály már lejárt vagy megszűnt, a térképen nem látszik.') : '⏳ ' + t('Ideiglenes: {0} eltűnik a térképről, hacsak valaki meg nem erősíti, hogy még ott van.', hatraSzoveg(it.lejar))}</p>` : ''}
  ${it.cimkek.length ? `<div class="chips">${it.cimkek.map(c => `<span class="chip">${esc(t(c))}</span>`).join('')}</div>` : ''}
  ${nyitvaHtml(it)}
  ${liftDoboz(it)}
  ${it.leiras ? `<p class="desc">${esc(it.leiras)}</p>` : ''}
  <div id="helyAkcio"></div>
  <div id="helyProg"></div>
  <div class="rate"><big>${it.ertekeles_db ? tizedes(String(it.atlag)) : '–'}</big><div><div class="stars">${starStr(it.atlag)}</div><div class="small">${t('{0} értékelés', it.ertekeles_db)}</div></div></div>
  <div class="my" id="my">${user ? t('Te értékelésed:') + [1, 2, 3, 4, 5].map(i => `<button type="button" data-act="rate" data-v="${i}" aria-label="${t('{0} csillag', i)}">★</button>`).join('') : t('Értékelni belépés után tudsz.')}</div>
  <h3>${t('Még mindig így van?')}</h3>
  <div class="valid"><button type="button" data-act="vote" data-v="1">✔ ${t('Ma is így van')} (${it.igy_van_db})</button><button type="button" data-act="vote" data-v="0">✖ ${t('Már nem így van')} (${it.mar_nem_db})</button></div>
  ${it.utoljara_megerositve ? `<p class="small friss${elavult(it) ? ' regi' : ''}">${t('Utoljára megerősítve: {0}', mikor(it.utoljara_megerositve))}${it.utoljara_mar_nem && new Date(it.utoljara_mar_nem) > new Date(it.utoljara_megerositve) ? ' · ' + t('„Már nem” jelzés: {0}', mikor(it.utoljara_mar_nem)) : ''}${elavult(it) ? ' · ' + t('lehet, hogy már nem friss') : ''}</p>` : ''}
  ${it.mar_nem_db >= 3 && it.mar_nem_db > it.igy_van_db ? `<p class="small" style="margin-top:8px">${t('Többen jelezték, hogy már nem így van.')}</p>` : ''}
  <h3>${t('Hozzászólások')} (${it.hozzaszolas_db})</h3>
  <div id="coms"><p class="small">${t('Betöltés…')}</p></div>
  ${partnerFiok ? '' : user ? `<label class="f" for="ctext">${t('Új hozzászólás')}</label><textarea id="ctext" maxlength="1000" placeholder="${t(HELYEK[it.tipus]?.hsz || 'Milyen volt itt babakocsival?')}"></textarea>
  <div id="cprev"></div>
  <p class="msg" id="cMsg"></p><div class="row"><button type="button" class="btn pri" data-act="com">${t('Küldés')}</button><label class="btn">📷 ${t('Fotó')}<input type="file" id="cfoto" accept="image/*" hidden></label></div>` : `<p class="box">${t('Hozzászólni belépés után tudsz.')} <button type="button" class="link" data-act="auth" style="padding:0;min-height:0">${t('Belépés')}</button></p>`}
  <div class="row" style="margin-top:20px">
    ${tag() && !sajat ? `<button type="button" class="link" data-act="report">${t('Jelentés a moderátornak')}</button>` : ''}
    ${(sajat || mod) && it.tipus === 'szakasz' && it.geom.coordinates.length <= 25 ? `<button type="button" class="btn" data-act="igazit">${t('Igazítás az úthoz')}</button>` : ''}
    ${sajat || mod ? `<button type="button" class="btn" data-act="szerk">✏️ ${t('Szerkesztés')}</button><button type="button" class="btn danger" data-act="del">${t('Jelölés törlése')}</button>` : ''}
    ${mod && !sajat ? `<button type="button" class="btn" data-act="hide">${it.rejtett ? t('Megjelenítés') : t('Elrejtés')}</button>` : ''}
  </div><div id="repBox"></div>`;
  const [coms, mine] = await Promise.all([
    sb.from('hozzaszolasok').select('id,szoveg,letrehozva,szerzo,rejtett,foto_ut,profiles!hozzaszolasok_szerzo_fkey(nev,avatar),hasznos(count)').eq('jeloles', it.id).order('letrehozva'),
    user ? Promise.all([
      sb.from('ertekelesek').select('csillag').eq('jeloles', it.id).eq('szerzo', user.id).maybeSingle(),
      sb.from('megerositesek').select('igy_van').eq('jeloles', it.id).eq('szerzo', user.id).maybeSingle()
    ]) : null
  ]);
  if (seq !== detSeq || view !== 'detail') return;
  partnerMegnez(it); helyProgramok(it); helyAkciok(it);
  sb.from('profiles').select('avatar').eq('id', it.szerzo).maybeSingle().then(({data}) => { const s = $('szerzoAv'); if (s && seq === detSeq && data) s.innerHTML = avatarSvg(data.avatar, 24); });
  // net nélkül a legutóbb eltett hozzászólások és saját értékelés; neten eltesszük őket
  let comL = coms.data, comHiba = coms.error, enMentett = null, comNincs = false;
  if (comHiba && halozatHiba(comHiba)) {
    comL = []; comHiba = null; comNincs = true;
    try { const m = await tar.get('hozzaszolasok', it.id); if (m) { comL = m; comNincs = false; } enMentett = await tar.get('hozzaszolasok', 'en:' + it.id); } catch (e) {}
    if (seq !== detSeq || view !== 'detail') return;
  } else if (!comHiba) tar.tesz('hozzaszolasok', comL, it.id).catch(() => {});
  const varo = sajatSor().filter(s => s.tip === 'hsz' && s.jeloles === it.id);
  // „Ez segített”: amiket én jelöltem
  let enHasznos = new Set();
  if (user && comL?.length && !comNincs) {
    const {data: h} = await sb.from('hasznos').select('hozzaszolas').eq('szerzo', user.id).in('hozzaszolas', comL.map(c => c.id));
    if (seq !== detSeq || view !== 'detail') return;
    enHasznos = new Set((h || []).map(x => x.hozzaszolas));
  }
  const hDb = c => c.hasznos?.[0]?.count || 0;
  $('coms').innerHTML = comHiba ? `<p class="msg">${esc(hibaSzoveg(comHiba))}</p>`
    : comL.length || varo.length ? comL.map(c => `<div class="com">${avatarSvg(c.profiles?.avatar, 28)}<b>${esc(c.profiles?.nev || t('Névtelen'))}</b><span>${mikor(c.letrehozva)}${c.rejtett ? ' · ' + t('elrejtve') : ''}</span><p>${esc(c.szoveg)}</p>
      ${c.foto_ut ? `<img class="hszfoto" src="${esc(fotoUrl(c.foto_ut))}" crossorigin="anonymous" alt="${t('Fotó a hozzászóláshoz')}" loading="lazy" data-act="hszFotoNagy">` : ''}
      ${user && c.szerzo !== user.id ? `<button type="button" class="hasznos${enHasznos.has(c.id) ? ' on' : ''}" data-act="hasznos" data-id="${esc(c.id)}" aria-pressed="${enHasznos.has(c.id)}">👍 ${t('Ez segített')}${hDb(c) ? ` (${hDb(c)})` : ''}</button>` : hDb(c) ? `<span class="small">👍 ${t('{0} embernek segített', hDb(c))}</span>` : ''}
      ${user && (c.szerzo === user.id || mod) ? `<button type="button" class="link" data-act="comDel" data-id="${esc(c.id)}" style="padding:4px 0;min-height:32px">${t('Törlés')}</button>` : ''}
      ${user && c.szerzo !== user.id ? `<button type="button" class="link" data-act="comRep" data-id="${esc(c.id)}" style="padding:4px 0;min-height:32px;margin-left:12px">${t('Jelentés')}</button>` : ''}</div>`).join('')
      + varo.map(s => `<div class="com var">${avatarSvg(profil?.avatar, 28)}<b>${esc(profil?.nev || t('Névtelen'))}</b><span>⏳ ${t('feltöltésre vár')}</span><p>${esc(s.szoveg)}</p></div>`).join('')
      + (comNincs ? `<p class="small">${t('A hozzászólások net nélkül nem tölthetők be.')}</p>` : '')
    : comNincs ? `<p class="small">${t('A hozzászólások net nélkül nem tölthetők be.')}</p>` : `<p class="small">${(partnerFiok ? t('Még nincs hozzászólás.') : t('Még nincs hozzászólás. Írd meg elsőként, milyen itt babakocsival.'))}</p>`;
  const cf = $('cfoto');
  if (cf) cf.onchange = async () => {
    const f = cf.files[0]; if (!f) return;
    $('cprev').innerHTML = `<p class="small">${t('Fotó feldolgozása…')}</p>`;
    try { const k = await kepKicsinyit(f); comFoto = k.blob; $('cprev').innerHTML = `<div class="cprev"><img src="${k.prev}" alt="${t('Előnézet')}"><button type="button" class="link" data-act="cfotoTorol">${t('Fotó eltávolítása')}</button></div>${arcUzenet(k.arcok) ? `<p class="small">${arcUzenet(k.arcok)}</p>` : ''}`; }
    catch (e) { $('cMsg').textContent = t('Ezt a képet nem tudom megnyitni. Próbálj JPG-t vagy PNG-t.'); }
  };
  comFoto = null;
  if (mine) {
    let r = mine[0].data?.csillag || 0, v = mine[1].data;
    if (mine[0].error || mine[1].error) { r = enMentett?.r || 0; v = enMentett?.v ?? null; }
    else tar.tesz('hozzaszolasok', {r, v}, 'en:' + it.id).catch(() => {});
    // a még fel nem töltött saját értékelés / megerősítés
    const vr = sajatSor().find(s => s.tip === 'ert' && s.jeloles === it.id), vm = sajatSor().find(s => s.tip === 'megerosit' && s.jeloles === it.id);
    if (vr) r = vr.csillag;
    if (vm) v = vm.v === null ? null : {igy_van: vm.v};
    panel.querySelectorAll('[data-act=rate]').forEach(b => b.classList.toggle('on', +b.dataset.v <= r));
    panel.dataset.myRate = r;
    panel.dataset.myVote = v ? (v.igy_van ? '1' : '0') : '';
    panel.querySelectorAll('[data-act=vote]').forEach(b => b.classList.toggle('on', v && b.dataset.v === (v.igy_van ? '1' : '0')));
  }
}
let comFoto = null;
function kepKicsinyit(f, max = 1280) {
  return new Promise((ok, hiba) => {
    const url = URL.createObjectURL(f), im = new Image();
    im.onload = async () => {
      const sc = Math.min(1, max / Math.max(im.width, im.height)), cv = document.createElement('canvas');
      cv.width = Math.round(im.width * sc); cv.height = Math.round(im.height * sc);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      const arcok = await arcElmos(cv);
      cv.toBlob(b => b ? ok({blob: b, prev: cv.toDataURL('image/jpeg', .6), arcok}) : hiba(new Error('kép')), 'image/jpeg', .82);
    };
    im.onerror = () => { URL.revokeObjectURL(url); hiba(new Error('kép')); };
    im.src = url;
  });
}
function open(id) {
  const prev = sel; sel = id; view = 'detail';
  if (prev && items.get(prev)) drawItem(items.get(prev));
  if (items.get(id)) drawItem(items.get(id));
  render(); panel.scrollTop = 0;
}
function repForm(kind, id) {
  $('repBox').innerHTML = `<div class="box"><label class="f" for="repOk" style="margin-top:0">${t('Mi a gond vele?')}</label><textarea id="repOk" maxlength="500" placeholder="${t('pl. arc látszik a képen, sértő hozzászólás, nem igaz')}"></textarea>
  <p class="msg" id="repMsg"></p><div class="row"><button type="button" class="btn pri" data-act="repSend" data-k="${kind}" data-id="${esc(id)}">${t('Jelentés küldése')}</button></div></div>`;
  $('repOk').focus();
}

/* ---------- útvonal: a vonal kövesse az utat ---------- */
// FOSSGIS gyalogos útvonaltervező (OpenStreetMap-adatokból): a koppintott pontokat utakon át köti össze
const UT_URL = 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/';
async function utvonal(wps) {
  if (wps.length < 2) return wps.slice();
  const r = await fetch(UT_URL + wps.map(p => p[1] + ',' + p[0]).join(';') + '?overview=full&geometries=geojson');
  const j = await r.json();
  if (j.code !== 'Ok' || !j.routes || !j.routes[0]) throw new Error(j.message || 'nincs útvonal');
  return j.routes[0].geometry.coordinates.map(c => [+c[1].toFixed(6), +c[0].toFixed(6)]);
}
// Ramer–Douglas–Peucker egyszerűsítés, hogy a vonal legfeljebb `max` pontból álljon
function egyszerusit(pts, max = 200) {
  if (pts.length <= max) return pts;
  const rdp = (a, eps) => {
    if (a.length < 3) return a;
    const [y1, x1] = a[0], [y2, x2] = a[a.length - 1], dx = x2 - x1, dy = y2 - y1, h = Math.hypot(dx, dy) || 1e-12;
    let mi = 0, md = 0;
    for (let i = 1; i < a.length - 1; i++) { const d = Math.abs(dy * a[i][1] - dx * a[i][0] + x2 * y1 - y2 * x1) / h; if (d > md) { md = d; mi = i; } }
    return md > eps ? rdp(a.slice(0, mi + 1), eps).slice(0, -1).concat(rdp(a.slice(mi), eps)) : [a[0], a[a.length - 1]];
  };
  let eps = 0.000005, out = pts;
  while (out.length > max) { out = rdp(pts, eps); eps *= 2; }
  return out;
}
let utSeq = 0;
async function frissitUt() {
  const seq = ++utSeq, d = draft;
  if (!d || d.t !== 'szakasz') return;
  if (!d.koveti || d.wps.length < 2) { d.pts = d.wps.slice(); d.utHiba = ''; d.keres = false; upNew(); return; }
  d.keres = true; upNew();
  try { const p = await utvonal(d.wps); if (seq !== utSeq || d !== draft) return; d.pts = p; d.utHiba = ''; }
  catch (e) { if (seq !== utSeq || d !== draft) return; d.pts = d.wps.slice(); d.utHiba = t('Az útvonaltervező most nem érhető el, ezért egyenessel kötöttem össze a pontokat.'); }
  d.keres = false; upNew();
}

/* ---------- odavezetés egy helyhez (játszótér, pelenkázó, szoptatóhely, lift…) ---------- */
// Valhalla útvonaltervező (FOSSGIS, OpenStreetMap-adatokból; kulcs nélkül, böngészőből hívható).
// Babakocsival kerekesszékes gyalogos profillal tervez: kerüli a lépcsőt, a meredek és a rossz
// burkolatú utat, és a felhasználók „Nem járható” jelöléseit is kikerüli.
const VH_URL = 'https://valhalla1.openstreetmap.de/route';
const UTMOD = {
  baba: {nev: 'Babakocsival', jel: '👶', szin: '#1d2bd8'}
};
const utLayer = L.layerGroup().addTo(map);
let ut = null, utKerSeq = 0;
try { var utModMentett = localStorage.getItem('gordulo-utmod'); } catch (e) {}

function utPont(it) {
  const c = it.tipus === 'szakasz' ? it.geom.coordinates[Math.floor(it.geom.coordinates.length / 2)] : it.geom.coordinates;
  return [c[1], c[0]];
}
function startUt(it) {
  ut = {celId: it.id, cel: utPont(it), celNev: it.osm ? osmNev(it) : it.nev, mod: 'baba',
    start: ut?.start || null, startNev: ut?.startNev || '', valaszt: false, keres: false, hiba: '', ered: null};
  view = 'ut'; render(); panel.scrollTop = 0;
  if (ut.start) utTervez();
}
// Google-féle polyline, 6 tizedesjegy (Valhalla)
function dekodol(s) {
  const out = []; let i = 0, lat = 0, lng = 0;
  while (i < s.length) {
    for (const k of [0, 1]) {
      let sh = 0, r = 0, b;
      do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
      const d = r & 1 ? ~(r >> 1) : r >> 1;
      if (k === 0) lat += d; else lng += d;
    }
    out.push([lat / 1e6, lng / 1e6]);
  }
  return out;
}
const tavM = (a, b) => { const k = Math.cos(a[0] * Math.PI / 180); return Math.hypot(a[0] - b[0], (a[1] - b[1]) * k) * 111320; };
// a felhasználók által „Nem járható”-nak jelölt pontok és szakaszok, a két végpont környékén
function kerulendo(a, b) {
  const s = [Math.min(a[0], b[0]) - .02, Math.min(a[1], b[1]) - .03, Math.max(a[0], b[0]) + .02, Math.max(a[1], b[1]) + .03];
  const out = [];
  for (const it of items.values()) {
    const szuk = kocsi === 'iker' && it.allapot === 'y' && !HELYEK[it.tipus] && it.cimkek?.some(c => KESKENY.includes(c));
    const rosszLift = it.tipus === 'lift' && liftJel(it)?.mukodik === false;
    if (!rosszLift && ((it.allapot !== 'r' && !szuk) || (HELYEK[it.tipus] && it.tipus !== 'akadaly') || it.rejtett || lejart(it))) continue;
    const pts = it.tipus === 'szakasz' ? it.geom.coordinates.map(ll) : [ll(it.geom.coordinates)];
    const k = Math.max(1, Math.ceil(pts.length / 6));
    pts.forEach((p, i) => { if ((i % k === 0 || i === pts.length - 1) && p[0] > s[0] && p[0] < s[2] && p[1] > s[1] && p[1] < s[3]) out.push({lat: p[0], lon: p[1]}); });
  }
  // a cél és az indulás közvetlen közelét nem zárjuk ki, különben oda sem lehetne eljutni
  return out.filter(p => tavM([p.lat, p.lon], a) > 40 && tavM([p.lat, p.lon], b) > 40).slice(0, 60);
}
function vhKeres(mod, a, b, kerul, kerekes = true) {
  const c = {
    baba: ['pedestrian', {pedestrian: kocsi === 'terep'
      ? {step_penalty: 900, use_hills: 0.4, max_hiking_difficulty: 2, use_tracks: 0.7, walking_speed: 4.5, alley_factor: 2, use_ferry: 0.3}
      : Object.assign(kerekes ? {type: 'wheelchair'} : {}, {step_penalty: 1200, use_hills: 0.05, max_hiking_difficulty: 1, walking_speed: 4, alley_factor: 3, driveway_factor: 5, use_ferry: 0.3}, kocsi === 'iker' ? {alley_factor: 5, use_living_streets: 0.2} : {})}],
    gyalog: ['pedestrian', {pedestrian: {max_hiking_difficulty: 2}}],
    bicikli: ['bicycle', {bicycle: {bicycle_type: 'Hybrid', use_roads: 0.3}}],
    auto: ['auto', {}]
  }[mod];
  const q = {locations: [{lat: a[0], lon: a[1]}, {lat: b[0], lon: b[1]}], costing: c[0], costing_options: c[1],
    directions_options: {language: NYELV[nyelv].vh, units: 'kilometers'}};
  if (kerul.length) q.exclude_locations = kerul;
  const ac = new AbortController(); setTimeout(() => ac.abort(), 20000);
  return fetch(VH_URL + '?json=' + encodeURIComponent(JSON.stringify(q)), {signal: ac.signal}).then(async r => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.trip) { const e = new Error(j.error || 'nincs útvonal'); e.kod = j.error_code; throw e; }
    return j.trip;
  });
}
/* ---------- letölthető offline térkép (PMTiles, docs/terkep/) ---------- */
// Egy egész város vektoros térképe egy fájlban. Letöltés után a gordulo-terkep tárolóba kerül, és a service worker
// szolgálja ki; net nélkül a hiányzó csempék helyén ez látszik (a megnézett csempék fölötte maradnak).
const TERKEP_CACHE = 'gordulo-terkep';
let terkepLista = [], terkepMeg = {}, terkepFolyamat = {}, vektorRetegek = {};
const terkepUrl = tk => new URL('terkep/' + tk.id + '.pmtiles', location.href).href;
async function terkepAllapot() {
  try { const j = await (await fetch('terkep/lista.json', {cache: 'no-cache'})).json(); terkepLista = j.terkepek || []; localStorage.setItem('gordulo-terkeplista', JSON.stringify(terkepLista)); }
  catch (e) { try { terkepLista = JSON.parse(localStorage.getItem('gordulo-terkeplista')) || []; } catch (x) {} }
  try { const c = await caches.open(TERKEP_CACHE); for (const tk of terkepLista) terkepMeg[tk.id] = !!(await c.match(terkepUrl(tk))); } catch (e) {}
  vektorFrissit();
  if (view === 'beall') renderBeall();
}
function vektorFrissit() {
  for (const tk of terkepLista) {
    const kell = offline && terkepMeg[tk.id] && typeof protomapsL !== 'undefined';
    if (kell && !vektorRetegek[tk.id]) {
      try {
        vektorRetegek[tk.id] = protomapsL.leafletLayer({url: terkepUrl(tk), flavor: document.documentElement.classList.contains('sotet') ? 'dark' : 'light',
          lang: nyelv, maxDataZoom: tk.maxz, zIndex: 0, bounds: L.latLngBounds([tk.keret[0], tk.keret[1]], [tk.keret[2], tk.keret[3]]),
          attribution: '© <a href="https://www.openstreetmap.org/copyright">' + t('OpenStreetMap-közreműködők') + '</a> · Protomaps'}).addTo(map);
      } catch (e) {}
    } else if (!kell && vektorRetegek[tk.id]) { map.removeLayer(vektorRetegek[tk.id]); delete vektorRetegek[tk.id]; }
  }
}
async function terkepLetolt(tk) {
  if (terkepFolyamat[tk.id] != null) return;
  terkepFolyamat[tk.id] = 0; renderBeall();
  try {
    try { await navigator.storage?.persist?.(); } catch (e) {}       // ne törölje a böngésző helyhiány miatt
    const r = await fetch(terkepUrl(tk), {cache: 'no-store'});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const ossz = +r.headers.get('content-length') || tk.meret, ol = r.body.getReader(), darabok = [];
    let kesz = 0, utolso = 0;
    for (;;) {
      const {done, value} = await ol.read(); if (done) break;
      darabok.push(value); kesz += value.length;
      const pct = Math.min(99, Math.floor(kesz / ossz * 100));
      if (pct !== utolso) { utolso = pct; terkepFolyamat[tk.id] = pct; if (view === 'beall') { const e = $('tk-' + tk.id); if (e) e.textContent = pct + '%'; } }
    }
    const blob = new Blob(darabok, {type: 'application/octet-stream'});
    await (await caches.open(TERKEP_CACHE)).put(terkepUrl(tk), new Response(blob, {headers: {'Content-Type': 'application/octet-stream', 'Content-Length': String(blob.size)}}));
    navigator.serviceWorker?.controller?.postMessage({terkep: true});
    terkepMeg[tk.id] = true;
  } catch (e) { terkepHiba = t('A térkép letöltése nem sikerült:') + ' ' + (e.message || e); }
  delete terkepFolyamat[tk.id];
  vektorFrissit();
  if (view === 'beall') renderBeall();
}
let terkepHiba = '';
async function terkepTorol(tk) {
  try { await (await caches.open(TERKEP_CACHE)).delete(terkepUrl(tk)); } catch (e) {}
  navigator.serviceWorker?.controller?.postMessage({terkep: true});
  terkepMeg[tk.id] = false; vektorFrissit(); renderBeall();
}
const mb = b => tizedes((b / 1e6).toFixed(b < 1e7 ? 1 : 0)) + ' MB';
function terkepBeallitas() {
  if (!terkepLista.length) return `<p class="small">${t('Most nincs letölthető offline térkép.')}</p>`;
  return `<p class="small">${t('Egy egész város térképe, hogy net nélkül is lásd, merre mész (nem csak ott, ahol már jártál a térképen). Net nélkül magától megjelenik.')}</p>
  ${terkepLista.map(tk => `<div class="row" style="align-items:center"><b style="min-width:110px">${esc(tk.nev)}</b>
    ${terkepFolyamat[tk.id] != null ? `<span class="small">${t('Letöltés…')} <span id="tk-${esc(tk.id)}">${terkepFolyamat[tk.id]}%</span></span>`
      : terkepMeg[tk.id] ? `<span class="small">✅ ${t('Letöltve')} (${mb(tk.meret)})</span><button type="button" class="btn" data-act="tkTorol" data-id="${esc(tk.id)}">${t('Törlés')}</button>`
      : `<button type="button" class="btn" data-act="tkLetolt" data-id="${esc(tk.id)}">⬇️ ${t('Letöltés')} (${mb(tk.meret)})</button>`}</div>`).join('')}
  ${terkepHiba ? `<p class="msg">${esc(terkepHiba)}</p>` : ''}`;
}

/* ---------- offline útvonaltervezés: úthálózat letöltése és tervezés (uthalo.js) ---------- */
// Net mellett a megnézett környékek (kb. 2×2 km-es cellák) gyalogos úthálózatát letöltjük az OpenStreetMapből (Overpass API),
// és az eszközön eltesszük; net nélkül ebből tervezünk. Cellánként egyszer, 60 naponként frissítve; legfeljebb UH_MAX cella.
// több nyilvános Overpass-szerver: ha az egyik túlterhelt vagy hibás, a következővel próbálkozunk
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const UH_MAX = 150, UH_FRISS = 60 * 86400e3;
let uhMeta = {}, uhSor = [], uhFut = false;
try { uhMeta = JSON.parse(localStorage.getItem('gordulo-uthalo')) || {}; } catch (e) {}
const uhBe = () => { try { return localStorage.getItem('gordulo-uthalo-be') !== '0'; } catch (e) { return true; } };
const uhMentMeta = () => { try { localStorage.setItem('gordulo-uthalo', JSON.stringify(uhMeta)); } catch (e) {} };
function uhKell(kulcsok) {
  if (!uhBe() || !navigator.onLine) return;
  for (const k of kulcsok) if ((!uhMeta[k] || uhMeta[k].v !== Uthalo.VERZIO || Date.now() - uhMeta[k].ido > UH_FRISS) && !uhSor.includes(k)) uhSor.push(k);
  uhFuttat();
}
// a látott terület cellái (utcaszintű nagyításnál)
function uhNezet() {
  if (map.getZoom() < 14) return;
  const b = map.getBounds(), k = Uthalo.cellak(b.getSouth(), b.getWest(), b.getNorth(), b.getEast()).filter(c => { const [d, ny, e, kk] = Uthalo.cellaKeret(c); return magyarE([(d + e) / 2, (ny + kk) / 2]) || magyarE([d, ny]) || magyarE([e, kk]); });
  if (k.length <= 9) uhKell(k);
}
// egy (neten tervezett) útvonal menti cellák, hogy visszafelé vagy letérés után net nélkül is menjen
function uhUtvonal(pts) {
  const k = new Set(); pts.forEach((p, i) => { if (i % 5 === 0 || i === pts.length - 1) k.add(Uthalo.cella(p[0], p[1])); });
  if (k.size <= 30) uhKell([...k]);
}
async function uhFuttat() {
  if (uhFut) return; uhFut = true;
  let vegpont = 0, hibak = 0;
  while (uhSor.length && navigator.onLine && uhBe() && hibak < 4) {
    const k = uhSor[0];
    try {
      const ac = new AbortController(), ido = setTimeout(() => ac.abort(), 60000);
      const r = await fetch(OVERPASS[vegpont], {method: 'POST', body: 'data=' + encodeURIComponent(Uthalo.lekeres(k)), headers: {'Content-Type': 'application/x-www-form-urlencoded'}, signal: ac.signal});
      clearTimeout(ido);
      if (!r.ok) throw new Error('overpass ' + r.status);
      const w = Uthalo.tomorit(await r.json());
      await tar.tesz('uthalo', w, k);
      uhMeta[k] = {ido: Date.now(), db: w.w.length, v: Uthalo.VERZIO};
      // a legrégebbiek törlése, ha túl sok
      const kk = Object.keys(uhMeta).sort((a, b) => uhMeta[a].ido - uhMeta[b].ido);
      if (kk.length > UH_MAX) { const torol = kk.slice(0, kk.length - UH_MAX); await tar.torol('uthalo', torol); torol.forEach(x => delete uhMeta[x]); }
      uhMentMeta();
      uhSor.shift(); hibak = 0;
      if (view === 'beall') renderBeall();
      await new Promise(ok => setTimeout(ok, 1500));       // kíméljük az Overpass-szervert
    } catch (e) {
      hibak++; vegpont = (vegpont + 1) % OVERPASS.length;
      await new Promise(ok => setTimeout(ok, 8000 * hibak));
    }
  }
  if (hibak >= 4) uhSor = [];
  uhFut = false;
  if (view === 'beall') renderBeall();
}
async function offlineTervez(a, b) {
  const pad = 0.006;
  const kulcsok = Uthalo.cellak(Math.min(a[0], b[0]) - pad, Math.min(a[1], b[1]) - pad * 1.5, Math.max(a[0], b[0]) + pad, Math.max(a[1], b[1]) + pad * 1.5);
  if (kulcsok.length > 60) return {hiba: 'messze'};
  if (!uhMeta[Uthalo.cella(a[0], a[1])] || !uhMeta[Uthalo.cella(b[0], b[1])]) return {hiba: 'nincsadat'};   // az indulás vagy a cél környéke nincs letöltve
  const cl = [];
  for (const k of kulcsok) { if (!uhMeta[k]) continue; try { const w = await tar.get('uthalo', k); if (w) cl.push(w); } catch (e) {} }
  if (!cl.length) return {hiba: 'nincsadat'};
  // a „Nem járható” és „Nehézkes” jelölések pontjai (ezek közelében drágább az út)
  const kerul = {r: [], y: []};
  for (const it of items.values()) {
    if (HELYEK[it.tipus] || it.rejtett || it.allapot === 'g' || it.helyi) continue;
    (it.tipus === 'szakasz' ? it.geom.coordinates.map(ll) : [ll(it.geom.coordinates)]).forEach(p => kerul[it.allapot].push(p));
  }
  await new Promise(ok => setTimeout(ok, 0));
  return Uthalo.tervez(cl, a, b, kerul);
}
// a fordulók szövege (a Valhalla-lépések mezőivel, hogy a navigáció ugyanúgy kezelje)
const OFF_SZO = {
  hu: {1: 'Indulj el', 8: 'Haladj tovább egyenesen', 9: 'Fordulj enyhén jobbra', 10: 'Fordulj jobbra', 11: 'Fordulj élesen jobbra', 14: 'Fordulj élesen balra', 15: 'Fordulj balra', 16: 'Fordulj enyhén balra', 4: 'Megérkeztél',
    nev: (n, tip) => ` a(z) ${n} ${tip === 1 || tip === 8 ? 'utcán' : 'utcára'}`, z: ', és kelj át a zebrán', l: ' a lépcső felé', f: ' a lift felé', j: ' a járdára', g: ' a gyalogútra', o: ' az ösvényre'},
  en: {1: 'Head out', 8: 'Continue straight', 9: 'Bear right', 10: 'Turn right', 11: 'Make a sharp right', 14: 'Make a sharp left', 15: 'Turn left', 16: 'Bear left', 4: 'You have arrived',
    nev: (n, tip) => (tip === 1 || tip === 8 ? ' on ' : ' onto ') + n, z: ' and cross at the crosswalk', l: ' towards the steps', f: ' towards the lift', j: ' onto the sidewalk', g: ' onto the footpath', o: ' onto the path'},
  de: {1: 'Losgehen', 8: 'Geradeaus weiter', 9: 'Leicht rechts halten', 10: 'Rechts abbiegen', 11: 'Scharf rechts abbiegen', 14: 'Scharf links abbiegen', 15: 'Links abbiegen', 16: 'Leicht links halten', 4: 'Ziel erreicht',
    nev: n => ' auf ' + n, z: ' und den Zebrastreifen überqueren', l: ' Richtung Treppe', f: ' Richtung Aufzug', j: ' auf den Gehweg', g: ' auf den Fußweg', o: ' auf den Pfad'},
  fr: {1: 'Partez', 8: 'Continuez tout droit', 9: 'Serrez à droite', 10: 'Tournez à droite', 11: 'Tournez fortement à droite', 14: 'Tournez fortement à gauche', 15: 'Tournez à gauche', 16: 'Serrez à gauche', 4: 'Vous êtes arrivé',
    nev: n => ' sur ' + n, z: ' et traversez au passage piéton', l: ' vers l’escalier', f: ' vers l’ascenseur', j: ' sur le trottoir', g: ' sur le chemin piéton', o: ' sur le sentier'},
  zh: {1: '出发', 8: '直行', 9: '稍向右', 10: '右转', 11: '向右急转', 14: '向左急转', 15: '左转', 16: '稍向左', 4: '您已到达目的地',
    nev: n => '，进入' + n, z: '，并走人行横道', l: '，前往台阶', f: '，前往电梯', j: '，走人行道', g: '，走人行步道', o: '，走小路'}
};
function offLepesek(off) {
  const S = OFF_SZO[nyelv] || OFF_SZO.en;
  return off.lepesek.map(m => {
    const u = m.ut || {};
    const toldas = m.type === 4 ? '' : u.nev ? S.nev(u.nev, m.type) : (S[u.f] && !(m.type === 1 && u.f === 'z') ? S[u.f] : '');
    const s = S[m.type] + toldas + (nyelv === 'zh' ? '。' : '.');
    return {type: m.type, instruction: s, verbal_pre_transition_instruction: s, verbal_transition_alert_instruction: s.replace(/[.。]$/, ''), begin_shape_index: m.i, length: m.hossz};
  });
}
async function uhTorol() { uhSor = []; uhMeta = {}; uhMentMeta(); try { await tar.urit('uthalo'); } catch (e) {} }

async function utTervez() {
  if (!ut || !ut.start) return;
  const u = ut, seq = ++utKerSeq;
  u.keres = true; u.hiba = ''; u.ered = null; renderUt();
  const kerul = u.mod === 'baba' ? kerulendo(u.start, u.cel) : [];
  let trip = null, megj = '', off = null;
  const probak = u.mod === 'baba'
    ? [[kerul, true], [kerul, false], [[], false]]          // kerekesszékes profil → sima gyalogos, lépcsőkerüléssel → kizárások nélkül
    : [[[], true]];
  if (navigator.onLine) for (const [k, kerekes] of probak) {
    try { trip = await vhKeres(u.mod, u.start, u.cel, k, kerekes); if (kerul.length && !k.length) megj = t('A „Nem járható” jelöléseket ezen az úton nem lehetett elkerülni.'); break; }
    catch (e) { if (e.name === 'AbortError' || halozatHiba(e)) break; }
  }
  if (seq !== utKerSeq || u !== ut) return;
  // net nélkül, vagy ha a tervező nem érhető el: a telefonon tárolt úthálózatból
  if (!trip) {
    off = await offlineTervez(u.start, u.cel);
    if (seq !== utKerSeq || u !== ut) return;
  }
  u.keres = false;
  if (!trip && (!off || off.hiba)) {
    u.hiba = !navigator.onLine || offline
      ? t({nincsadat: 'Net nélkül csak olyan környéken tudok útvonalat tervezni, amelyet korábban net mellett megnéztél a térképen (legalább utcaszintű nagyításban).', messze: 'Net nélkül legfeljebb kb. 10 km-es útvonalat tudok tervezni.', nincsut: 'A telefonon tárolt úthálózatban nem találtam útvonalat a két pont között.'}[off?.hiba] || 'Nincs internetkapcsolat, vagy a szerver nem érhető el.')
      : t('Nem találtam útvonalat, vagy az útvonaltervező most nem érhető el. Próbáld újra kicsit később.');
    utLayer.clearLayers(); tomegLayer.clearLayers(); return renderUt();
  }
  const leg = trip ? trip.legs[0] : null, pts = trip ? dekodol(leg.shape) : off.pts;
  if (trip) uhUtvonal(pts);
  // útközbeni jelölések: nehézkes / nem járható szakaszok és pontok, liftek
  const minta = pts.filter((p, i) => i % 3 === 0 || i === pts.length - 1), kozel = [];
  for (const it of items.values()) {
    if (it.rejtett || it.id === u.celId) continue;
    const fontos = it.tipus === 'lift' || (!HELYEK[it.tipus] && it.allapot !== 'g');
    if (!fontos) continue;
    const ip = it.tipus === 'szakasz' ? it.geom.coordinates.map(ll) : [ll(it.geom.coordinates)];
    if (ip.some(p => minta.some(q => tavM(p, q) < 30))) kozel.push(it);
  }
  u.ered = trip
    ? {pts, km: trip.summary.length, perc: Math.max(1, Math.round(trip.summary.time / 60)), lepesek: leg.maneuvers || [], megj, kozel, kizart: u.mod === 'baba' ? kerul.length : 0}
    : {pts, km: off.km, perc: Math.max(1, Math.round(off.km * 15)), lepesek: offLepesek(off), kozel, kizart: 0, offline: true,
       megj: t('Net nélkül, a telefonon tárolt úthálózatból terveztem. Ez egyszerűbb, mint a szokásos tervező: a helyszínen mindig nézd meg, valóban járható-e.')};
  utLayer.clearLayers();
  const sz = UTMOD[u.mod].szin;
  L.polyline(pts, {color: '#fff', weight: 10, opacity: .9, interactive: false}).addTo(utLayer);
  L.polyline(pts, {color: sz, weight: 6, opacity: .95, interactive: false, dashArray: u.mod === 'baba' ? null : '1 9', lineCap: 'round'}).addTo(utLayer);
  L.circleMarker(u.start, {radius: 8, color: '#fff', weight: 3, fillColor: sz, fillOpacity: 1}).bindTooltip(t('Indulás')).addTo(utLayer);
  // telefonon az alsó lap alatt is látsszon az útvonal
  const telo = matchMedia('(max-width:760px)').matches;
  map.fitBounds(L.latLngBounds(pts), {paddingTopLeft: [30, 30], paddingBottomRight: [30, telo ? Math.round(innerHeight * 0.36) + 20 : 30], maxZoom: 17});
  renderUt(); panel.scrollTop = 0;
  tomegTervez(u);
}

/* ---------- akadálymentes tömegközlekedés (Budapest, BKK GTFS – tomeg.js) ---------- */
const tomegLayer = L.layerGroup().addTo(map);
const JARMU = {m: 'Ⓜ', v: '🚋', t: '🚎', b: '🚌', h: '⛴', H: '🚆'};
const JARMU_NEV = {m: 'metró', v: 'villamos', t: 'troli', b: 'busz', h: 'hajó', H: 'HÉV'};
async function tomegTervez(u) {
  u.tomeg = null; u.nezet = 'gy'; tomegLayer.clearLayers();
  if (!u.start || !Tomeg.budapestE(u.start) || !Tomeg.budapestE(u.cel) || Tomeg.tav(u.start, u.cel) < 900) return;
  u.tomeg = {keres: true};
  renderUt();
  try {
    await Tomeg.betolt();
    if (u !== ut) return;
    const r = Tomeg.tervez(u.start, u.cel);
    u.tomeg = {opciok: r.opciok || [], hiba: r.hiba || '', valasztott: -1};
  } catch (e) { if (u === ut) u.tomeg = {opciok: [], hiba: 'adat'}; }
  if (u !== ut) return;
  // ha már a BKK-nézetben vár rá, rögtön rajzoljuk ki a legjobbat
  if (u.nezet === 'bkk' && u.tomeg.opciok.length) { u.tomeg.valasztott = 0; tomegRajz(u.tomeg.opciok[0]); }
  renderUt();
}
// 🚶 Gyalog | 🚋 BKK váltó az összegzés alatt
function utNezet(n) {
  const u = ut; if (!u || !u.ered || !u.tomeg) return;
  u.nezet = n;
  const tm = u.tomeg;
  if (n === 'bkk') {
    if (tm.opciok?.length) { if (tm.valasztott < 0) tm.valasztott = 0; tomegRajz(tm.opciok[tm.valasztott]); }
  } else {
    tm.valasztott = -1; tomegLayer.clearLayers(); utLayer.eachLayer(x => x.setStyle?.({opacity: .9}));
    const telo = matchMedia('(max-width:760px)').matches;
    map.fitBounds(L.latLngBounds(u.ered.pts), {paddingTopLeft: [30, 30], paddingBottomRight: [30, telo ? Math.round(innerHeight * 0.36) + 20 : 30], maxZoom: 17});
  }
  renderUt(); panel.scrollTop = 0;
}
function utValtoHtml(u, e) {
  const tm = u.tomeg;
  if (!tm) return '';
  const legjobb = tm.opciok?.length ? Math.min(...tm.opciok.map(o => o.perc)) : 0;
  const bkk = tm.keres ? t('keresés…') : legjobb ? idoSzoveg(legjobb) : t('nincs');
  return `<div class="utvalto" role="group" aria-label="${t('Közlekedési mód')}">
    <button type="button" class="${u.nezet !== 'bkk' ? 'on' : ''}" aria-pressed="${u.nezet !== 'bkk'}" data-act="utNezet" data-n="gy">🚶 ${t('Gyalog')}<small>${idoSzoveg(e.perc)}</small></button>
    <button type="button" class="${u.nezet === 'bkk' ? 'on' : ''}" aria-pressed="${u.nezet === 'bkk'}" data-act="utNezet" data-n="bkk">🚋 BKK<small>${bkk}</small></button></div>`;
}
function tomegRajz(o) {
  tomegLayer.clearLayers();
  if (!o) return;
  const minden = [];
  for (const l of o.lepesek) {
    if (l.tip === 'gy') {
      L.polyline([l.a, l.b], {color: '#1d2bd8', weight: 4, opacity: .8, dashArray: '2 8', lineCap: 'round', interactive: false}).addTo(tomegLayer);
      minden.push(l.a, l.b);
    } else {
      L.polyline(l.pts, {color: '#fff', weight: 10, opacity: .9, interactive: false}).addTo(tomegLayer);
      L.polyline(l.pts, {color: l.szin, weight: 6, opacity: .95, lineJoin: 'round', interactive: false}).addTo(tomegLayer);
      l.pts.forEach((p, i) => L.circleMarker(p, {radius: i === 0 || i === l.pts.length - 1 ? 7 : 3, color: l.szin, weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false}).addTo(tomegLayer));
      L.marker(l.pts[0], {icon: L.divIcon({className: 'tomegjel', html: `<span style="background:${esc(l.szin)}">${JARMU[l.k] || ''} ${esc(l.vonal)}</span>`, iconSize: null}), interactive: false}).addTo(tomegLayer);
      minden.push(...l.pts);
    }
  }
  utLayer.eachLayer(x => x.setStyle?.({opacity: .25}));
  const telo = matchMedia('(max-width:760px)').matches;
  map.fitBounds(L.latLngBounds(minden), {paddingTopLeft: [30, 30], paddingBottomRight: [30, telo ? Math.round(innerHeight * 0.36) + 20 : 30], maxZoom: 16});
}
function tomegHtml(u) {
  const tm = u.tomeg;
  if (!tm) return '';
  let belso;
  if (tm.keres) belso = `<p class="small">${t('Akadálymentes járatok keresése…')}</p>`;
  else if (tm.hiba === 'adat') belso = `<p class="small">${t('A BKK-adatok most nem tölthetők be.')}</p>`;
  else if (tm.hiba === 'start' || tm.hiba === 'cel' || !tm.opciok.length) belso = `<p class="small">${t(tm.hiba === 'start' ? 'Az indulási pont közelében nincs akadálymentes megálló.' : tm.hiba === 'cel' ? 'A cél közelében nincs akadálymentes megálló.' : 'Nem találtam akadálymentes tömegközlekedési útvonalat.')}</p>`;
  else belso = tm.opciok.map((o, i) => `<button type="button" class="tomegopc${tm.valasztott === i ? ' on' : ''}" data-act="tomegValaszt" data-i="${i}">
      <span class="tido"><big>${idoSzoveg(o.perc)}</big><small>${o.atsz ? t('{0} átszállás', o.atsz) : t('átszállás nélkül')} · ${t('{0} perc gyalog', o.gyalog)}</small></span>
      <span class="tlanc">${o.lepesek.map(l => l.tip === 'gy' ? `<span class="tgy">🚶 ${l.perc}′</span>` : `<span class="tvonal" style="background:${esc(l.szin)}">${JARMU[l.k] || ''} ${esc(l.vonal)}</span>`).join('<i>›</i>')}</span>
      ${tm.valasztott === i ? `<ol class="tlepes">${o.lepesek.map(l => l.tip === 'gy'
        ? `<li>🚶 ${l.nev ? t('Sétálj a(z) {0} megállóhoz', l.nev) : l.atsz ? t('Átszállás: sétálj át a másik megállóhoz') : t('Sétálj a célig')} <span class="small">(${t('kb. {0} perc', l.perc)})</span></li>`
        : `<li><b>${JARMU[l.k] || ''} ${esc(l.vonal)}</b> ${t(JARMU_NEV[l.k] || '')} → ${esc(l.fej)}<br>${esc(l.tol)} → ${esc(l.ig)} <span class="small">(${t('{0} megálló', l.db)}, ${t('kb. {0} perc', Math.max(1, Math.round(l.menet)))}; ${t('várakozás kb. {0} perc', Math.max(1, Math.round(l.varas)))})</span>${l.akad < 100 ? `<br><span class="small">${t('A járatok {0}%-a alacsonypadlós – nézd meg a menetrendben.', l.akad)}</span>` : ''}</li>`).join('')}</ol>` : ''}
    </button>`).join('');
  return `<h3>🚋 ${t('Tömegközlekedéssel (akadálymentesen)')}</h3>${belso}
    ${tm.opciok?.length ? `<p class="small">${t('Csak akadálymentes megállókat és alacsonypadlós járatokat használok (BKK-adatok). Az idő becslés a járatsűrűségből, nem pontos menetrend; a lift vagy a jármű aznap meghibásodhat.')}</p>` : ''}`;
}
// iPhone/iPad (az iPadOS asztali Safarinak adja ki magát, ezért az érintőképernyőt is nézzük)
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function helyHiba(err) {
  if (!window.isSecureContext) return t('A helymeghatározás csak biztonságos (https://) oldalon működik.');
  if (err && err.code === 1) return IOS
    ? t('Az iPhone nem engedi a helymeghatározást. Kapcsold be: Beállítások › Adatvédelem és biztonság › Helymeghatározás – legyen bekapcsolva, és lejjebb a „Safari-webhelyek” legyen „Az app használata közben”. Ha ezen az oldalon korábban a „Tiltás”-t választottad: a Safari címsorában az „aA” (vagy ☰) › Webhelybeállítások › Helyzet › Engedélyezés. Addig írd be fent a címet.')
    : t('A helymeghatározás nincs engedélyezve ennél az oldalnál. A böngésző címsorában a lakat ikonnál engedélyezheted. Addig írd be fent a címet.');
  return t('Most nem sikerült meghatározni a helyed (gyenge jel vagy épületben vagy). Próbáld újra, vagy írd be fent a címet.');
}
// előbb pontos (GPS), ha az nem jön időben, akkor durvább (wifi/cella) hellyel
function helyKer(ok, hiba) {
  if (!navigator.geolocation) return hiba(null);
  navigator.geolocation.getCurrentPosition(ok, e => {
    if (e.code === 1) return hiba(e);
    navigator.geolocation.getCurrentPosition(ok, hiba, {enableHighAccuracy: false, timeout: 20000, maximumAge: 300000});
  }, {enableHighAccuracy: true, timeout: 12000, maximumAge: 30000});
}
function utSajatHely() {
  ut.keres = true; ut.hiba = ''; ut.valaszt = false; renderUt();
  const u = ut;
  helyKer(p => {
    if (u !== ut) return;
    const h = [p.coords.latitude, p.coords.longitude];
    if (!magyarE(h)) { u.keres = false; u.hiba = t('A helyed most nem Magyarországon van. Írd be fent, honnan indulsz.'); return renderUt(); }
    u.start = h; u.startNev = 'a helyedről'; u.cimSzoveg = ''; utTervez();
  }, e => {
    if (u !== ut) return;
    u.keres = false; u.hiba = helyHiba(e); renderUt();
  });
}
// indulási cím beírása (Photon-kereső, mint a fejlécben)
let utTalalat = [], utTalSeq = 0, utTalIdo = null;
async function utCimKeres(q) {
  const s = ++utTalSeq;
  try {
    const c = ut?.cel || [map.getCenter().lat, map.getCenter().lng];
    const r = await fetch('https://photon.komoot.io/api/?limit=6&lang=default&bbox=16.1,45.7,22.95,48.6&lat=' + c[0].toFixed(3) + '&lon=' + c[1].toFixed(3) + '&q=' + encodeURIComponent(q));
    const j = await r.json();
    if (s !== utTalSeq) return null;
    const latott = new Set();
    utTalalat = (j.features || []).filter(f => { const k = talCim(f.properties), kk = k.fo + '|' + k.hol; if (!k.fo || latott.has(kk) || (f.properties.countrycode && f.properties.countrycode !== 'HU')) return false; latott.add(kk); return true; });
  } catch (e) { if (s === utTalSeq) utTalalat = []; }
  utTalMutat();
  return utTalalat;
}
function utTalMutat() {
  const l = $('utTal'); if (!l) return;
  l.hidden = !utTalalat.length;
  l.innerHTML = utTalalat.map((f, i) => { const c = talCim(f.properties); return `<li role="option" data-i="${i}"><b>${esc(c.fo)}</b>${c.hol ? `<small>${esc(c.hol)}</small>` : ''}</li>`; }).join('');
}
function utCimValaszt(f) {
  const [lng, lat] = f.geometry.coordinates, c = talCim(f.properties);
  utTalalat = [];
  ut.start = [lat, lng]; ut.startNev = c.fo; ut.cimSzoveg = c.fo + (c.hol ? ', ' + c.hol : ''); utTervez();
}
function utCimKot() {
  const inp = $('utCim'), l = $('utTal'); if (!inp) return;
  inp.addEventListener('input', () => {
    ut.cimSzoveg = inp.value; clearTimeout(utTalIdo);
    const q = inp.value.trim();
    if (q.length < 3) { utTalSeq++; utTalalat = []; utTalMutat(); return; }
    utTalIdo = setTimeout(() => utCimKeres(q), 300);
  });
  $('utCimForm').addEventListener('submit', async e => {
    e.preventDefault(); clearTimeout(utTalIdo);
    const q = inp.value.trim(); if (!q) return;
    const tl = utTalalat.length ? utTalalat : await utCimKeres(q);
    if (tl && tl[0]) { inp.blur(); utCimValaszt(tl[0]); }
    else { ut.hiba = t('Nem találtam ezt a címet: ') + q; renderUt(); }
  });
  l.addEventListener('mousedown', e => e.preventDefault());
  l.addEventListener('click', e => { const li = e.target.closest('li'); if (li) { inp.blur(); utCimValaszt(utTalalat[+li.dataset.i]); } });
  inp.addEventListener('blur', () => setTimeout(() => { utTalalat = []; utTalMutat(); }, 150));
}
// A Valhalla magyar mondatai: „a(z) Fullánk utca utcára” → „a Fullánk utcára”
const KOZTER = {utca: ['utcára', 'utcán'], 'út': ['útra', 'úton'], 'tér': ['térre', 'téren'], 'köz': ['közre', 'közön'], 'lejtő': ['lejtőre', 'lejtőn'],
  'sétány': ['sétányra', 'sétányon'], sor: ['sorra', 'soron'], 'ösvény': ['ösvényre', 'ösvényen'], 'körút': ['körútra', 'körúton'], fasor: ['fasorra', 'fasoron'],
  park: ['parkba', 'parkban'], rakpart: ['rakpartra', 'rakparton'], 'híd': ['hídra', 'hídon'], 'dűlő': ['dűlőre', 'dűlőn'], 'lépcső': ['lépcsőre', 'lépcsőn']};
const nevelo = s => /^[aáeéiíoóöőuúüű]/i.test(s) ? 'az' : 'a';
// a Valhalla magaz („Forduljon”), az oldal tegez: igék és fordulatok tegező alakban
const TEGEZ = [['Sétáljon', 'Indulj'], ['Forduljon', 'Fordulj'], ['Kanyarodjon', 'Kanyarodj'], ['Tartson', 'Tarts'], ['Haladjon', 'Haladj'],
  ['Menjen', 'Menj'], ['maradjon', 'maradj'], ['betérjen', 'betérj'], ['térhessen', 'térhess'], ['Térjen', 'Térj'], ['térjen', 'térj'],
  ['Folytassa', 'Folytasd'], ['Kövesse', 'Kövesd'], ['Lépjen', 'Lépj'], ['Keljen', 'Kelj'], ['Szálljon', 'Szállj'], ['Vegye', 'Vedd'],
  ['Használja', 'Használd'], ['Hajtson', 'Hajts'], ['Az Ön úti célja', 'A cél'], ['Az úti célja', 'A cél'], ['úti célja', 'a cél']];
// a névtelen OSM-utak angol nevei
const UTNEV = {'the crosswalk': 'a zebra', 'the sidewalk': 'a járda', 'the walkway': 'a gyalogút', 'the footway': 'a gyalogút', 'the cycleway': 'a kerékpárút', 'the steps': 'a lépcső', 'the path': 'az ösvény'};
function tegez(s) {
  for (const [a, b] of TEGEZ) s = s.replace(new RegExp('(^|[^\\p{L}])' + a + '(?![\\p{L}])', 'gu'), '$1' + b);
  return s.replace(/\. aztán (\p{L})/gu, (m, c) => ', aztán ' + c.toLowerCase());
}
function magyarit(t) {
  t = String(t || '').replace(/a\(z\) (the [a-z ]+?) utc(ára|án)/g, (m, nev, rag) => {
    const hu = UTNEV[nev]; if (!hu) return m;
    if (hu === 'a zebra') return rag === 'ára' ? 'a zebrára, és kelj át rajta' : 'a zebrán';
    return hu + (rag === 'ára' ? 'ra' : 'n');
  });
  return tegez(t.replace(/a\(z\) (.+?) utc(ára|án)/g, (m, nev, rag) => {
    const i = rag === 'ára' ? 0 : 1, sz = nev.split(' '), utolso = sz[sz.length - 1].toLowerCase();
    if (KOZTER[utolso]) { sz[sz.length - 1] = KOZTER[utolso][i]; return nevelo(nev.replace(/^a /, '')) + ' ' + sz.join(' ').replace(/^a /, ''); }
    return nevelo(nev) + ' ' + nev + ' ' + (i ? 'utcán' : 'utcára');
  }).replace(/a\(z\) /g, ''));
}
const tavSzoveg = km => km < 1 ? Math.round(km * 1000 / 10) * 10 + ' m' : tizedes(km.toFixed(1)) + ' km';
const idoSzoveg = p => p < 60 ? t('{0} perc', p) : t('{0} óra', Math.floor(p / 60)) + (p % 60 ? ' ' + t('{0} perc', p % 60) : '');
function renderUt() {
  if (view !== 'ut' || !ut) return;
  const u = ut, e = u.ered;
  const bkkN = !!(e && u.tomeg && u.nezet === 'bkk'), tmV = bkkN && u.tomeg.opciok?.length ? u.tomeg.opciok[Math.max(0, u.tomeg.valasztott)] : null;
  $('hint').textContent = t('Koppints oda a térképen, ahonnan indulsz');
  $('hint').classList.toggle('on', u.valaszt);
  $('map').classList.toggle('add', u.valaszt);
  panel.classList.toggle('utkicsi', u.valaszt || !!e);
  panel.innerHTML = `<button type="button" class="back" data-act="utVissza">‹ ${t('Vissza:')} ${esc(u.celNev)}</button>
  ${e ? (bkkN
      ? `<div class="utossz"><div><big>${tmV ? idoSzoveg(tmV.perc) : '–'}</big><span>${t('akadálymentes tömegközlekedés')} · ${esc(t(u.startNev))} → ${esc(u.celNev)}</span></div></div>`
      : `<div class="utossz"><div><big>${idoSzoveg(e.perc)}</big><span>${tavSzoveg(e.km)} · ${esc(t(u.startNev))} → ${esc(u.celNev)}</span></div><button type="button" class="btn pri nagygomb" data-act="navIndit">▶ ${t('Indítás')}</button></div>`)
    + utValtoHtml(u, e) + (bkkN ? tomegHtml(u) : '')
    : `<h2>${t('Odavezetés')}</h2><p class="sub">${t('Cél:')} <b>${esc(u.celNev)}</b></p>`}
  ${u.mod === 'baba' ? `<p class="small" style="margin-top:6px">${KOCSI[kocsi][0]} <b>${t(KOCSI[kocsi][1])}:</b> ${t(KOCSI[kocsi][2])} ${t('Kikerülöm, amit mások „Nem járható”-nak jelöltek.')} <button type="button" class="link" data-act="utKocsiNyit" style="padding:0;min-height:0">${t('Másik babakocsi')}</button></p>
  ${u.kocsiNyit ? kocsiValaszto('utKocsi') : ''}` : ''}
  ${e && !bkkN && !e.offline ? `<div class="row" style="margin-top:4px"><button type="button" class="btn" data-act="utSetaba">💾 ${t('Mentés sétaként')}</button></div>` : ''}
  <h3>${t('Honnan indulsz?')}</h3>
  <form class="utcim" id="utCimForm" role="search"><label class="sr" for="utCim">${t('Indulási cím')}</label>
    <input id="utCim" type="search" placeholder="${t('Írd be a címet, pl. Váci utca 10, Budapest')}" value="${esc(u.cimSzoveg || '')}" autocomplete="off" enterkeyhint="search">
    <ul id="utTal" class="talalatok" role="listbox" hidden></ul></form>
  <div class="row" style="margin-top:8px"><button type="button" class="btn${u.start && u.startNev === 'a helyedről' ? ' pri' : ''}" data-act="utHol">📍 ${t('Ahol most vagyok')}</button>
  ${osszCim().map((c, i) => 'cim:' + i === u.celId ? '' : `<button type="button" class="btn${u.start && u.startNev === cimNev(c) ? ' pri' : ''}" data-act="utCimKedv" data-i="${i}">${cimIkon(c)} ${esc(cimNev(c))}${c.csalad ? ' 👪' : ''}</button>`).join('')}
  <button type="button" class="link" data-act="cimekNyit" style="min-height:36px;padding:0 4px">${osszCim().length ? t('Címeim') : '＋ ' + t('Kedvenc cím')}</button></div>
  ${nyelvValaszto()}
  ${u.keres ? `<p class="box">${t('Útvonal keresése…')}</p>` : ''}
  ${u.hiba ? `<p class="msg">${esc(u.hiba)}</p>` : ''}
  ${e ? `${bkkN ? '' : `${e.kizart ? `<p class="small">${t('{0} „Nem járható” jelölt pontot kerültem ki.', e.kizart)}</p>` : ''}
    ${e.megj ? `<p class="msg">${esc(e.megj)}</p>` : ''}
    ${e.kozel.length ? `<h3>${t('Útközben figyelj')}</h3><ul class="list">${e.kozel.map(it => `<li><button type="button" class="st-${it.allapot}" data-act="open" data-id="${esc(it.id)}"><i class="dot${HELYEK[it.tipus] ? ' jt' : ''}"></i><b>${esc(it.nev)}</b><span></span><small>${t(TIPUS[it.tipus])} · ${stNev(it.tipus, it.allapot)}</small></button></li>`).join('')}</ul>` : ''}
    <h3>${t('Merre menj?')}</h3><ol class="utlepes">${e.lepesek.map(m => `<li>${esc(utSzoveg(m))}${m.length ? ` <span class="small">(${tavSzoveg(m.length)})</span>` : ''}</li>`).join('')}</ol>
    <p class="small">${t('Az útvonal az OpenStreetMap adataiból készül; a helyszínen mindig nézd meg, valóban járható-e. Ha nem, jelöld be, hogy más is tudjon róla.')}</p>`}
    <div class="row"><button type="button" class="btn" data-act="utTorol">${t('Útvonal törlése')}</button></div>` : ''}`;
  utCimKot();
}
function utZar(vissza) {
  utKerSeq++;
  if (ut) ut.valaszt = false;
  $('map').classList.remove('add');
  if (vissza && ut && items.get(ut.celId)) { sel = ut.celId; view = 'detail'; } else view = sel ? 'detail' : 'list';
  render();
}
map.on('click', e => {
  if (view !== 'ut' || !ut || !ut.valaszt) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  if (!magyarE(p)) { ut.hiba = t('Csak Magyarországon belül tudok útvonalat tervezni.'); return renderUt(); }
  ut.valaszt = false; ut.start = p; ut.startNev = 'a térképről'; utTervez();
});

/* ---------- navigáció (mint egy GPS): követés, következő forduló, hang, újratervezés, óra ---------- */
const NYELV = {
  hu: {nev: 'Magyar', vh: 'hu-HU', tts: 'hu-HU', erk: 'Megérkeztél.', ujra: 'Letértél az útról, újratervezem.', indul: 'Indulás.', m: 'méter', km: 'kilométer', mulva: (t, s) => t + ' múlva ' + kis(s)},
  en: {nev: 'English', vh: 'en-US', tts: 'en-US', erk: 'You have arrived.', ujra: 'Off route, recalculating.', indul: 'Starting.', m: 'meters', km: 'kilometers', mulva: (t, s) => 'In ' + t + ', ' + kis(s)},
  de: {nev: 'Deutsch', vh: 'de-DE', tts: 'de-DE', erk: 'Sie haben Ihr Ziel erreicht.', ujra: 'Route wird neu berechnet.', indul: 'Los geht’s.', m: 'Metern', km: 'Kilometern', mulva: (t, s) => 'In ' + t + ' ' + kis(s)},
  fr: {nev: 'Français', vh: 'fr-FR', tts: 'fr-FR', erk: 'Vous êtes arrivé.', ujra: 'Nouvel itinéraire en cours de calcul.', indul: 'C’est parti.', m: 'mètres', km: 'kilomètres', mulva: (t, s) => 'Dans ' + t + ', ' + kis(s)},
  zh: {nev: '中文', vh: 'zh-CN', tts: 'zh-CN', erk: '您已到达目的地。', ujra: '已偏离路线，正在重新规划。', indul: '开始导航。', m: '米', km: '公里', mulva: (t, s) => t + '后，' + s}
};
// a Valhalla fordulótípusai → nyíl
const NYIL = {1: '↑', 2: '↑', 3: '↑', 4: '🏁', 5: '🏁', 6: '🏁', 7: '↑', 8: '↑', 9: '↗', 10: '→', 11: '↘', 12: '↷', 13: '↶', 14: '↙', 15: '←', 16: '↖',
  17: '↑', 18: '↗', 19: '↖', 20: '↗', 21: '↖', 22: '↑', 23: '↗', 24: '↖', 25: '↑', 26: '⟳', 27: '⟳'};
let nav = null;
const navSav = document.createElement('div');
navSav.id = 'navSav'; navSav.className = 'navsav'; navSav.hidden = true;
document.querySelector('.mapw').appendChild(navSav);

function utSzoveg(m) { return nyelv === 'hu' ? magyarit(m.instruction) : m.instruction; }
function navTav(m) { // kerekítve, a beszédhez és a kijelzéshez
  const N = NYELV[nyelv];
  if (m >= 1000) return (Math.round(m / 100) / 10).toString().replace('.', nyelv === 'en' || nyelv === 'zh' ? '.' : ',') + ' ' + (nyelv === 'zh' ? N.km : 'km');
  const r = m > 300 ? 50 : m > 100 ? 20 : 10;
  return Math.max(r, Math.round(m / r) * r) + ' ' + (nyelv === 'zh' ? N.m : 'm');
}
const navIdo = idoSzoveg;
const kis = s => { s = String(s || ''); return nyelv === 'de' || nyelv === 'zh' ? s : s.charAt(0).toLowerCase() + s.slice(1); };
// kimondva: „300 méter”, „1,2 kilométer” (a kiírt „m” helyett, amit a gép „em”-nek olvasna)
function navTavSzo(m) {
  const N = NYELV[nyelv], hezag = nyelv === 'zh' ? '' : ' ';
  if (m >= 1000) return tizedes(Math.round(m / 100) / 10) + hezag + N.km;
  const r = m > 300 ? 50 : m > 100 ? 20 : 10;
  return Math.max(r, Math.round(m / r) * r) + hezag + N.m;
}
// a legtermészetesebb hang: a neurális / „Natural” / Google / Siri hangokat előnyben részesítjük
let hangok = {};
function legjobbHang() {
  if (hangok[nyelv] !== undefined) return hangok[nyelv];
  const l = NYELV[nyelv].tts.slice(0, 2);
  const vs = speechSynthesis.getVoices().filter(v => v.lang && v.lang.replace('_', '-').toLowerCase().startsWith(l));
  const pont = v => (/natural|neural|online|premium|enhanced|wavenet|studio|siri/i.test(v.name) ? 10 : 0) + (/google/i.test(v.name) ? 6 : 0)
    + (v.localService ? 0 : 2) + (v.lang.replace('_', '-') === NYELV[nyelv].tts ? 1 : 0) - (/compact|espeak/i.test(v.name) ? 8 : 0);
  const v = vs.sort((a, b) => pont(b) - pont(a))[0] || null;
  if (vs.length) hangok[nyelv] = v;
  return v;
}
if ('speechSynthesis' in window) speechSynthesis.addEventListener?.('voiceschanged', () => { hangok = {}; });
function beszel(sz, sorba = false) {
  if (!nav || !nav.hang || !('speechSynthesis' in window) || !sz) return;
  try {
    if (!sorba) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(sz.replace(/\s+/g, ' ').trim());
    u.lang = NYELV[nyelv].tts;
    const v = legjobbHang();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = /natural|neural|online|siri|google/i.test(v?.name || '') ? 1 : 0.95;   // a gépiesebb hangok lassabban érthetőbbek
    u.pitch = 1;
    speechSynthesis.speak(u);
  } catch (e) {}
}
// jelzés a telefonra → a párosított óra is mutatja (Wear OS; Apple Watch, ha az oldal a Főképernyőn van)
async function oraJelez(cim, szoveg) {
  if (!nav || !nav.ora || !('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
    const o = {body: szoveg, tag: 'gordulo-nav', renotify: true, silent: false, vibrate: [120, 60, 120], icon: 'ikon-192.png', badge: 'ikon-192.png'};
    if (reg) await reg.showNotification(cim, o); else new Notification(cim, o);
  } catch (e) {}
}
// pont → a vonal legközelebbi pontja: [index, távolság m, a vonalon megtett út m]
function vonalra(p, pts, kum, tol = 0) {
  let best = [tol, Infinity, 0];
  const k = Math.cos(p[0] * Math.PI / 180);
  for (let i = Math.max(0, tol); i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const ax = (a[1] - p[1]) * k, ay = a[0] - p[0], bx = (b[1] - p[1]) * k, by = b[0] - p[0];
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    const d = Math.hypot(ax + dx * t, ay + dy * t) * 111320;
    if (d < best[1]) best = [i, d, kum[i] + (kum[i + 1] - kum[i]) * t];
  }
  return best;
}
function navElokeszit(e) {
  const kum = [0];
  for (let i = 1; i < e.pts.length; i++) kum.push(kum[i - 1] + tavM(e.pts[i - 1], e.pts[i]));
  nav.pts = e.pts; nav.kum = kum; nav.lepesek = e.lepesek; nav.ido = e.perc * 60; nav.hossz = kum[kum.length - 1] || 1;
  nav.idx = 0; nav.mondva = {}; nav.elozoI = 0; nav.letert = 0;
  navFigyKeszit();
}
async function navIndit() {
  if (!ut || !ut.ered) return;
  // ha nem a saját helyéről tervezett (beírt cím), az első GPS-helytől újratervezünk
  nav = {hang: true, ora: false, kovet: true, watch: null, zar: null, marker: null, ujraT: 0, uzenet: '', elsoUjra: ut.startNev !== 'a helyedről'};
  try { nav.hang = localStorage.getItem('gordulo-hang') !== '0'; nav.ora = localStorage.getItem('gordulo-ora') === '1'; } catch (e) {}
  navElokeszit(ut.ered);
  if (holJel) { map.removeLayer(holJel); holJel = null; } if (holKor) { map.removeLayer(holKor); holKor = null; }
  document.querySelector('main').classList.add('navigal');
  navSav.hidden = false;
  try { nav.zar = await navigator.wakeLock?.request('screen'); } catch (e) {}   // ne aludjon el a képernyő
  if ('speechSynthesis' in window) speechSynthesis.getVoices();
  beszel(NYELV[nyelv].indul + ' ' + (ut.ered.lepesek[0] ? utSzoveg(ut.ered.lepesek[0]) : ''));
  navRajz(null);
  if (!navigator.geolocation) { nav.uzenet = helyHiba(null); return navRajz(null); }
  nav.watch = navigator.geolocation.watchPosition(navHely, err => { if (nav) { nav.uzenet = helyHiba(err); navRajz(null); } },
    {enableHighAccuracy: true, maximumAge: 2000, timeout: 20000});
  setTimeout(() => map.invalidateSize(), 50);
}
function navLeallit() {
  if (!nav) {   // ha valami miatt már nincs navigáció, a sáv akkor is tűnjön el
    navSav.hidden = true; document.querySelector('main').classList.remove('navigal');
    return render();
  }
  if (nav.watch != null) navigator.geolocation.clearWatch(nav.watch);
  try { nav.zar?.release(); } catch (e) {}
  if (nav.marker) map.removeLayer(nav.marker);
  try { speechSynthesis.cancel(); } catch (e) {}
  nav = null;
  navSav.hidden = true;
  document.querySelector('main').classList.remove('navigal');
  setTimeout(() => map.invalidateSize(), 50);
  render();
}
async function navHely(pos) {
  if (!nav) return;
  const p = [pos.coords.latitude, pos.coords.longitude], pont = pos.coords.accuracy || 30;
  nav.uzenet = '';
  // a saját hely: kék pötty, irányjelzővel, ha van
  const fej = pos.coords.heading;
  nav.fej = fej;
  if (!nav.marker) { nav.marker = L.marker(p, {icon: jelIkon(jelNev, profil?.avatar, fej), interactive: false, zIndexOffset: 2000}).addTo(map); nav.marker._jelKulcs = jelNev + '|' + (jelNev === 'avatar' ? profil?.avatar : ''); }
  else { nav.marker.setLatLng(p); jelFrissit(nav.marker, jelNev, profil?.avatar, fej); }
  if (nav.kovet) map.setView(p, Math.max(map.getZoom(), 17), {animate: true});
  akadalyKerdes(p);
  // hol tartunk a vonalon? (csak előre keresünk, kis visszalépéssel)
  const [i, d, megtett] = vonalra(p, nav.pts, nav.kum, Math.max(0, nav.elozoI - 5));
  nav.elozoI = i;
  if (nav.elsoUjra) { nav.elsoUjra = false; if (d > 40) { nav.ujraT = Date.now(); return navUjratervez(p, true); } }
  const hatar = ut.mod === 'auto' ? 60 : 35;
  if (d > hatar + Math.min(pont, 40)) nav.letert++; else nav.letert = 0;
  if (nav.letert >= 3 && Date.now() - nav.ujraT > 15000) { nav.ujraT = Date.now(); nav.letert = 0; return navUjratervez(p); }
  const hatra = nav.hossz - megtett;
  navFigyel(megtett);
  if (hatra < 20 || tavM(p, ut.cel) < 20) {
    beszel(NYELV[nyelv].erk); oraJelez('🏁 ' + ut.celNev, NYELV[nyelv].erk);
    navRajz({kesz: true}); if (nav.watch != null) navigator.geolocation.clearWatch(nav.watch); nav.watch = null; return;
  }
  // a következő forduló: az első, amelyik a mostani pont után kezdődik
  let k = nav.lepesek.findIndex(m => (m.begin_shape_index || 0) > i);
  if (k < 0) k = nav.lepesek.length - 1;
  const m = nav.lepesek[k], mig = Math.max(0, nav.kum[Math.min(m.begin_shape_index || 0, nav.kum.length - 1)] - megtett);
  // bemondás: messzebbről egyszer („300 m múlva…”), közelről még egyszer
  const kozel = ut.mod === 'auto' ? 80 : 25, tavol = ut.mod === 'auto' ? 500 : 120;
  const szo = utSzoveg(m);
  const mond = s => s ? (nyelv === 'hu' ? magyarit(s) : s) : szo;
  if (mig <= kozel && nav.mondva[k] !== 2) { nav.mondva[k] = 2; beszel(mond(m.verbal_pre_transition_instruction)); oraJelez((NYIL[m.type] || '↑') + ' ' + navTav(mig), szo); if (navigator.vibrate) navigator.vibrate([150, 80, 150]); }
  else if (mig <= tavol && mig > kozel * 2 && !nav.mondva[k]) { nav.mondva[k] = 1; beszel(NYELV[nyelv].mulva(navTavSzo(mig), mond(m.verbal_transition_alert_instruction))); oraJelez((NYIL[m.type] || '↑') + ' ' + navTav(mig), szo); }
  navRajz({m, mig, hatra, ido: Math.round(nav.ido * hatra / nav.hossz / 60)});
}
async function navUjratervez(p, csendes = false) {
  if (!nav || !ut) return;
  if (!csendes) beszel(NYELV[nyelv].ujra);
  nav.uzenet = NYELV[nyelv].ujra; navRajz(nav.utolso || null);
  ut.start = p; ut.startNev = 'a helyedről';
  await utTervez();
  if (nav && ut.ered) navElokeszit(ut.ered);
}
function navRajz(a) {
  if (!nav) return;
  if (a) nav.utolso = a; else a = nav.utolso || null;   // gombnyomáskor a legutóbbi irány maradjon kint
  const N = NYELV[nyelv];
  let fo;
  if (a && a.kesz) fo = `<div class="navnyil">🏁</div><div class="navszov"><b>${esc(N.erk)}</b><span>${esc(ut.celNev)}</span></div>`;
  else if (a && a.m) fo = `<div class="navnyil">${NYIL[a.m.type] || '↑'}</div><div class="navszov"><b>${navTav(a.mig)}</b><span>${esc(utSzoveg(a.m))}</span></div>`;
  else fo = `<div class="navnyil">⌖</div><div class="navszov"><b>${esc(nav.uzenet || t('Helymeghatározás…'))}</b><span>${esc(ut.celNev)}</span></div>`;
  const jelek = [...Object.keys(JELEK), ...(avKod(profil?.avatar) ? ['avatar'] : [])];
  const lk = nav.liftK && Date.now() - nav.liftK.ido < 120e3 ? nav.liftK : null, fk = nav.figyKi && Date.now() - nav.figyKi.ido < 20e3 ? nav.figyKi : null;
  navSav.innerHTML = `<div class="navfo">${fo}</div>
  ${nav.uzenet && a ? `<p class="navuz">${esc(nav.uzenet)}</p>` : ''}
  ${fk && !lk ? `<p class="navuz navfigy">${esc(fk.sz)}</p>` : ''}
  ${lk ? `<div class="navlift">🛗 <b>${t('Működött a lift?')}</b><button type="button" data-n="liftIgen">✅ ${t('Igen')}</button><button type="button" data-n="liftNem">⛔ ${t('Nem')}</button><button type="button" data-n="liftX" aria-label="${t('Bezárás')}">✕</button></div>` : ''}
  <div class="navalso">${nav.jelValaszt ? `<div class="navjelek" role="group" aria-label="${t('Jel a térképen')}">${jelek.map(j => `<button type="button" data-n="jelv" data-j="${j}" aria-pressed="${j === jelNev}" title="${t(j === 'avatar' ? 'Az avatarom' : JELEK[j].nev)}"><span>${jelKep(j, profil?.avatar)}</span><small>${t(j === 'avatar' ? 'Az avatarom' : JELEK[j].nev)}</small></button>`).join('')}</div>` : ''}<span>${a && a.hatra != null ? navIdo(Math.max(1, a.ido)) + ' · ' + navTav(a.hatra) : UTMOD[ut.mod].jel + ' ' + t(UTMOD[ut.mod].nev)}</span>
    <button type="button" data-n="jel" class="navjelgomb" aria-pressed="${!!nav.jelValaszt}" title="${t('Jel a térképen')}"><span>${jelKep(jelNev, profil?.avatar)}</span></button>
    <button type="button" data-n="hang" aria-pressed="${nav.hang}" title="${t('Hang')}">${nav.hang ? '🔊' : '🔇'}</button>
    <select data-n="nyelv" aria-label="${t('Nyelv')}">${Object.entries(NYELV).map(([k, v]) => `<option value="${k}"${k === nyelv ? ' selected' : ''}>${v.nev}</option>`).join('')}</select>
    ${nav.kovet ? '' : `<button type="button" data-n="kovet" title="${t('Követés')}">⌖</button>`}
    <button type="button" data-n="stop" class="navstop">${t('Befejezés')}</button></div>`;
}
navSav.addEventListener('click', async e => {
  const b = e.target.closest('button[data-n]'); if (!b) return;
  const n = b.dataset.n;
  if (n === 'stop') return navLeallit();
  if (!nav) return;
  if (n === 'liftIgen' || n === 'liftNem') { const lk = nav.liftK; nav.liftK = null; navRajz(null); if (lk) liftJelez(lk.it, n === 'liftIgen'); return; }
  if (n === 'liftX') { nav.liftK = null; return navRajz(null); }
  else if (n === 'jel') { nav.jelValaszt = !nav.jelValaszt; navRajz(null); }
  else if (n === 'jelv') {
    jelBeallit(b.dataset.j); nav.jelValaszt = false;
    if (nav.marker) jelFrissit(nav.marker, jelNev, profil?.avatar, nav.fej);
    if (holJel) jelFrissit(holJel, jelNev, profil?.avatar, null);
    navRajz(null);
  }
  else if (n === 'hang') { nav.hang = !nav.hang; try { localStorage.setItem('gordulo-hang', nav.hang ? '1' : '0'); } catch (x) {} if (!nav.hang) speechSynthesis.cancel(); navRajz(null); }
  else if (n === 'kovet') { nav.kovet = true; if (nav.marker) map.setView(nav.marker.getLatLng(), 18); navRajz(null); }
  else if (n === 'ora') {
    if (!nav.ora) {
      if (!('Notification' in window)) { nav.uzenet = IOS ? t('iPhone-on az órára küldéshez tedd az oldalt a Főképernyőre (Megosztás › Főképernyőhöz adás), és onnan nyisd meg.') : t('Ez a böngésző nem tud értesítést küldeni.'); return navRajz(null); }
      const eng = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (eng !== 'granted') { nav.uzenet = t('Az értesítések nincsenek engedélyezve, így az órára sem tudok jelezni.'); return navRajz(null); }
      nav.ora = true; oraJelez('⌚ Gördülünk', t('Az órán is látod majd, merre kell fordulni.'));
    } else nav.ora = false;
    try { localStorage.setItem('gordulo-ora', nav.ora ? '1' : '0'); } catch (x) {}
    navRajz(null);
  }
});
// nyelvváltás bárhol (lista, fiók, útvonal, navigáció): az egész oldal átvált
document.addEventListener('change', e => {
  if (!e.target.matches('select[data-n=nyelv]')) return;
  nyelvBeallit(e.target.value); nyelvFiokba();
  feliratok(); terkepFeliratok();
  map.attributionControl.removeAttribution(csempe.getAttribution()); csempe.options.attribution = OSM_ATTR(); map.attributionControl.addAttribution(csempe.getAttribution());
  if (nav && ut && ut.start) { const p = nav.marker ? [nav.marker.getLatLng().lat, nav.marker.getLatLng().lng] : ut.start; navRajz(null); navUjratervez(p); }
  else if (view === 'ut' && ut && ut.start) utTervez();
  else render();
});
/* ---------- stílus: világos, sötét vagy automatikus (a rendszer szerint) ---------- */
const TEMAK = ['auto', 'vilagos', 'sotet'];
let tema = 'auto';
try { const m = localStorage.getItem('gordulo-tema'); if (TEMAK.includes(m)) tema = m; } catch (e) {}
const sotetMQ = matchMedia('(prefers-color-scheme: dark)');
function temaAlkalmaz() {
  const de = document.documentElement;
  if (tema === 'auto') delete de.dataset.tema; else de.dataset.tema = tema;
  const sotet = tema === 'sotet' || (tema === 'auto' && sotetMQ.matches);
  de.classList.toggle('sotet', sotet);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', sotet ? '#12161a' : '#1d2bd8');
}
sotetMQ.addEventListener?.('change', temaAlkalmaz);
temaAlkalmaz();
/* ---------- visszajelzés: javaslat, hiba, bármi (a moderátor a Jelentések oldalon olvassa) ---------- */
let vjTipus = 'javaslat', vjKuldve = false;
// olvasatlan válasz a visszajelzésre: jelvény a menüben
async function vjJelzes() {
  const m = $('menuVissza');
  if (!user) { delete m.dataset.uj; return; }
  const {count} = await sb.from('visszajelzesek').select('id', {count: 'exact', head: true}).eq('user_id', user.id).not('valasz', 'is', null).eq('valasz_olvasva', false);
  if (count) m.dataset.uj = count; else delete m.dataset.uj;
}
async function vjSajat() {
  const hely = $('vjSajat'); if (!hely || !user) return;
  const {data} = await sb.from('visszajelzesek').select('id,letrehozva,uzenet,valasz,valasz_ido,valasz_olvasva').eq('user_id', user.id).order('letrehozva', {ascending: false}).limit(10);
  if (!data?.length || !$('vjSajat')) return;
  hely.innerHTML = `<h3>${t('Korábbi üzeneteid')}</h3>` + data.map(v => `<div class="box"${v.valasz && !v.valasz_olvasva ? ' style="outline:2px solid var(--acc)"' : ''}>
    <p class="small" style="margin:0">${new Date(v.letrehozva).toLocaleDateString(NYELV_LOC[nyelv])}</p><p style="margin:4px 0;white-space:pre-wrap">${esc(v.uzenet)}</p>
    ${v.valasz ? `<p style="margin:8px 0 0;padding:8px 12px;border-radius:10px;background:var(--bg);white-space:pre-wrap"><b>${t('Válaszunk:')}</b> ${esc(v.valasz)}</p>` : `<p class="small" style="margin:4px 0 0">${t('Még nem válaszoltunk.')}</p>`}</div>`).join('');
  if (data.some(v => v.valasz && !v.valasz_olvasva)) { await sb.rpc('vj_olvasva'); delete $('menuVissza').dataset.uj; }
}
const VJ_TIPUS = {javaslat: ['💡', 'Javaslat'], hiba: ['🐞', 'Hiba'], egyeb: ['💬', 'Egyéb']};
function renderVissza() {
  const vissza = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button>`;
  if (vjKuldve) {
    panel.innerHTML = `${vissza}<h2>${t('Köszönjük!')}</h2><p class="sub">${t('Megkaptuk az üzenetedet. Minden visszajelzést elolvasunk.')}</p>
    <p><button type="button" class="btn" data-act="vjUj">${t('Új üzenet')}</button></p>`;
    return;
  }
  panel.innerHTML = `${vissza}<h2>${t('Visszajelzés')}</h2>
  <p class="sub">${t('Ötleted van, hibát találtál, vagy csak írnál nekünk? Minden üzenetet elolvasunk.')}</p>
  <form id="vjF">
    <span class="f">${t('Miről szól?')}</span>
    <div class="seg temasel" role="group" aria-label="${t('Miről szól?')}">${Object.entries(VJ_TIPUS).map(([k, [ikon, cim]]) => `<button type="button" data-act="vjTip" data-v="${k}" aria-pressed="${vjTipus === k}">${ikon} ${t(cim)}</button>`).join('')}</div>
    <label class="f" for="vjSz">${t('Üzenet')}</label>
    <textarea id="vjSz" required minlength="3" maxlength="3000" placeholder="${t(vjTipus === 'hiba' ? 'Mi történt, és hol? (Milyen telefonon vagy böngészőben?)' : 'Írd ide…')}"></textarea>
    ${user ? '' : `<label class="f" for="vjEm">${t('E-mail-cím, ha választ szeretnél (nem kötelező)')}</label><input type="email" id="vjEm" maxlength="200" autocomplete="email">`}
    <input type="text" id="vjCsapda" class="sr" tabindex="-1" autocomplete="off" aria-hidden="true">
    <p class="small">${t('Az üzenetet és a megadott e-mail-címet csak a visszajelzés feldolgozásához használjuk.')} <a href="adatvedelem.html?lang=${nyelv}">${t('Adatkezelési tájékoztató')}</a></p>
    <div class="row"><button type="submit" class="btn pri">${t('Küldés')}</button></div>
    <p class="msg" id="vjMsg"></p>
  </form><div id="vjSajat"></div>`;
  vjSajat();
  $('vjF').addEventListener('submit', async e => {
    e.preventDefault();
    if ($('vjCsapda').value) return;   // robotcsapda
    const uzenet = $('vjSz').value.trim(), email = $('vjEm')?.value.trim() || null, msg = $('vjMsg');
    if (uzenet.length < 3) { msg.textContent = t('Írj egy kicsit többet.'); return; }
    const gomb = e.target.querySelector('[type=submit]'); gomb.disabled = true; msg.textContent = '';
    const {error} = await sb.from('visszajelzesek').insert({tipus: vjTipus, uzenet, email, nyelv, oldal: (navigator.userAgent || '').slice(0, 300)});
    gomb.disabled = false;
    if (error) { msg.textContent = hibaSzoveg(error); return; }
    vjKuldve = true; renderVissza(); panel.scrollTop = 0;
  });
}
/* ---------- beállítások: stílus, nyelv, adatkezelés ---------- */
function renderBeall() {
  const g = (v, ikon, cim) => `<button type="button" data-act="tema" data-v="${v}" aria-pressed="${tema === v}"><span aria-hidden="true">${ikon}</span><span>${t(cim)}</span></button>`;
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button>
  <h2>${t('Beállítások')}</h2>
  <h3>${t('Stílus')}</h3>
  <div class="seg temasel" role="group" aria-label="${t('Stílus')}">${g('vilagos', '☀️', 'Világos')}${g('sotet', '🌙', 'Sötét')}${g('auto', '🌓', 'Automatikus')}</div>
  <p class="small">${t('Automatikus: a telefonod vagy a géped beállítását követi.')}</p>
  <h3>${t('Nyelv')}</h3>
  ${nyelvValaszto()}
  <h3>👶 ${t('Babakocsi')}</h3>
  ${kocsiValaszto()}
  <p class="small">${t(KOCSI[kocsi][2])}</p>
  <h3>🏠 ${t('Kedvenc címek')}</h3>
  <p class="small">${cimek.length ? cimek.map(c => cimIkon(c) + ' ' + esc(cimNev(c))).join(' · ') : t('Még nincs kedvenc címed.')}</p>
  <p><button type="button" class="btn" data-act="cimekNyit">${t('Kedvenc címek kezelése')}</button></p>
  <h3>🙂 ${t('Fotók')}</h3>
  <label class="kapcs"><input type="checkbox" data-n="arcBe"${arcBe() ? ' checked' : ''}> ${t('Arcok automatikus elmosása feltöltés előtt')}</label>
  <p class="small">${t('A felismerés a telefonodon fut, a kép nem megy el sehova. Az első fotónál kb. 1,5 MB-ot tölt le.')}</p>
  <h3>⌚ ${t('Okosóra')}</h3>
  ${oraBeallitas()}
  <h3>🔔 ${t('Értesítések')}</h3>
  ${pushBeallitas()}
  <p><button type="button" class="btn" data-act="riasztNyit">⚠️ ${t('Riasztás a környékről')}</button></p>
  <h3>🎒 ${t('Offline csomag')}</h3>
  <p class="small">${t('Utazás előtt egy terület jelöléseit, fotóit, úthálózatát és térképét egyszerre letöltheted.')}${csomagok.length ? ' ' + t('Letöltött csomagok: {0}.', csomagok.length) : ''}</p>
  <p><button type="button" class="btn pri" data-act="csomagNyit">🎒 ${t('Offline csomag letöltése')}</button></p>
  <h3>🗺️ ${t('Offline térkép')}</h3>
  ${terkepBeallitas()}
  <h3>🧭 ${t('Útvonaltervezés net nélkül')}</h3>
  <label class="row small" style="align-items:flex-start"><input type="checkbox" id="uhBe" ${uhBe() ? 'checked' : ''} style="width:22px;height:22px;margin:0"> <span>${t('A térképen megnézett környékek úthálózatának mentése, hogy net nélkül is tudjak útvonalat tervezni')}</span></label>
  <p class="small">${t('Elmentett környékek (kb. 2×2 km): {0}.', Object.keys(uhMeta).length)}${uhSor.length ? ' ' + t('Letöltés folyamatban: még {0}.', uhSor.length) : ''} ${t('Egy környék letöltése kb. 0,5–3 MB adatforgalom.')}</p>
  <div class="row"><button type="button" class="btn hosszu" data-act="uhKornyek" ${uhBe() ? '' : 'disabled'}>⬇️ ${t('A térkép közepe körüli kb. 6×7 km letöltése most')}</button>
  ${Object.keys(uhMeta).length ? `<button type="button" class="btn" data-act="uhTorol">${t('Elmentett úthálózat törlése')}</button>` : ''}</div>
  <h3>💡 ${t('Bemutató')}</h3>
  <p><button type="button" class="btn" data-act="bemutato">${t('A rövid bemutató újra')}</button></p>
  <h3>${t('Adatkezelés')}</h3>
  <p class="small">${t('Hogy milyen adatot tárolunk, miért és meddig, azt az adatkezelési tájékoztató írja le.')}</p>
  <p><a class="btn" href="adatvedelem.html?lang=${nyelv}">🔒 ${t('Adatkezelési tájékoztató')}</a></p>`;
}
// push-értesítés: ha valaki hozzászól a jelölésedhez, vagy jelzi, hogy „Már nem így van” (supabase/functions/ertesit)
const VAPID_PUB = 'BCoppSHejnJr-XDoi1xzERlYCisdbPxyl9EC0REmrnpe0DG-AOXFyPMLVQ_R-SDj2h7AxvQQAhCMqPvgAoLm33g';
let pushUzenet = '';
const pushTud = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushBe = () => { try { return localStorage.getItem('gordulo-push') === '1' && Notification.permission === 'granted'; } catch (e) { return false; } };
const pushHirek = () => { try { return localStorage.getItem('gordulo-push-hirek') !== '0'; } catch (e) { return true; } };
async function pushHirekKapcsol(be) {
  pushUzenet = '';
  try {
    localStorage.setItem('gordulo-push-hirek', be ? '1' : '0');
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { const {error} = await sb.from('push_feliratkozasok').update({hirek: be}).eq('endpoint', sub.endpoint); if (error) throw error; }
  } catch (e) { pushUzenet = e.message || String(e); }
  if (view === 'beall') renderBeall();
}
const b64u8 = s => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - s.length % 4) % 4)); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function pushKapcsol(be) {
  pushUzenet = '';
  try {
    const reg = await navigator.serviceWorker.ready;
    if (be) {
      if (await Notification.requestPermission() !== 'granted') throw new Error(t('Az értesítések nincsenek engedélyezve ennél az oldalnál.'));
      const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: b64u8(VAPID_PUB)});
      const j = sub.toJSON();
      const {error} = await sb.from('push_feliratkozasok').upsert({endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, nyelv, hirek: pushHirek()}, {onConflict: 'endpoint'});
      if (error) throw error;
      localStorage.setItem('gordulo-push', '1');
    } else {
      const sub = await reg.pushManager.getSubscription();
      if (sub) { await sb.from('push_feliratkozasok').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
      localStorage.setItem('gordulo-push', '0');
    }
  } catch (e) { pushUzenet = e.message ? (e instanceof Error && !e.code ? e.message : hibaSzoveg(e)) : String(e); try { localStorage.setItem('gordulo-push', '0'); } catch (x) {} }
  if (view === 'beall') renderBeall();
}
function pushBeallitas() {
  if (!user) return `<p class="small">${t('Belépés után kérhetsz értesítést, ha valaki hozzászól a jelölésedhez.')}</p>`;
  const megj = ANDROID_APP ? t('Az Android-alkalmazásban ez még nem működik: nyisd meg a gordulunk.hu oldalt Chrome-ban, és ott kapcsold be.')
    : IOS && !matchMedia('(display-mode: standalone)').matches ? t('iPhone-on csak akkor működik, ha az oldalt a Főképernyőre teszed (Megosztás › Főképernyőhöz adás), és onnan nyitod meg.')
    : !pushTud() ? t('Ez a böngésző nem tud értesítést küldeni.') : '';
  return `<label class="row" style="align-items:flex-start;font-size:15px"><input type="checkbox" id="pushBe" ${pushBe() ? 'checked' : ''} ${pushTud() && !ANDROID_APP ? '' : 'disabled'} style="width:22px;height:22px;margin:0"> <span>${t('Szólj, ha valaki hozzászól a jelölésemhez, vagy jelzi, hogy már nem így van')}</span></label>
  ${pushBe() ? `<label class="row" style="align-items:flex-start;font-size:15px"><input type="checkbox" id="pushHirek" ${pushHirek() ? 'checked' : ''} style="width:22px;height:22px;margin:0"> <span>${t('Hírek és újdonságok a Gördülünk csapatától (ritkán)')}</span></label>` : ''}
  ${megj ? `<p class="small">${megj}</p>` : ''}${pushUzenet ? `<p class="msg">${esc(pushUzenet)}</p>` : ''}`;
}
document.addEventListener('change', async e => {
  if (!e.target.matches('input[data-n=mentLista]')) return;
  const it = items.get(sel); if (!it || !user) return;
  e.target.disabled = true;
  const hiba = await mentesValt(it, e.target.dataset.l, e.target.checked);
  e.target.disabled = false;
  if (hiba) { e.target.checked = !e.target.checked; $('mentHely').insertAdjacentHTML('beforeend', `<p class="msg">${esc(hiba)}</p>`); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'pushBe') { e.target.disabled = true; pushKapcsol(e.target.checked); }
  if (e.target.id === 'pushHirek') { e.target.disabled = true; pushHirekKapcsol(e.target.checked); }
});

// okosóra: navigáláskor értesítés minden fordulóról; a telefonnal párosított óra ezt mutatja
const ANDROID_APP = /GorduloApp/.test(navigator.userAgent);
let oraUzenet = '';
function oraBeallitas() {
  let be = false; try { be = localStorage.getItem('gordulo-ora') === '1'; } catch (e) {}
  if ('Notification' in window && Notification.permission !== 'granted') be = false;
  const megj = IOS
    ? t('Apple Watch: az iPhone csak lezárt képernyőnél küldi tovább az értesítéseket az órára, lezárt telefonon viszont a weboldalak nem futnak, ezért navigálás közben az Apple Watch nem tud jelezni. Ehhez külön iPhone-alkalmazás kellene.')
    : ANDROID_APP
      ? t('Az Android-alkalmazásban ez még nem működik: nyisd meg a gordulunk.hu oldalt Chrome-ban, és ott kapcsold be.')
      : t('Navigálás közben minden forduló előtt értesítést kapsz; a telefonnal párosított óra (pl. Wear OS) ezt is megmutatja.');
  return `<label class="kapcs"><input type="checkbox" data-n="oraBe"${be ? ' checked' : ''}${IOS || ANDROID_APP ? ' disabled' : ''}> ${t('Értesítés a fordulókról az órára')}</label>
  <p class="small">${megj}</p>${oraUzenet ? `<p class="msg">${oraUzenet}</p>` : ''}`;
}
document.addEventListener('change', async e => {
  const n = e.target.dataset?.n; if (!n) return;
  if (n === 'arcBe') { try { localStorage.setItem('gordulo-arc', e.target.checked ? '1' : '0'); } catch (x) {} if (e.target.checked) arcBetolt().catch(() => {}); }
  else if (n === 'setaKor' && setaUj) { setaUj.kor = e.target.checked; setaUtFrissit(); }
  else if (n === 'setaUjNyilv' && setaUj) setaUj.nyilvanos = e.target.checked;
  else if (n === 'setaUjRiaszt' && setaUj) setaUj.riaszt = e.target.checked;
  else if (n === 'setaUjCsalad' && setaUj) setaUj.csaladnak = e.target.checked;
  else if ((n === 'setaRiaszt' || n === 'setaNyilv' || n === 'setaCsalad') && setak.get(setaSel)) {
    const s = setak.get(setaSel), mez = {setaRiaszt: 'riaszt', setaNyilv: 'nyilvanos', setaCsalad: 'csaladnak'}[n];
    e.target.disabled = true;
    const {error} = await sb.from('setak').update({[mez]: e.target.checked}).eq('id', s.id);
    if (error) { e.target.checked = !e.target.checked; $('setaMsg').textContent = hibaSzoveg(error); } else s[mez] = e.target.checked;
    e.target.disabled = false;
    if (!error && view === 'seta') renderSeta();
  }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'uhBe') return;
  try { localStorage.setItem('gordulo-uthalo-be', e.target.checked ? '1' : '0'); } catch (x) {}
  if (e.target.checked) uhNezet(); else uhSor = [];
});
document.addEventListener('change', async e => {
  if (!e.target.matches('input[data-n=oraBe]')) return;
  oraUzenet = '';
  let be = e.target.checked;
  if (be) {
    if (!('Notification' in window)) { be = false; oraUzenet = t('Ez a böngésző nem tud értesítést küldeni.'); }
    else {
      const eng = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (eng !== 'granted') { be = false; oraUzenet = t('Az értesítések nincsenek engedélyezve, így az órára sem tudok jelezni.'); }
      else {
        try {
          const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
          const o = {body: t('Az órán is látod majd, merre kell fordulni.'), tag: 'gordulo-nav', icon: 'ikon-192.png', badge: 'ikon-192.png'};
          if (reg) await reg.showNotification('⌚ Gördülünk', o); else new Notification('⌚ Gördülünk', o);
        } catch (x) {}
      }
    }
  }
  try { localStorage.setItem('gordulo-ora', be ? '1' : '0'); } catch (x) {}
  if (nav) nav.ora = be;
  if (view === 'beall') renderBeall();
});
// a nyelvválasztó (a listában, a fiókban és az útvonalnál)
function nyelvValaszto() {
  return `<label class="small utnyelv">🌐 <select data-n="nyelv" aria-label="${t('Nyelv')}">${Object.entries(NYELV).map(([k, v]) => `<option value="${k}"${k === nyelv ? ' selected' : ''}>${v.nev}</option>`).join('')}</select></label>`;
}
// az index.html állandó feliratai
function feliratok() {
  document.documentElement.lang = nyelv === 'zh' ? 'zh-Hans' : nyelv;
  document.title = 'Gördülünk – ' + t('babakocsis térkép');
  document.querySelector('.logo span').textContent = t('babakocsis térkép');
  document.querySelector('.logo').setAttribute('aria-label', t('Gördülünk kezdőlap'));
  hely.placeholder = t('Keresés…'); hely.setAttribute('aria-label', t('Hely keresése'));
  $('ujBtn').textContent = t('Új jelölés');
  if (!user) $('fiokBtn').textContent = t('Belépés');
  $('map').setAttribute('aria-label', t('Térkép'));
  $('holBtn').title = t('Hol vagyok?'); $('holBtn').setAttribute('aria-label', t('Hol vagyok?'));
  $('menuBtn').setAttribute('aria-label', t('Menü')); $('menu').setAttribute('aria-label', t('Menü'));
  $('menuZar').setAttribute('aria-label', t('Bezárás'));
  $('menuLista').textContent = t('Jelölések');
  $('menuTelefon').textContent = t('Telepítsd a telefonodra'); $('menuTelefon').hidden = appban;
  $('menuBeall').textContent = t('Beállítások');
  $('menuVissza').textContent = t('Visszajelzés');
  $('menuHirek').textContent = t('Hírek');
  $('menuBolt').textContent = t('Bolt'); $('menuPartner').textContent = t('Partnereknek');
  $('menuTop').textContent = t('Toplista');
  $('menuKozel').textContent = t('A közelemben');
  $('menuGyors').textContent = t('Akadály jelzése');
  $('menuAjanlo').textContent = t('Hova menjünk ma?'); $('menuSetak').textContent = t('Séták');
  $('menuHaza').textContent = t('Útvonal haza'); $('menuRiaszt').textContent = t('Riasztás a környékről');
  $('menuProgram').textContent = t('Programok'); $('menuCsalad').textContent = t('Családunk');
  $('gyorsBtn').title = t('Akadály jelzése'); $('gyorsBtn').setAttribute('aria-label', t('Akadály jelzése'));
  document.querySelector('.legend').innerHTML = `<span><i style="background:var(--g)"></i>${t('Könnyen járható')}</span><span><i style="background:var(--y)"></i>${t('Nehézkes')}</span><span><i style="background:var(--r)"></i>${t('Nem járható')}</span><span><b class="jt"></b>${t('Helyek: játszótér, pelenkázó, szoptatóhely, lift, családbarát hely')}</span><span>⚠️ ${t('Ideiglenes akadály')}</span>`;
}
feliratok();
// ha a felhasználó elhúzza a térképet, a követés szünetel, amíg vissza nem kapcsolja
map.on('dragstart', () => { if (nav && nav.kovet) { nav.kovet = false; navRajz(null); } });

/* ---------- új jelölés ---------- */
const ujDraft = () => ({t: 'pont', pts: [], wps: [], koveti: true, keres: false, utHiba: '', st: 'g', name: '', tags: [], note: '', blob: null, prev: ''});
function startNew() {
  if (!user) { draft = ujDraft(); view = 'auth'; render(); renderAuth('be', t('Jelölni belépés után tudsz. Ha még nincs fiókod, regisztrálj, csak egy perc.')); return; }
  draft = draft || ujDraft();
  view = 'new'; render(); panel.scrollTop = 0;
}
$('ujBtn').addEventListener('click', startNew);

function renderNew() {
  const h = HELYEK[draft.t];
  const szerk = !!draft.szerk;
  panel.innerHTML = `<button type="button" class="back" data-act="cancel">‹ ${t('Mégse')}</button><h2>${szerk ? t('Jelölés szerkesztése') : t('Új jelölés')}</h2>
  ${szerk ? `<p class="sub">${t(TIPUS[draft.t])}</p>` : `<div class="seg segt">${Object.entries(TIPUS).map(([k, v]) => `<button type="button" data-act="nt" data-t="${k}" aria-pressed="${draft.t === k}">${t(v)}</button>`).join('')}</div>`}
  <p class="loc" id="loc"></p>
  <label class="f" for="nname">${t('Megnevezés')} <span class="small">(${t('nem kötelező')})</span></label><input type="text" id="nname" maxlength="80" value="${esc(draft.name)}" placeholder="${t(h ? h.pelda : 'pl. Rámpa a könyvtár bejáratánál')}">
  <span class="f">${t(h ? h.kerdes : 'Milyen babakocsival?')}</span>
  <div class="stsel">${['g', 'y', 'r'].map(s => `<button type="button" class="st-${s}" data-act="nst" data-s="${s}" aria-pressed="${draft.st === s}">${stNev(draft.t, s)}</button>`).join('')}</div>
  <span class="f" style="margin-bottom:0">${h ? t('Mi van ott?') : t('Címkék')}</span>
  <div class="chips">${(h ? h.tags : TAGS).map(c => `<button type="button" class="chip" data-act="tag" data-t="${esc(c)}" aria-pressed="${draft.tags.includes(c)}">${esc(t(c))}</button>`).join('')}</div>
  ${draft.t === 'akadaly' ? `<span class="f">${t('Meddig látszódjon?')}</span>
  <div class="seg lejarsel" role="group">${szerk ? `<button type="button" data-act="nlejar" data-v="0" aria-pressed="${!draft.lejarNap}">${t('Marad')}</button>` : ''}${LEJAR_NAP.map(n => `<button type="button" data-act="nlejar" data-v="${n}" aria-pressed="${(szerk ? draft.lejarNap : draft.lejarNap || akadalyNap(draft.tags)) === n}">${n === 1 ? t('1 nap') : n === 7 ? t('1 hét') : n === 14 ? t('2 hét') : n === 30 ? t('1 hónap') : t('{0} nap', n)}</button>`).join('')}</div>
  <p class="small" style="margin:6px 0 0">${t('Utána magától eltűnik. Ha valaki megerősíti, hogy még ott van, tovább látszik.')}</p>` : ''}
  <label class="f" for="nphoto">${t('Fotó')} (${t('nem kötelező')})</label><input type="file" id="nphoto" accept="image/*">
  <p class="small" style="margin:6px 0 0">${t('Arcok, gyerekek és rendszámok ne látszódjanak rajta.')}</p><div class="prev" id="prev">${draft.prev ? `<img src="${draft.prev}" alt="${t('Előnézet')}">` : szerk && draft.regiFoto && !draft.fotoTorol ? `<img src="${esc(fotoUrl(draft.regiFoto))}" crossorigin="anonymous" alt="${t('Előnézet')}">` : ''}</div>
  ${szerk && (draft.regiFoto || draft.blob) ? `<label class="row small" style="margin-top:6px"><input type="checkbox" data-act="fotoTorol" ${draft.fotoTorol ? 'checked' : ''} style="width:22px;height:22px;margin:0"> ${t('Fotó törlése')}</label>` : ''}
  <label class="f" for="nnote">${t('Leírás')}</label><textarea id="nnote" maxlength="1000" placeholder="${t('Mire figyeljenek a többiek?')}">${esc(draft.note)}</textarea>
  <p class="msg" id="nmsg"></p><div class="row"><button type="button" class="btn pri" id="nsave" data-act="save">${t('Mentés')}</button><button type="button" class="btn" data-act="cancel">${t('Mégse')}</button></div>`;
  $('nname').addEventListener('input', e => { draft.name = e.target.value; upNew(); });
  $('nnote').addEventListener('input', e => { draft.note = e.target.value; });
  $('nphoto').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    const d = draft; $('prev').innerHTML = `<p class="small">${t('Fotó feldolgozása…')}</p>`;
    try {
      const k = await kepKicsinyit(f); if (d !== draft) return;
      d.blob = k.blob; d.prev = k.prev; d.arcok = k.arcok;
      $('prev').innerHTML = `<img src="${d.prev}" alt="${t('Előnézet')}">${arcUzenet(k.arcok) ? `<p class="small">${arcUzenet(k.arcok)}</p>` : ''}`;
    } catch (x) { $('prev').innerHTML = ''; $('nmsg').textContent = t('Ezt a képet nem tudom megnyitni. Próbálj JPG-t vagy PNG-t.'); }
  });
  upNew();
}
function drawDraft() {
  draftLayer.clearLayers();
  if (!draft || view !== 'new' || !draft.pts.length) return;
  if (draft.t !== 'szakasz') L.marker(draft.pts[0], {icon: pinIcon(draft.st, true, draft.t), interactive: false}).addTo(draftLayer);
  else {
    if (draft.pts.length > 1) L.polyline(draft.pts, {color: COL[draft.st], weight: 7, opacity: draft.keres ? .45 : .9, dashArray: draft.koveti ? null : '2 12', lineCap: 'round', lineJoin: 'round', interactive: false}).addTo(draftLayer);
    draft.wps.forEach(p => L.circleMarker(p, {radius: 7, color: COL[draft.st], weight: 4, fillColor: '#fff', fillOpacity: 1, interactive: false}).addTo(draftLayer));
  }
}
function upNew() {
  if (!draft || view !== 'new') return;
  const szak = draft.t === 'szakasz', n = szak ? (draft.szerk ? draft.pts.length : draft.wps.length) : draft.pts.length, need = szak ? 2 : 1;
  if (draft.szerk && szak) { $('loc').innerHTML = t('A szakasz vonalát itt nem lehet módosítani; ehhez töröld, és jelöld be újra, vagy használd az „Igazítás az úthoz” gombot.'); $('hint').textContent = ''; $('nsave').disabled = false; drawDraft(); return; }
  $('loc').innerHTML = !szak ? (n ? t('Hely kijelölve. Koppints máshova, ha módosítanád.') : t('Koppints a térképen a helyre.'))
    : `${t('Koppints a szakasz elejére, aztán a végére. Ha kanyarodik, közben is koppints egyet-egyet.')} ${t('Pontok:')} ${n}${n ? ` · <button type="button" class="link" data-act="undo" style="padding:0;min-height:0">${t('utolsó törlése')}</button>` : ''}
      <label class="row" style="margin-top:6px;font-size:15px;color:var(--ink)"><input type="checkbox" data-act="kovet" ${draft.koveti ? 'checked' : ''} style="width:22px;height:22px;margin:0"> ${t('A vonal kövesse az utat')}</label>
      ${draft.keres ? `<span>${t('Útvonal keresése…')}</span>` : ''}${draft.utHiba ? `<span style="color:var(--r)">${esc(draft.utHiba)}</span>` : ''}`;
  $('hint').textContent = !szak ? t('Koppints a helyre a térképen') : n ? t('Koppints a következő pontra') : t('Koppints a szakasz elejére');
  $('nsave').disabled = n < need || draft.keres;
  $('nmsg').textContent = n < need ? (!szak ? t('Jelöld ki a helyet a térképen.') : t('Legalább két pont kell a szakaszhoz.')) : '';
  drawDraft();
}
function onMapClick(e) {
  if (view !== 'new' || !draft || (draft.szerk && draft.t === 'szakasz')) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  if (!magyarE(p)) { $('nmsg').textContent = t('Csak Magyarországon belül lehet jelölni.'); return; }
  if (draft.t !== 'szakasz') { draft.pts = [p]; upNew(); }
  else if (draft.wps.length >= 50) { $('nmsg').textContent = t('Egy szakasz legfeljebb 50 pontból állhat.'); }
  else { draft.wps.push(p); frissitUt(); }
}
map.on('click', onMapClick);

// ha nincs megadva név: típus + a hely utcája/neve (Photon visszakeresés), különben csak a típus
const nagyKezdo = s => s.charAt(0).toUpperCase() + s.slice(1);
async function autoNev(d) {
  const alap = d.alap || (d.t === 'akadaly' && d.tags?.[0] ? nagyKezdo(d.tags[0]) : null) || HELYEK[d.t]?.nev || (d.t === 'szakasz' ? 'Útszakasz' : 'Jelölés');
  const [lat, lng] = d.pts[Math.floor(d.pts.length / 2)];
  try {
    const ac = new AbortController(); setTimeout(() => ac.abort(), 3000);
    const j = await (await fetch(`https://photon.komoot.io/reverse?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}&lang=default`, {signal: ac.signal})).json();
    const p = j.features?.[0]?.properties || {};
    const hol = [p.street || p.name, p.district || p.city].filter(Boolean);
    if (d.alap === '') return hol.length ? [...new Set(hol)].join(', ') : t('Kijelölt hely');
    if (hol.length) return (alap + ' – ' + [...new Set(hol)].join(', ')).slice(0, 80);
  } catch (e) {}
  return d.alap === '' ? t('Kijelölt hely') : alap;
}

async function saveSzerk() {
  const btn = $('nsave'), d = draft; btn.disabled = true; $('nmsg').textContent = t('Mentés…');
  if (!navigator.onLine) { $('nmsg').textContent = t('Szerkeszteni csak net mellett lehet.'); btn.disabled = false; return; }
  let foto = null;
  try {
    const mod = {allapot: d.st, cimkek: d.tags, leiras: d.note.trim() || null};
    if (d.t === 'akadaly' && d.lejarNap) mod.lejar = new Date(Date.now() + d.lejarNap * 86400e3).toISOString();
    if (d.name.trim().length >= 2) mod.nev = d.name.trim();
    if (d.t !== 'szakasz') mod.geom = {type: 'Point', coordinates: [d.pts[0][1], d.pts[0][0]]};
    if (d.blob && !d.fotoTorol) {
      foto = `${user.id}/${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from('fotok').upload(foto, d.blob, {contentType: 'image/jpeg', upsert: false});
      if (up.error) throw up.error;
      mod.foto_ut = foto;
    } else if (d.fotoTorol) mod.foto_ut = null;
    const {error} = await sb.from('jelolesek').update(mod).eq('id', d.szerk);
    if (error) throw error;
    // a régi fotó törlése, ha lecseréltük vagy töröltük
    if (d.regiFoto && 'foto_ut' in mod) sb.storage.from('fotok').remove([d.regiFoto]).catch(() => {});
    const id = d.szerk; draft = null; draftLayer.clearLayers();
    await refreshItem(id); open(id);
  } catch (err) {
    if (foto) sb.storage.from('fotok').remove([foto]).catch(() => {});
    $('nmsg').textContent = hibaSzoveg(err); btn.disabled = false;
  }
}
function szerkeszt(it) {
  const d = ujDraft();
  Object.assign(d, {szerk: it.id, t: it.tipus, st: it.allapot, lejarNap: 0, name: it.nev, tags: it.cimkek.slice(), note: it.leiras || '', regiFoto: it.foto_ut || null,
    pts: it.tipus === 'szakasz' ? it.geom.coordinates.map(ll) : [ll(it.geom.coordinates)]});
  draft = d; view = 'new'; render(); panel.scrollTop = 0;
}

async function saveNew() {
  if (draft?.szerk) return saveSzerk();
  const btn = $('nsave'); btn.disabled = true; $('nmsg').textContent = t('Mentés…');
  const geom = draft.t !== 'szakasz' ? {type: 'Point', coordinates: [draft.pts[0][1], draft.pts[0][0]]} : {type: 'LineString', coordinates: egyszerusit(draft.pts).map(p => [p[1], p[0]])};
  const adat = {tipus: draft.t, geom, allapot: draft.st, nev: draft.name.trim().length >= 2 ? draft.name.trim() : null, cimkek: draft.tags, leiras: draft.note.trim() || null};
  if (draft.t === 'akadaly') adat.lejar = new Date(Date.now() + (draft.lejarNap || akadalyNap(draft.tags)) * 86400e3).toISOString();
  const hiba = await jelolesMent(adat, draft);
  if (hiba && $('nmsg')) { $('nmsg').textContent = hiba; btn.disabled = false; }
}
// új jelölés mentése (űrlapról vagy a gyors jelentésből); net nélkül sorba teszi. Siker: '' (és megnyitja), különben a hibaüzenet.
async function jelolesMent(adat, d) {
  const kesz = () => { if (draft === d) { draft = null; draftLayer.clearLayers(); } };
  const sorbaTesz = async () => {
    try {
      const k = await sorba({tip: 'uj', adat, foto: d.blob ? await d.blob.arrayBuffer() : null});
      kesz(); open('helyi-' + k); return '';
    } catch (e) { return t('Net nélkül ebben a böngészőben nem tudom elmenteni.'); }
  };
  if (!navigator.onLine) return sorbaTesz();
  const nev0 = adat.nev;
  let foto = null;
  try {
    if (d.blob) {
      foto = `${user.id}/${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from('fotok').upload(foto, d.blob, {contentType: 'image/jpeg', upsert: false});
      if (up.error) throw up.error;
    }
    if (!adat.nev) adat.nev = await autoNev({...d, tags: adat.cimkek});
    const {data, error} = await sb.from('jelolesek').insert({...adat, foto_ut: foto}).select('id').single();
    if (error) throw error;
    kesz(); pushKerdes = true;
    setTimeout(szintEllenoriz, 1500);
    await refreshItem(data.id);
    open(data.id);
    return '';
  } catch (err) {
    if (foto) sb.storage.from('fotok').remove([foto]).catch(() => {});
    if (halozatHiba(err)) { adat.nev = nev0; return sorbaTesz(); }
    return hibaSzoveg(err);
  }
}

/* ---------- offline mentések sora: net esetén feltöltjük ---------- */
// egy net nélkül mentett jelölés a térképen (amíg fel nem töltjük)
function helyiElem(s) {
  const a = s.adat, pts = a.geom.type === 'Point' ? [a.geom.coordinates] : a.geom.coordinates;
  const lat = pts.map(p => p[1]), lng = pts.map(p => p[0]);
  return {id: 'helyi-' + s.k, helyi: true, tipus: a.tipus, geom: a.geom, allapot: a.allapot, nev: a.nev || (a.tipus === 'akadaly' && a.cimkek?.[0] ? t(nagyKezdo(a.cimkek[0])) : t(HELYEK[a.tipus]?.nev || (a.tipus === 'szakasz' ? 'Útszakasz' : 'Jelölés'))),
    cimkek: a.cimkek, leiras: a.leiras, foto_ut: null, szerzo: s.u, szerzo_nev: profil?.nev || '', letrehozva: new Date(s.ido).toISOString(),
    min_lat: Math.min(...lat), max_lat: Math.max(...lat), min_lng: Math.min(...lng), max_lng: Math.max(...lng),
    atlag: 0, ertekeles_db: 0, hozzaszolas_db: 0, igy_van_db: 0, mar_nem_db: 0, rejtett: false, lejar: a.lejar || null};
}
async function sorOlvas() {
  try { sorLista = await tar.osszes('sor'); } catch (e) { sorLista = []; }
  const kell = new Set(sajatSor().filter(s => s.tip === 'uj').map(s => 'helyi-' + s.k));
  items.forEach((v, k) => { if (v.helyi && !kell.has(k)) { items.delete(k); const l = layers.get(k); if (l) featLayer.removeLayer(l); layers.delete(k); } });
  sajatSor().filter(s => s.tip === 'uj').forEach(s => { const h = helyiElem(s); items.set(h.id, h); drawItem(h); });
  offSav();
}
async function sorba(s) {
  s.u = user.id; s.ido = Date.now();
  // értékelésből és megerősítésből jelölésenként csak a legutóbbi számít
  if (s.tip === 'ert' || s.tip === 'megerosit') {
    const regi = sajatSor().filter(r => r.tip === s.tip && r.jeloles === s.jeloles).map(r => r.k);
    if (regi.length) await tar.torol('sor', regi);
  }
  const k = await tar.tesz('sor', s);
  await sorOlvas();
  return k;
}
// egy elem feltöltése: true = kész, null = nincs net (később újra), egyéb hiba esetén a hibaüzenet szövege
async function feltolt(s) {
  const baj = e => halozatHiba(e) || /JWT|401/.test(e?.message || '') ? null : hibaSzoveg(e);
  try {
    if (s.tip === 'uj') {
      let foto = null;
      if (s.foto) {
        foto = `${s.u}/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from('fotok').upload(foto, new Blob([s.foto], {type: 'image/jpeg'}), {contentType: 'image/jpeg', upsert: false});
        if (up.error) return baj(up.error);
      }
      const a = {...s.adat};
      if (!a.nev) { const c = a.geom.type === 'Point' ? [a.geom.coordinates] : a.geom.coordinates; a.nev = await autoNev({t: a.tipus, pts: c.map(ll), tags: a.cimkek}); }
      const {data, error} = await sb.from('jelolesek').insert({...a, foto_ut: foto}).select('id').single();
      if (error) { if (foto) sb.storage.from('fotok').remove([foto]).catch(() => {}); return baj(error); }
      if (sel === 'helyi-' + s.k) sel = data.id;
      await refreshItem(data.id);
      return true;
    }
    const r = s.tip === 'ert' ? await sb.from('ertekelesek').upsert({jeloles: s.jeloles, szerzo: s.u, csillag: s.csillag})
      : s.tip === 'megerosit' ? (s.v === null ? await sb.from('megerositesek').delete().eq('jeloles', s.jeloles).eq('szerzo', s.u)
        : await sb.from('megerositesek').upsert({jeloles: s.jeloles, szerzo: s.u, igy_van: s.v}))
      : await sb.from('hozzaszolasok').insert({jeloles: s.jeloles, szoveg: s.szoveg});
    if (r.error) return baj(r.error);
    await refreshItem(s.jeloles);
    return true;
  } catch (e) { return baj(e); }
}
let szinkronFut = false;
async function szinkron() {
  if (szinkronFut || !user || !sajatSor().length) return;
  szinkronFut = true;
  let kesz = 0, hibak = [];
  try {
    await sb.auth.getSession();          // lejárt belépést előbb megújítja
    for (const s of sajatSor()) {
      const e = await feltolt(s);
      if (e === null) { setOffline(true); break; }
      await tar.torol('sor', s.k);
      if (e === true) kesz++; else hibak.push(e);
    }
  } catch (e) {}
  await sorOlvas();
  szinkronFut = false;
  if (kesz || hibak.length) {
    const h = $('hint');
    h.textContent = (kesz ? t('Feltöltve: {0} net nélkül mentett elem.', kesz) : '') + (hibak.length ? ' ' + t('Nem sikerült feltölteni:') + ' ' + hibak.join('; ') : '');
    h.classList.add('on'); setTimeout(() => { if (view !== 'new') h.classList.remove('on'); }, hibak.length ? 9000 : 4000);
    if (view === 'detail') renderDetail(); else if (view === 'list') renderList();
  }
}
addEventListener('online', () => { load(); szinkron(); });
addEventListener('offline', () => setOffline(true));
// a navigator.onLine nem mindig megbízható (pl. az Android-alkalmazásban): ha van várakozó mentés, időnként újrapróbáljuk
setInterval(() => { if (sajatSor().length && navigator.onLine) szinkron(); }, 60000);

/* ---------- moderálás ---------- */
async function renderMod() {
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza')}</button><h2>${t('Jelentések')}</h2><div id="modL"><p class="small">${t('Betöltés…')}</p></div>`;
  const {data, error} = await sb.from('jelentesek').select('id,ok,letrehozva,jeloles,hozzaszolas,jelolesek(nev,rejtett),hozzaszolasok(szoveg,rejtett,jeloles)').eq('lezarva', false).order('letrehozva');
  if (view !== 'mod') return;
  $('modL').innerHTML = error ? `<p class="msg">${esc(hibaSzoveg(error))}</p>` : data.length ? data.map(r => `<div class="box">
    <b>${r.hozzaszolas ? t('Hozzászólás') : t('Jelölés')}:</b> ${esc(r.hozzaszolas ? r.hozzaszolasok?.szoveg : r.jelolesek?.nev)}
    <p class="small" style="margin:4px 0">${t('Indok:')} ${esc(r.ok)} · ${mikor(r.letrehozva)}</p>
    <div class="row">${r.jeloles ? `<button type="button" class="btn" data-act="open" data-id="${esc(r.jeloles)}">${t('Megnyitás')}</button>` : ''}
    <button type="button" class="btn" data-act="modHide" data-r="${esc(r.id)}" data-k="${r.hozzaszolas ? 'h' : 'j'}" data-id="${esc(r.hozzaszolas || r.jeloles)}">${t('Elrejtés és lezárás')}</button>
    <button type="button" class="btn" data-act="modClose" data-r="${esc(r.id)}">${t('Rendben van, lezárás')}</button></div></div>`).join('') : `<p class="box">${t('Nincs nyitott jelentés.')}</p>`;
  const vj = await sb.from('visszajelzesek').select('id,letrehozva,tipus,uzenet,email,nyelv').eq('kesz', false).order('letrehozva', {ascending: false});
  if (view !== 'mod' || vj.error) return;
  $('modL').insertAdjacentHTML('beforeend', `<h3>${t('Visszajelzések')} (${vj.data.length})</h3>` + (vj.data.length ? vj.data.map(v => `<div class="box">
    <b>${VJ_TIPUS[v.tipus]?.[0] || '💬'} ${t(VJ_TIPUS[v.tipus]?.[1] || 'Egyéb')}</b> <span class="small">· ${mikor(v.letrehozva)} · ${esc(v.nyelv || '')}</span>
    <p class="desc" style="margin:6px 0">${esc(v.uzenet)}</p>
    ${v.email ? `<p class="small" style="margin:0"><a href="mailto:${esc(v.email)}">${esc(v.email)}</a></p>` : ''}
    <div class="row"><button type="button" class="btn" data-act="vjKesz" data-id="${esc(v.id)}">${t('Elolvastam, lezárás')}</button></div></div>`).join('') : `<p class="box">${t('Nincs új visszajelzés.')}</p>`));
}

/* ---------- időjárás (Open-Meteo, kulcs nélkül): hőségben árnyékos, esőben fedett helyek ---------- */
// a szűrő: csak azok a helyek látszanak, amelyek ilyen időben jók (az utak és akadályok maradnak)
const IDO_SZURO = {
  arnyek: {nev: 'Árnyékos helyek', jo: it => !HELYEK[it.tipus] || it.tipus === 'akadaly' || it.tipus === 'csaladbarat' || it.cimkek?.some(c => c === 'árnyékos' || c === 'fedett')},
  fedett: {nev: 'Fedett helyek', jo: it => !HELYEK[it.tipus] || ['akadaly', 'csaladbarat', 'pelenkazo', 'szoptato', 'lift'].includes(it.tipus) || it.cimkek?.includes('fedett')}
};
let idojaras = null, idoKerve = 0, idoHely = null;
async function idoBetolt() {
  const c = map.getCenter(), h = [Math.round(c.lat * 10) / 10, Math.round(c.lng * 10) / 10];   // kb. 10 km pontossággal
  if (!navigator.onLine || (idojaras && idoHely && idoHely[0] === h[0] && idoHely[1] === h[1] && Date.now() - idoKerve < 1800e3)) return;
  if (Date.now() - idoKerve < 20e3) return;
  idoKerve = Date.now(); idoHely = h;
  try {
    const ac = new AbortController(); setTimeout(() => ac.abort(), 6000);
    const j = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${h[0]}&longitude=${h[1]}&current=temperature_2m,precipitation,weather_code,uv_index,is_day&timezone=auto`, {signal: ac.signal})).json();
    const k = j.current; if (!k) return;
    idojaras = {fok: Math.round(k.temperature_2m), csap: k.precipitation || 0, kod: k.weather_code, uv: k.uv_index || 0, nappal: !!k.is_day};
    if (view === 'list') renderList();
  } catch (e) {}
}
function idoTipus(w) {
  if (!w) return null;
  const eso = w.csap >= 0.1 || (w.kod >= 51 && w.kod <= 67) || (w.kod >= 80 && w.kod <= 82) || w.kod >= 95;
  const ho = (w.kod >= 71 && w.kod <= 77) || w.kod === 85 || w.kod === 86;
  if (ho) return 'ho';
  if (eso) return 'eso';
  if (w.fok >= 27 || (w.uv >= 7 && w.fok >= 22)) return 'hoseg';
  if (w.fok <= 0) return 'fagy';
  return 'jo';
}
function idoHtml() {
  const w = idojaras, tp = idoTipus(w); if (!tp) return '';
  const ikon = {ho: '🌨️', eso: '🌧️', hoseg: '☀️', fagy: '❄️', jo: w.nappal ? (w.kod <= 1 ? '☀️' : '⛅') : '🌙'}[tp];
  const szoveg = {
    ho: t('Havazik: a járda csúszós lehet, a fedett helyek most jobbak.'),
    eso: t('Esik az eső: fedett helyeket ajánlok.'),
    hoseg: t('Hőség van: árnyékos játszóteret és hűvös helyet ajánlok. Legyen nálatok víz!'),
    fagy: t('Fagy van: a járda síkos lehet, figyeljetek a jeges szakaszokra.'),
    jo: t('Jó idő van a sétához.')
  }[tp];
  const sz = tp === 'hoseg' ? 'arnyek' : tp === 'eso' || tp === 'ho' ? 'fedett' : '';
  return `<div class="idokartya"><span class="idoikon" aria-hidden="true">${ikon}</span><div><b>${w.fok} °C</b> · ${szoveg}
    ${sz ? `<br><button type="button" class="link" data-act="idoSzuro" data-v="${sz}" aria-pressed="${idoSzuro === sz}">${idoSzuro === sz ? '✓ ' + t(IDO_SZURO[sz].nev) + ' · ' + t('mindent mutass') : t('Mutasd: {0}', t(IDO_SZURO[sz].nev).toLowerCase())}</button>` : ''}</div></div>`;
}

/* ---------- szűrőgombok a térkép tetején: egy koppintás = csak ez látszik, még egy = minden ---------- */
const KAT = {utak: ['g', 'y', 'r'], jatszoter: ['jatszoter'], pelenkazo: ['pelenkazo'], szoptato: ['szoptato'], lift: ['lift'], csaladbarat: ['csaladbarat'], akadaly: ['akadaly']};
const KAT_NEV = {utak: ['〰️', 'Utak'], jatszoter: ['🛝', 'Játszóterek'], pelenkazo: ['🚼', 'Pelenkázók'], szoptato: ['🤱', 'Szoptatóhelyek'], lift: ['🛗', 'Liftek'], csaladbarat: ['☕', 'Családbarát'], akadaly: ['⚠️', 'Akadályok']};
function katAktiv() {
  const be = Object.keys(flt).filter(k => flt[k]).sort().join();
  if (be === Object.keys(flt).sort().join()) return '';
  for (const [k, l] of Object.entries(KAT)) if (be === l.slice().sort().join()) return k;
  return null;     // vegyes (a listában kézzel állították)
}
function szurosavRajz() {
  const s = $('szurosav'); if (!s) return;
  const a = katAktiv();
  s.innerHTML = Object.entries(KAT_NEV).map(([k, [ikon, nev]]) => `<button type="button" data-kat="${k}" aria-pressed="${a === k}"><span aria-hidden="true">${ikon}</span> ${t(nev)}</button>`).join('')
    + `<button type="button" data-kat="nyitva" aria-pressed="${nyitvaSzuro}"><span aria-hidden="true">🕒</span> ${t('Most nyitva')}</button>`
    + (idoSzuro ? `<button type="button" data-kat="ido" aria-pressed="true">${idoSzuro === 'arnyek' ? '☀️' : '☔'} ${t(IDO_SZURO[idoSzuro].nev)} ✕</button>` : '');
  s.setAttribute('aria-label', t('Szűrők'));
}
function szuroValtozott() { drawAll(); szurosavRajz(); if (view === 'list') renderList(); }
$('szurosav').addEventListener('click', e => {
  const b = e.target.closest('[data-kat]'); if (!b) return;
  const k = b.dataset.kat;
  if (k === 'nyitva') {
    nyitvaSzuro = !nyitvaSzuro;
    if (nyitvaSzuro) { const h = $('hint'); h.textContent = t('A biztosan zárva lévő helyeket elrejtem; ahol nem tudjuk a nyitvatartást, az látszik.'); h.classList.add('on'); setTimeout(() => { if (view !== 'new') h.classList.remove('on'); }, 4500); }
  } else if (k === 'ido') idoSzuro = '';
  else {
    const most = katAktiv() === k;
    for (const f of Object.keys(flt)) flt[f] = most || KAT[k].includes(f);
  }
  szuroValtozott();
});

/* ---------- gyors jelentés: ⚠️ → ok kiválasztása → kész (a hely a GPS-ből) ---------- */
let gyors = null;      // {hely: [lat,lng] | null, pont: m, keres, hiba, blob, prev, kezi}
function gyorsNyit() {
  if (!user) { view = 'auth'; render(); renderAuth('be', t('Jelezni belépés után tudsz. Ha még nincs fiókod, regisztrálj, csak egy perc.')); return; }
  gyors = {hely: null, pont: 0, keres: true, hiba: '', blob: null, prev: '', kezi: false, ment: false};
  view = 'gyors'; render(); panel.scrollTop = 0;
  const g = gyors;
  helyKer(p => {
    if (g !== gyors) return;
    const h = [+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)];
    g.keres = false;
    if (!magyarE(h)) { g.hiba = t('A helyed most nem Magyarországon van. Koppints a térképen az akadály helyére.'); g.kezi = true; }
    else if (!g.kezi) { g.hely = h; g.pont = Math.round(p.coords.accuracy || 0); map.setView(h, Math.max(map.getZoom(), 17)); akadalyKerdes(h); }
    if (view === 'gyors') renderGyors();
  }, e => {
    if (g !== gyors) return;
    g.keres = false; g.kezi = true; g.hiba = helyHiba(e) + ' ' + t('Koppints a térképen az akadály helyére.');
    if (view === 'gyors') renderGyors();
  });
}
function gyorsRajz() {
  draftLayer.clearLayers();
  if (view === 'gyors' && gyors?.hely) L.marker(gyors.hely, {icon: pinIcon('r', true, 'akadaly'), interactive: false}).addTo(draftLayer);
}
function renderGyors() {
  const g = gyors; if (!g) { view = 'list'; return render(); }
  const hol = g.hely ? (g.kezi ? '📍 ' + t('A kijelölt helyre teszem. Koppints máshova, ha módosítanád.') : '📍 ' + (g.pont ? t('A helyedre teszem (pontosság: kb. {0} m). Ha máshol van, koppints oda a térképen.', g.pont) : t('A helyedre teszem. Ha máshol van, koppints oda a térképen.')))
    : g.keres ? '⏳ ' + t('Helymeghatározás…') : '';
  panel.innerHTML = `<button type="button" class="back" data-act="gyorsMegse">‹ ${t('Mégse')}</button>
  <h2>⚠️ ${t('Mi akadályoz?')}</h2>
  <p class="loc">${hol}</p>${g.hiba ? `<p class="msg">${esc(g.hiba)}</p>` : ''}
  <div class="gyorsracs">${AKADALY_OK.map(([ikon, ok, nap], i) => `<button type="button" data-act="gyorsOk" data-i="${i}" ${g.hely && !g.ment ? '' : 'disabled'}><span aria-hidden="true">${ikon}</span><b>${esc(t(ok.charAt(0).toUpperCase() + ok.slice(1)))}</b><small>${nap === 1 ? t('1 napig látszik') : t('{0} napig látszik', nap)}</small></button>`).join('')}</div>
  <div class="row" style="margin-top:10px"><label class="btn">📷 ${g.prev ? t('Másik fotó') : t('Fotó hozzáadása')}<input type="file" id="gyFoto" accept="image/*" hidden></label>${g.prev ? `<img class="gyprev" src="${g.prev}" alt="${t('Előnézet')}">` : ''}</div>
  <p class="small">${t('Egy koppintás az okra, és már kint is van. A fotó nem kötelező; arcok és rendszámok ne látszódjanak rajta.')} ${t('Ha valaki jelzi, hogy már nincs ott, magától eltűnik.')}</p>
  <p class="msg" id="gyMsg"></p>`;
  $('gyFoto').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    $('gyMsg').innerHTML = `<span class="small">${t('Fotó feldolgozása…')}</span>`;
    try { const k = await kepKicsinyit(f); g.blob = k.blob; g.prev = k.prev; renderGyors(); if (arcUzenet(k.arcok)) $('gyMsg').innerHTML = `<span class="small">${arcUzenet(k.arcok)}</span>`; }
    catch (x) { $('gyMsg').textContent = t('Ezt a képet nem tudom megnyitni. Próbálj JPG-t vagy PNG-t.'); }
  };
  $('hint').textContent = g.hely ? t('Koppints a térképre, ha máshol van az akadály') : t('Koppints az akadály helyére');
  gyorsRajz();
}
map.on('click', e => {
  if (view !== 'gyors' || !gyors) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  if (!magyarE(p)) { $('gyMsg').textContent = t('Csak Magyarországon belül lehet jelölni.'); return; }
  gyors.hely = p; gyors.kezi = true; gyors.hiba = ''; renderGyors();
});
async function gyorsMent(i) {
  const g = gyors; if (!g?.hely || g.ment) return;
  const [, ok, nap, st] = AKADALY_OK[i];
  g.ment = true; renderGyors(); $('gyMsg').innerHTML = `<span class="ok">${t('Mentés…')}</span>`;
  const adat = {tipus: 'akadaly', geom: {type: 'Point', coordinates: [g.hely[1], g.hely[0]]}, allapot: st, nev: null, cimkek: [ok], leiras: null,
    lejar: new Date(Date.now() + nap * 86400e3).toISOString()};
  const d = {t: 'akadaly', pts: [g.hely], blob: g.blob, alap: ok.charAt(0).toUpperCase() + ok.slice(1)};
  const hiba = await jelolesMent(adat, d);
  if (hiba) { if (g === gyors && view === 'gyors') { g.ment = false; renderGyors(); $('gyMsg').textContent = hiba; } return; }
  gyors = null; $('hint').textContent = t('Köszönjük! Az akadály a térképen van.'); $('hint').classList.add('on'); setTimeout(() => { if (view !== 'new' && view !== 'gyors') $('hint').classList.remove('on'); }, 3500);
}
$('gyorsBtn').addEventListener('click', () => { if (nav) return; menuNyit(false); gyorsNyit(); });

/* ---------- „Még mindig ott van?”: ha a közelében jársz egy ideiglenes akadálynak ---------- */
let kerdezett = {};
try { kerdezett = JSON.parse(localStorage.getItem('gordulo-kerdezett')) || {}; } catch (e) {}
let kerdesIt = null;
function akadalyKerdes(p) {
  if (!tag() || kerdesIt) return;
  const most = Date.now();
  for (const k in kerdezett) if (most - kerdezett[k] > 7 * 86400e3) delete kerdezett[k];
  let leg = null, legM = 150;
  for (const it of items.values()) {
    if (it.tipus !== 'akadaly' || it.helyi || lejart(it) || it.rejtett || it.szerzo === user.id) continue;
    if (kerdezett[it.id] && most - kerdezett[it.id] < 12 * 3600e3) continue;
    const m = tavM(p, ll(it.geom.coordinates));
    if (m < legM) { leg = it; legM = m; }
  }
  if (!leg) return;
  kerdesIt = leg;
  const d = $('kerdes');
  d.innerHTML = `<b>⚠️ ${t('Még mindig ott van?')}</b><span>${esc(leg.nev)} · ${tavSzoveg(legM / 1000)}</span>
    <div class="row"><button type="button" class="btn pri" data-k="1">${t('Igen, ott van')}</button><button type="button" class="btn" data-k="0">${t('Már nincs ott')}</button><button type="button" class="btn" data-k="x" aria-label="${t('Bezárás')}">✕</button></div>`;
  d.hidden = false;
}
$('kerdes').addEventListener('click', async e => {
  const b = e.target.closest('[data-k]'); if (!b || !kerdesIt) return;
  const it = kerdesIt, k = b.dataset.k;
  kerdezett[it.id] = Date.now(); try { localStorage.setItem('gordulo-kerdezett', JSON.stringify(kerdezett)); } catch (x) {}
  kerdesIt = null; $('kerdes').hidden = true;
  if (k === 'x') return;
  await szavaz(it, k === '1', false);
  const h = $('hint'); h.textContent = t('Köszönjük, ezzel frissen tartod a térképet!'); h.classList.add('on');
  setTimeout(() => { if (view !== 'new' && view !== 'gyors') h.classList.remove('on'); }, 3000);
});
// megerősítés („Ma is így van” / „Már nem így van”); torles: a saját korábbi szavazat visszavonása
async function szavaz(it, v, torles) {
  const r = !navigator.onLine ? {error: {message: 'Failed to fetch'}} : torles
    ? await sb.from('megerositesek').delete().eq('jeloles', it.id).eq('szerzo', user.id)
    : await sb.from('megerositesek').upsert({jeloles: it.id, szerzo: user.id, igy_van: v});
  if (r.error && halozatHiba(r.error)) { await sorba({tip: 'megerosit', jeloles: it.id, v: torles ? null : v}).catch(() => {}); return true; }
  if (r.error) return false;
  await refreshItem(it.id);
  return true;
}

/* ---------- bemutató az első indításkor (3 kártya) ---------- */
let bemutatoLap = 0;
const BEMUTATO = [
  ['🗺️', 'Merre gördüljünk?', 'A színes vonalak és tűk megmutatják, hol könnyű tolni a babakocsit: <b style="color:var(--g)">zöld</b> = könnyen járható, <b style="color:var(--y)">sárga</b> = nehézkes, <b style="color:var(--r)">piros</b> = nem járható. A tűkben lévő jel a hely fajtája: játszótér, pelenkázó, szoptatóhely, lift, családbarát hely.'],
  ['⚠️', 'Jelölj és jelezz', 'A ☰ menü „Új jelölés” pontjával bejelölhetsz egy utat vagy helyet. Ha útközben akadályba futsz (építkezés, elromlott lift, autó a járdán), a térkép ⚠️ gombjával két koppintással jelezheted. A többiek pedig megerősítik, hogy ott van-e még.'],
  ['🧭', 'Szűrj és indulj', 'A térképen lévő szűrőgombokkal egy koppintással csak azt látod, amit keresel, például csak a pelenkázókat, vagy csak azt, ami most nyitva van. Egy helyen a „Vezess oda” gomb babakocsival járható útvonalat tervez, lépcső nélkül.']
];
function bemutatoNyit() { bemutatoLap = 0; bemutatoRajz(); $('bemutato').hidden = false; setTimeout(() => $('bemutato').querySelector('.pri')?.focus(), 0); }
function bemutatoZar() { $('bemutato').hidden = true; try { localStorage.setItem('gordulo-bemutato', '1'); } catch (e) {} }
function bemutatoRajz() {
  const [ikon, cim, szoveg] = BEMUTATO[bemutatoLap], utolso = bemutatoLap === BEMUTATO.length - 1;
  $('bemutato').innerHTML = `<div class="bmkartya" role="dialog" aria-modal="true" aria-labelledby="bmCim">
    <div class="bmikon" aria-hidden="true">${ikon}</div><h2 id="bmCim">${t(cim)}</h2><p>${t(szoveg)}</p>
    <div class="bmpontok" aria-hidden="true">${BEMUTATO.map((x, i) => `<i${i === bemutatoLap ? ' class="on"' : ''}></i>`).join('')}</div>
    <div class="row"><button type="button" class="btn pri" data-bm="tovabb">${utolso ? t('Kezdjük!') : t('Tovább')}</button>
    ${bemutatoLap ? `<button type="button" class="btn" data-bm="vissza">${t('Vissza')}</button>` : ''}
    ${utolso ? '' : `<button type="button" class="link" data-bm="kihagy">${t('Kihagyom')}</button>`}</div></div>`;
}
$('bemutato').addEventListener('click', e => {
  const b = e.target.closest('[data-bm]');
  if (!b) { if (e.target === $('bemutato')) bemutatoZar(); return; }
  if (b.dataset.bm === 'tovabb') { if (bemutatoLap < BEMUTATO.length - 1) { bemutatoLap++; bemutatoRajz(); $('bemutato').querySelector('.pri').focus(); } else bemutatoZar(); }
  else if (b.dataset.bm === 'vissza') { bemutatoLap--; bemutatoRajz(); }
  else bemutatoZar();
});
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('bemutato').hidden) bemutatoZar(); });

/* ---------- gyorsindítók (manifest shortcuts, Android-ikon hosszú nyomása): ?m=gyors | uj | kozel&t=… ---------- */
function inditoKezel() {
  const p = new URLSearchParams(location.search), m = p.get('m'); if (!m) return false;
  p.delete('m'); const tip = p.get('t'), kid = +p.get('k'), pid = +p.get('p'), kod = (p.get('kod') || '').toUpperCase().slice(0, 6); ['t', 'k', 'p', 'kod'].forEach(x => p.delete(x));
  history.replaceState(null, '', location.pathname + (p.toString() ? '?' + p : '') + location.hash);
  if (m === 'gyors') gyorsNyit();
  else if (m === 'uj') startNew();
  else if (m === 'ajanlo') ajanloNyit();
  else if (m === 'kerdoiv' && kid) kerdoivNyit(kid);
  else if (m === 'programok') programokNyit();
  else if (m === 'program' && pid) progNyit(pid);
  else if (m === 'csalad') csaladNyit(kod);
  else if (m === 'haza') hazaUt();
  else if (m === 'setak') { view = 'setak'; render(); setakBetolt(); }
  else if (m === 'kozel') { view = 'kozel'; kozel.tip = HELYEK[tip] ? tip : ''; kozel.lista = []; render(); kozelKeres(); }
  else return false;
  return true;
}

/* ---------- babakocsi-profil: ehhez igazodik a babakocsis útvonal ---------- */
const KOCSI = {
  sima: ['👶', 'Sima babakocsi', 'Lépcső, meredek és rossz burkolat nélkül.'],
  iker: ['👯', 'Ikres, széles babakocsi', 'A keskeny és az autókkal elállt járdát is kerülöm, ha mások ilyennek jelölték.'],
  terep: ['🚙', 'Terepjáró babakocsi', 'Földút, murva és kisebb emelkedő is mehet; lépcső nem.']
};
let kocsi = 'sima';
try { const k = localStorage.getItem('gordulo-kocsi'); if (KOCSI[k]) kocsi = k; } catch (e) {}
const KESKENY = ['keskeny járda', 'autók a járdán', 'autó a járdán'];
function kocsiValaszto(act = 'kocsi') {
  return `<div class="kocsisel" role="group" aria-label="${t('Babakocsi')}">${Object.entries(KOCSI).map(([k, [ikon, nev]]) => `<button type="button" data-act="${act}" data-v="${k}" aria-pressed="${kocsi === k}"><span aria-hidden="true">${ikon}</span>${t(nev)}</button>`).join('')}</div>`;
}
function kocsiAllit(k) { if (!KOCSI[k]) return; kocsi = k; try { localStorage.setItem('gordulo-kocsi', k); } catch (e) {} }

/* ---------- kedvenc címek (csak ezen az eszközön, a böngészőben) ---------- */
const CIM_FAJTA = [['🏠', 'Otthon'], ['💼', 'Munkahely'], ['🧸', 'Bölcsőde, ovi'], ['👵', 'Nagyszülők'], ['⭐', 'Egyéb']];
let cimek = [];
try { cimek = JSON.parse(localStorage.getItem('gordulo-cimek')) || []; } catch (e) {}
const cimekMent = () => { try { localStorage.setItem('gordulo-cimek', JSON.stringify(cimek)); } catch (e) {} };
const cimIkon = c => (CIM_FAJTA.find(f => f[1] === c.fajta) || CIM_FAJTA[4])[0];
const cimNev = c => c.nev || t(c.fajta);
let cimUj = null;      // {fajta, nev, p, cim, talalat: [], kereses, hiba, terkep}
// egy cím mint úti cél (az odavezetéshez)
const cimElem = (c, i) => ({id: 'cim:' + i, nev: cimNev(c), tipus: 'pont', geom: {type: 'Point', coordinates: [c.p[1], c.p[0]]}});
function renderCimek(uzenet = '') {
  const u = cimUj;
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>🏠 ${t('Kedvenc címeim')}</h2>
  ${uzenet ? `<p class="box">${esc(uzenet)}</p>` : ''}
  <p class="small">${t('Az útvonaltervezésnél egy koppintással választhatod őket. Csak ezen az eszközön tároljuk, nem kerülnek fel a szerverre.')}</p>
  ${cimek.length ? `<ul class="list cimlista">${cimek.map((c, i) => `<li><div class="cimsor"><span class="cimikon" aria-hidden="true">${cimIkon(c)}</span><span><b>${esc(cimNev(c))}</b><small>${esc(c.cim || '')}</small></span>
    <button type="button" class="btn" data-act="cimUt" data-i="${i}">🧭 ${t('Vezess ide')}</button>${csalad ? `<button type="button" class="btn" data-act="cimCsaladba" data-i="${i}" title="${t('Megosztom a családdal')}">👪</button>` : ''}<button type="button" class="link" data-act="cimTorol" data-i="${i}">${t('Törlés')}</button></div></li>`).join('')}</ul>` : ''}
  ${csaladCimek.length ? `<h3>👪 ${t('Közös címek')}</h3><ul class="list cimlista">${csaladCimek.map((c, j) => `<li><div class="cimsor"><span class="cimikon" aria-hidden="true">${cimIkon(c)}</span><span><b>${esc(cimNev(c))}</b><small>${esc(c.cim || '')}</small></span>
    <button type="button" class="btn" data-act="cimUt" data-i="${cimek.length + j}">🧭 ${t('Vezess ide')}</button><button type="button" class="link" data-act="cimCsTorol" data-id="${c.csalad}">${t('Törlés')}</button></div></li>`).join('')}</ul>` : ''}
  ${u ? `<div class="box"><b>${t('Új cím')}</b>
    <div class="chips" style="margin-top:8px">${CIM_FAJTA.map(([ikon, f]) => `<button type="button" class="chip" data-act="cimFajta" data-v="${esc(f)}" aria-pressed="${u.fajta === f}">${ikon} ${t(f)}</button>`).join('')}</div>
    <label class="f" for="cimNevI">${t('Megnevezés')} <span class="small">(${t('nem kötelező')})</span></label><input type="text" id="cimNevI" maxlength="40" value="${esc(u.nev)}" placeholder="${esc(t(u.fajta))}">
    <label class="f" for="cimKer">${t('Cím')}</label>
    <form class="utcim" id="cimForm" role="search"><input type="search" id="cimKer" placeholder="${t('Írd be a címet, pl. Váci utca 10, Budapest')}" value="${esc(u.cim || '')}" autocomplete="off" enterkeyhint="search"></form>
    ${u.talalat.length ? `<ul class="list" style="margin-top:6px">${u.talalat.map((f, i) => { const c = talCim(f.properties); return `<li><button type="button" data-act="cimTal" data-i="${i}"><i></i><b>${esc(c.fo)}</b><span></span><small>${esc(c.hol)}</small></button></li>`; }).join('')}</ul>` : ''}
    <div class="row"><button type="button" class="btn" data-act="cimHol">📍 ${t('Ahol most vagyok')}</button><button type="button" class="btn" data-act="cimTerkep" aria-pressed="${!!u.terkep}">🗺️ ${t('Koppintok a térképen')}</button></div>
    ${u.p ? `<p class="small">✓ ${esc(u.cim || t('Kijelölt hely'))}</p>` : ''}${u.hiba ? `<p class="msg">${esc(u.hiba)}</p>` : ''}
    <div class="row"><button type="button" class="btn pri" data-act="cimMent" ${u.p ? '' : 'disabled'}>${t('Mentés')}</button><button type="button" class="btn" data-act="cimMegse">${t('Mégse')}</button></div></div>`
    : `<div class="row"><button type="button" class="btn pri" data-act="cimUjNyit">＋ ${t('Új cím')}</button></div>`}`;
  const f = $('cimForm');
  if (f) {
    $('cimNevI').addEventListener('input', e => { u.nev = e.target.value; });
    f.addEventListener('submit', async e => {
      e.preventDefault(); const q = $('cimKer').value.trim(); if (!q) return;
      u.cim = q; u.hiba = '';
      try {
        const c = map.getCenter();
        const j = await (await fetch('https://photon.komoot.io/api/?limit=5&lang=default&bbox=16.1,45.7,22.95,48.6&lat=' + c.lat.toFixed(3) + '&lon=' + c.lng.toFixed(3) + '&q=' + encodeURIComponent(q))).json();
        u.talalat = (j.features || []).filter(f => !f.properties.countrycode || f.properties.countrycode === 'HU');
        if (!u.talalat.length) u.hiba = t('Nem találtam ezt a címet: ') + q;
      } catch (x) { u.hiba = t('A keresés most nem elérhető'); }
      if (view === 'cimek') renderCimek();
    });
  }
  $('hint').textContent = t('Koppints a térképen a címre'); $('hint').classList.toggle('on', !!u?.terkep);
}
map.on('click', e => {
  if (view !== 'cimek' || !cimUj?.terkep) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  if (!magyarE(p)) return;
  cimUj.p = p; cimUj.terkep = false; cimUj.cim = '';
  autoNev({t: 'pont', pts: [p], alap: ''}).then(n => { if (cimUj && cimUj.p === p) { cimUj.cim = n; if (view === 'cimek') renderCimek(); } });
  renderCimek();
});
// útvonal haza: a helyedről az „Otthon” címre
function hazaUt() {
  const i = osszCim().findIndex(c => c.fajta === 'Otthon');
  if (i < 0) { cimUj = {fajta: 'Otthon', nev: '', p: null, cim: '', talalat: [], hiba: ''}; view = 'cimek'; render(); renderCimek(t('Előbb add meg az otthonod címét, utána egy koppintással hazavezetlek.')); return; }
  startUt(cimElem(osszCim()[i], i)); utSajatHely();
}

/* ---------- Hova menjünk ma? – 3 ötlet a közelben: idő, nyitvatartás, távolság, értékelés ---------- */
let ajanlo = {hely: null, keres: false, hiba: '', lista: [], kezd: 0};
function ajanloNyit() {
  ajanlo = {hely: null, keres: true, hiba: '', lista: [], kezd: 0};
  view = 'ajanlo'; render(); panel.scrollTop = 0;
  idoBetolt();
  helyKer(p => { ajanlo.hely = [p.coords.latitude, p.coords.longitude]; ajanloBetolt(); },
    () => { const c = map.getCenter(); ajanlo.hely = [c.lat, c.lng]; ajanlo.terkeprol = true; ajanloBetolt(); });
}
function ajanloPont(it, m) {
  const w = idoTipus(idojaras), ok = [], cim = it.cimkek || [];
  const arnyek = cim.includes('árnyékos'), fedett = cim.includes('fedett') || it.tipus === 'csaladbarat';
  let p = it.ertekeles_db ? Number(it.atlag) : it.osm ? 3 : 3.4;
  if (it.ertekeles_db) ok.push('⭐ ' + tizedes(String(it.atlag)));
  p -= m / 1000 * 0.7;
  ok.push('📍 ' + tavSzoveg(m / 1000));
  const ny = nyitvaAllapot(it);
  if (ny?.most === false) return null;                     // most zárva: kimarad
  if (ny?.most) { p += 0.3; ok.push('🟢 ' + (ny.zar ? t('nyitva {0}-ig', ny.zar) : t('Most nyitva'))); }
  if (!it.osm) { p += {g: 0.5, y: 0, r: -2}[it.allapot] || 0; if (elavult(it)) p -= 0.3; }
  if (it.partner) { p += 0.4; ok.push('⭐ ' + t('Bababarát partner')); }
  if (w === 'eso' || w === 'ho') { if (fedett) { p += 1.5; ok.push('☔ ' + t('fedett')); } else p -= 1.5; }
  else if (w === 'hoseg') { if (arnyek || fedett) { p += 1; ok.push(arnyek ? '🌳 ' + t('árnyékos') : '❄️ ' + t('hűvös hely')); } else p -= 0.6; }
  else if (w === 'fagy') { if (it.tipus === 'csaladbarat') { p += 0.8; ok.push('☕ ' + t('meleg helyen')); } }
  for (const c of ['babahinta', 'homokozó', 'játszósarok', 'etetőszék', 'pelenkázó']) if (cim.includes(c) && ok.length < 6) { p += 0.1; ok.push(t(c)); }
  return {it, m, p, ok};
}
async function ajanloBetolt() {
  const [la, ln] = ajanlo.hely, dl = 0.03, dn = 0.045, tip = ['jatszoter', 'csaladbarat'];
  const {data, error} = await sb.from('jelolesek_osszes').select('*').in('tipus', tip).eq('rejtett', false)
    .gte('min_lat', la - dl).lte('max_lat', la + dl).gte('min_lng', ln - dn).lte('max_lng', ln + dn).limit(300);
  let l = error ? [] : data.filter(d => !lejart(d));
  l.forEach(d => { if (!items.has(d.id)) items.set(d.id, d); });
  const osm = (osmAdat || []).filter(o => tip.includes(o.tipus) && Math.abs(o.min_lat - la) < dl && Math.abs(o.min_lng - ln) < dn
    && !l.some(it => it.tipus === o.tipus && tavM(ll(it.geom.coordinates), [o.min_lat, o.min_lng]) < 30));
  ajanlo.lista = l.concat(osm).map(it => ajanloPont(it, tavM([la, ln], ll(it.geom.coordinates)))).filter(Boolean).sort((a, b) => b.p - a.p).slice(0, 12);
  ajanlo.keres = false; ajanlo.hiba = error && !ajanlo.lista.length ? hibaSzoveg(error) : '';
  if (view === 'ajanlo') renderAjanlo();
}
function renderAjanlo() {
  const a = ajanlo, w = idojaras, l = a.lista.slice(a.kezd, a.kezd + 3);
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>✨ ${t('Hova menjünk ma?')}</h2>
  ${w ? `<div id="idoHely">${idoHtml()}</div>` : ''}
  ${a.keres ? `<p class="box">${t('Keresem a legjobb helyeket a közelben…')}</p>` : ''}${a.hiba ? `<p class="msg">${esc(a.hiba)}</p>` : ''}
  ${a.terkeprol ? `<p class="small">${t('A helyedet nem kaptam meg, ezért a térkép közepe körül kerestem.')}</p>` : ''}
  ${!a.keres && a.hely ? (l.length ? l.map(({it, ok}, i) => `<div class="ajkartya"><div class="ajfej"><span class="ajszam">${a.kezd + i + 1}</span><div><b>${esc(it.osm ? osmNev(it) : it.nev)}</b><small>${t(TIPUS[it.tipus])}</small></div></div>
      <div class="chips">${ok.map(o => `<span class="chip">${esc(o)}</span>`).join('')}</div>
      <div class="row"><button type="button" class="btn pri" data-act="ajVezet" data-id="${esc(it.id)}">🧭 ${t('Vezess oda')}</button><button type="button" class="btn" data-act="kozelNyit2" data-id="${esc(it.id)}">${t('Megnézem')}</button></div></div>`).join('')
      + (a.lista.length > a.kezd + 3 ? `<div class="row"><button type="button" class="btn" data-act="ajTovabb">🔄 ${t('Más ötletek')}</button></div>` : a.kezd ? `<div class="row"><button type="button" class="btn" data-act="ajElolrol">🔄 ${t('Előröl')}</button></div>` : '')
    : `<p class="box">${t('3 km-en belül most nem találtam nyitva lévő játszóteret vagy családbarát helyet. Ha tudsz egyet, jelöld be!')}</p>`) : ''}
  <p class="small">${t('Az ötleteket az időjárás, a nyitvatartás, a távolság és a többi szülő értékelése alapján válogatom.')}</p>`;
}

/* ---------- mentett séták (public.setak) ---------- */
const setaLayer = L.layerGroup().addTo(map);
const SETA_SZIN = '#7b3fe4';
let setak = new Map(), setaSel = null, setaUj = null, setaLista = {mod: 'kozel', l: [], keres: false, hiba: ''};
const setaPts = s => s.geom.coordinates.map(ll);
const hosszM = pts => pts.reduce((o, p, i) => i ? o + tavM(pts[i - 1], p) : 0, 0);
const setaPerc = m => Math.max(1, Math.round(m / 1000 / 3.5 * 60));      // babakocsival kb. 3,5 km/h
function setaRajz(pts, kor, kiemel = true) {
  setaLayer.clearLayers();
  if (pts.length < 2) { pts.forEach(p => L.circleMarker(p, {radius: 7, color: SETA_SZIN, weight: 4, fillColor: '#fff', fillOpacity: 1, interactive: false}).addTo(setaLayer)); return; }
  L.polyline(pts, {color: '#fff', weight: 11, opacity: .9, interactive: false}).addTo(setaLayer);
  L.polyline(pts, {color: SETA_SZIN, weight: 6, opacity: kiemel ? .95 : .6, lineCap: 'round', lineJoin: 'round', interactive: false}).addTo(setaLayer);
  L.marker(pts[0], {icon: L.divIcon({className: 'setajel', html: '<span>▶</span>', iconSize: [26, 26], iconAnchor: [13, 13]}), interactive: false}).addTo(setaLayer);
  if (!kor) L.marker(pts[pts.length - 1], {icon: L.divIcon({className: 'setajel vege', html: '<span>🏁</span>', iconSize: [26, 26], iconAnchor: [13, 13]}), interactive: false}).addTo(setaLayer);
}
const setaKeret = pts => { const telo = matchMedia('(max-width:760px)').matches; map.fitBounds(L.latLngBounds(pts), {paddingTopLeft: [30, 30], paddingBottomRight: [30, telo ? Math.round(innerHeight * 0.45) : 30], maxZoom: 17}); };
async function setakBetolt() {
  const l = setaLista; l.keres = true; l.hiba = ''; if (view === 'setak') renderSetak();
  let q = sb.from('setak_osszes').select('*').order('letrehozva', {ascending: false}).limit(60);
  if (l.mod === 'sajat') q = q.eq('szerzo', user?.id);
  else if (l.mod === 'csalad') q = q.eq('csaladnak', true).in('szerzo', csaladTagok.map(x => x.user_id).filter(x => x !== user?.id).concat(['00000000-0000-0000-0000-000000000000']));
  else { const b = map.getBounds().pad(0.5); q = q.eq('nyilvanos', true).lte('min_lat', b.getNorth()).gte('max_lat', b.getSouth()).lte('min_lng', b.getEast()).gte('max_lng', b.getWest()); }
  const {data, error} = await q;
  l.keres = false; l.hiba = error ? hibaSzoveg(error) : ''; l.l = data || [];
  l.l.forEach(s => setak.set(s.id, s));
  if (view === 'setak') renderSetak();
}
function renderSetak() {
  const l = setaLista;
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>🚶 ${t('Séták')}</h2>
  <p class="small">${t('Babakocsival bejárt kedvenc séták. Ments el egyet, oszd meg, vagy járd végig, amit más ajánl.')}</p>
  <div class="seg${csalad ? ' segt' : ''}" role="group"><button type="button" data-act="setaMod" data-v="kozel" aria-pressed="${l.mod === 'kozel'}">${t('Ezen a környéken')}</button><button type="button" data-act="setaMod" data-v="sajat" aria-pressed="${l.mod === 'sajat'}">${t('Sajátjaim')}</button>${csalad ? `<button type="button" data-act="setaMod" data-v="csalad" aria-pressed="${l.mod === 'csalad'}">👪 ${t('Családé')}</button>` : ''}</div>
  <div class="row"><button type="button" class="btn pri" data-act="setaUjNyit">＋ ${t('Új séta rajzolása')}</button></div>
  ${l.keres ? `<p class="small">${t('Betöltés…')}</p>` : l.hiba ? `<p class="msg">${esc(l.hiba)}</p>`
    : l.mod === 'sajat' && !user ? `<p class="box">${t('A saját sétáidat belépés után látod.')}</p>`
    : l.l.length ? `<ul class="list">${l.l.map(s => `<li><button type="button" data-act="setaNyit" data-id="${esc(s.id)}"><i class="dot" style="background:${SETA_SZIN}"></i><b>${esc(s.nev)}</b><span class="tav">${tavSzoveg(s.hossz_m / 1000)}</span><small>${s.kor ? '🔁 ' + t('körséta') + ' · ' : ''}${t('kb. {0}', idoSzoveg(setaPerc(s.hossz_m)))} · ${esc(s.szerzo_nev)}${s.nyilvanos ? '' : ' · 🔒 ' + t('csak te látod')}</small></button></li>`).join('')}</ul>`
    : `<p class="box">${l.mod === 'sajat' ? t('Még nincs mentett sétád.') : l.mod === 'csalad' ? t('A családtagok még nem osztottak meg sétát.') : t('Ezen a környéken még senki nem osztott meg sétát. Légy te az első!')}</p>`}`;
}
async function setaNyit(id) {
  let s = setak.get(id);
  if (!s) { const {data} = await sb.from('setak_osszes').select('*').eq('id', id).maybeSingle(); if (!data) return false; s = data; setak.set(id, s); }
  setaSel = id; view = 'seta'; render(); panel.scrollTop = 0;
  setaKeret(setaPts(s));
  return true;
}
// a séta mentén lévő fontos jelölések (akadály, nem járható, nehézkes, lift)
async function setaMenten(s) {
  const pts = setaPts(s);
  const {data} = await sb.from('jelolesek_osszes').select('*').eq('rejtett', false)
    .lte('min_lat', s.max_lat + 0.0005).gte('max_lat', s.min_lat - 0.0005).lte('min_lng', s.max_lng + 0.0007).gte('max_lng', s.min_lng - 0.0007).limit(400);
  (data || []).forEach(d => { if (!items.has(d.id)) { items.set(d.id, d); drawItem(d); } });
  const minta = pts.length > 300 ? pts.filter((p, i) => i % 2 === 0) : pts;
  return (data || []).filter(it => !lejart(it) && (it.tipus === 'akadaly' || it.tipus === 'lift' || (!HELYEK[it.tipus] && it.allapot !== 'g'))
    && (it.tipus === 'szakasz' ? it.geom.coordinates.map(ll) : [ll(it.geom.coordinates)]).some(p => minta.some(q => tavM(p, q) < 40)));
}
async function renderSeta() {
  const s = setak.get(setaSel); if (!s) { view = 'setak'; return render(); }
  const sajat = user && s.szerzo === user.id, mod = profil?.moderator, m = s.hossz_m;
  setaRajz(setaPts(s), s.kor);
  panel.innerHTML = `<button type="button" class="back" data-act="setakVissza">‹ ${t('Séták')}</button>
  <div><span class="pill" style="background:${SETA_SZIN};color:#fff">🚶 ${s.kor ? t('Körséta') : t('Séta')}</span>${s.nyilvanos ? '' : `<span class="kind">🔒 ${t('csak te látod')}</span>`}${s.rejtett ? `<span class="kind">· ${t('elrejtve')}</span>` : ''}</div>
  <h2>${esc(s.nev)}</h2>
  <div class="utossz"><div><big>${tavSzoveg(m / 1000)}</big><span>${t('kb. {0} babakocsival', idoSzoveg(setaPerc(m)))}</span></div></div>
  <div class="row" style="margin:4px 0 10px"><button type="button" class="btn pri" data-act="setaIndul">🧭 ${t('Vezess a kezdőpontjához')}</button><button type="button" class="btn" data-act="setaMegoszt">🔗 ${t('Megosztás')}</button></div>
  <p class="small jelolte">${t('Mentette:')} ${esc(s.szerzo_nev)}, ${mikor(s.letrehozva)}</p>
  ${s.leiras ? `<p class="desc">${esc(s.leiras)}</p>` : ''}
  <h3>${t('Útközben figyelj')}</h3><div id="setaMenten"><p class="small">${t('Betöltés…')}</p></div>
  ${sajat ? `<h3>${t('Beállítások')}</h3>
    <label class="kapcs"><input type="checkbox" data-n="setaRiaszt"${s.riaszt ? ' checked' : ''}> 🔔 ${t('Szólj, ha új akadály kerül a séta mellé')}</label>
    ${s.riaszt && !pushBe() ? `<p class="small">${t('Ehhez kapcsold be az értesítéseket a Beállításokban.')}</p>` : ''}
    <label class="kapcs"><input type="checkbox" data-n="setaNyilv"${s.nyilvanos ? ' checked' : ''}> ${t('Mások is láthatják')}</label>
    ${csalad ? `<label class="kapcs"><input type="checkbox" data-n="setaCsalad"${s.csaladnak ? ' checked' : ''}> 👪 ${t('A családom is lássa')}</label>` : ''}` : ''}
  <p class="msg" id="setaMsg"></p>
  <div class="row" style="margin-top:16px">${sajat || mod ? `<button type="button" class="btn danger" data-act="setaTorol">${t('Séta törlése')}</button>` : ''}
  ${mod && !sajat ? `<button type="button" class="btn" data-act="setaRejt">${s.rejtett ? t('Megjelenítés') : t('Elrejtés')}</button>` : ''}</div>`;
  const l = await setaMenten(s);
  const d = $('setaMenten'); if (!d || setaSel !== s.id || view !== 'seta') return;
  d.innerHTML = l.length ? `<ul class="list">${l.map(it => `<li><button type="button" class="st-${it.allapot}" data-act="open" data-id="${esc(it.id)}"><i class="dot${HELYEK[it.tipus] ? ' jt' : ''}"></i><b>${esc(it.nev)}</b><span></span><small>${t(TIPUS[it.tipus])} · ${stNev(it.tipus, it.allapot)}</small></button></li>`).join('')}</ul>`
    : `<p class="small">✓ ${t('Nincs ismert akadály a séta mentén.')}</p>`;
}
// új séta: koppintásokkal (a vonal követi az utat), vagy egy megtervezett útvonalból
function setaUjNyit(pts) {
  if (!user) { view = 'auth'; render(); renderAuth('be', t('Sétát belépés után menthetsz. Ha még nincs fiókod, regisztrálj, csak egy perc.')); return; }
  setaUj = {wps: [], pts: pts || [], fix: !!pts, kor: false, nev: '', leiras: '', nyilvanos: true, riaszt: false, keres: false, hiba: ''};
  view = 'setaUj'; render(); panel.scrollTop = 0;
  if (pts) setaKeret(pts);
}
let setaSeq = 0;
async function setaUtFrissit() {
  const d = setaUj; if (!d || d.fix) return;
  const seq = ++setaSeq, wps = d.kor && d.wps.length > 1 ? d.wps.concat([d.wps[0]]) : d.wps;
  if (wps.length < 2) { d.pts = wps.slice(); renderSetaUj(); return; }
  d.keres = true; renderSetaUj();
  try { const p = await utvonal(wps); if (seq !== setaSeq || d !== setaUj) return; d.pts = p; d.hiba = ''; }
  catch (e) { if (seq !== setaSeq || d !== setaUj) return; d.pts = wps.slice(); d.hiba = t('Az útvonaltervező most nem érhető el, ezért egyenessel kötöttem össze a pontokat.'); }
  d.keres = false; renderSetaUj();
}
function renderSetaUj() {
  const d = setaUj; if (!d) { view = 'setak'; return render(); }
  const m = hosszM(d.pts);
  setaRajz(d.pts.length ? d.pts : d.wps, d.kor);
  if (!d.fix) d.wps.forEach(p => L.circleMarker(p, {radius: 6, color: SETA_SZIN, weight: 3, fillColor: '#fff', fillOpacity: 1, interactive: false}).addTo(setaLayer));
  panel.innerHTML = `<button type="button" class="back" data-act="setaUjMegse">‹ ${t('Mégse')}</button><h2>🚶 ${t('Új séta')}</h2>
  ${d.fix ? `<p class="loc">${t('A megtervezett útvonalat mentem el sétaként.')}</p>`
    : `<p class="loc">${t('Koppints a séta elejére, aztán sorban a fontosabb pontjaira. A vonal követi az utat.')} ${t('Pontok:')} ${d.wps.length}${d.wps.length ? ` · <button type="button" class="link" data-act="setaVissza1" style="padding:0;min-height:0">${t('utolsó törlése')}</button>` : ''}</p>
    <label class="kapcs"><input type="checkbox" data-n="setaKor"${d.kor ? ' checked' : ''}> 🔁 ${t('Körséta (visszaér a kezdőponthoz)')}</label>`}
  ${d.keres ? `<p class="small">${t('Útvonal keresése…')}</p>` : ''}${d.hiba ? `<p class="msg">${esc(d.hiba)}</p>` : ''}
  ${m ? `<p class="small"><b>${tavSzoveg(m / 1000)}</b> · ${t('kb. {0} babakocsival', idoSzoveg(setaPerc(m)))}</p>` : ''}
  <label class="f" for="setaNev">${t('Név')}</label><input type="text" id="setaNev" maxlength="80" value="${esc(d.nev)}" placeholder="${t('pl. Margitszigeti kör a játszótérig')}">
  <label class="f" for="setaLeir">${t('Leírás')} <span class="small">(${t('nem kötelező')})</span></label><textarea id="setaLeir" maxlength="1000" placeholder="${t('Mire figyeljenek a többiek? Hol lehet megpihenni, pelenkázni?')}">${esc(d.leiras)}</textarea>
  <label class="kapcs"><input type="checkbox" data-n="setaUjNyilv"${d.nyilvanos ? ' checked' : ''}> ${t('Mások is láthatják')}</label>
  <label class="kapcs"><input type="checkbox" data-n="setaUjRiaszt"${d.riaszt ? ' checked' : ''}> 🔔 ${t('Szólj, ha új akadály kerül a séta mellé')}</label>
  ${csalad ? `<label class="kapcs"><input type="checkbox" data-n="setaUjCsalad"${d.csaladnak ? ' checked' : ''}> 👪 ${t('A családom is lássa')}</label>` : ''}
  <p class="msg" id="setaUjMsg"></p>
  <div class="row"><button type="button" class="btn pri" data-act="setaMent" ${d.pts.length < 2 || d.keres ? 'disabled' : ''}>${t('Mentés')}</button><button type="button" class="btn" data-act="setaUjMegse">${t('Mégse')}</button></div>`;
  $('setaNev').addEventListener('input', e => { d.nev = e.target.value; });
  $('setaLeir').addEventListener('input', e => { d.leiras = e.target.value; });
  $('hint').textContent = d.fix ? '' : d.wps.length ? t('Koppints a következő pontra') : t('Koppints a séta elejére');
  $('hint').classList.toggle('on', !d.fix);
}
map.on('click', e => {
  if (view !== 'setaUj' || !setaUj || setaUj.fix) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)];
  if (!magyarE(p)) return;
  if (setaUj.wps.length >= 40) { $('setaUjMsg').textContent = t('Egy séta legfeljebb 40 pontból állhat.'); return; }
  setaUj.wps.push(p); setaUtFrissit();
});
async function setaMent(b) {
  const d = setaUj; if (!d || d.pts.length < 2) return;
  const nev = d.nev.trim();
  if (nev.length < 2) { $('setaUjMsg').textContent = t('Adj nevet a sétának (legalább 2 betű).'); $('setaNev').focus(); return; }
  b.disabled = true; $('setaUjMsg').innerHTML = `<span class="ok">${t('Mentés…')}</span>`;
  const pts = egyszerusit(d.pts, 450);
  const {data, error} = await sb.from('setak').insert({nev, leiras: d.leiras.trim() || null, kor: d.kor, nyilvanos: d.nyilvanos, riaszt: d.riaszt, ...(d.csaladnak ? {csaladnak: true} : {}),
    hossz_m: Math.round(hosszM(d.pts)), geom: {type: 'LineString', coordinates: pts.map(p => [+p[1].toFixed(6), +p[0].toFixed(6)])}}).select('id').single();
  if (error) { b.disabled = false; $('setaUjMsg').textContent = hibaSzoveg(error); return; }
  setaUj = null; setak.delete(data.id);
  await setaNyit(data.id);
}

/* ---------- riasztás a környékről (public.figyelt_kornyekek; push: supabase/functions/ertesit) ---------- */
const riasztLayer = L.layerGroup().addTo(map);
let riaszt = {l: null, hiba: '', sugar: 1000, nev: ''};
async function riasztBetolt() {
  const {data, error} = await sb.from('figyelt_kornyekek').select('*').order('letrehozva');
  riaszt.l = data || []; riaszt.hiba = error ? hibaSzoveg(error) : '';
  if (view === 'riaszt') renderRiaszt();
}
function riasztKor() {
  riasztLayer.clearLayers();
  if (view !== 'riaszt') return;
  for (const k of riaszt.l || []) L.circle([k.lat, k.lng], {radius: k.sugar_m, color: '#e39b0f', weight: 2, fillOpacity: .06, interactive: false}).addTo(riasztLayer);
  L.circle(map.getCenter(), {radius: riaszt.sugar, color: '#1d2bd8', weight: 2, dashArray: '6 6', fillOpacity: .08, interactive: false}).addTo(riasztLayer);
}
map.on('move', () => { if (view === 'riaszt') riasztKor(); });
function renderRiaszt() {
  const r = riaszt;
  riasztKor();
  if (!user) { panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>🔔 ${t('Riasztás a környékről')}</h2><p class="box">${t('Belépés után kérhetsz riasztást.')} <button type="button" class="link" data-act="auth" style="padding:0;min-height:0">${t('Belépés')}</button></p>`; return; }
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>🔔 ${t('Riasztás a környékről')}</h2>
  <p class="small">${t('Értesítést küldök, ha valaki új akadályt (építkezés, elromlott lift, lezárt út…) jelez a figyelt környékeden vagy a riasztós sétáid mentén.')}</p>
  ${pushBe() ? '' : `<div class="box">${t('Ehhez be kell kapcsolni az értesítéseket ezen az eszközön.')}${pushTud() && !ANDROID_APP ? `<div class="row"><button type="button" class="btn pri" data-act="pushIgen">🔔 ${t('Értesítések bekapcsolása')}</button></div>` : `<p class="small">${pushBeallitas()}</p>`}</div>`}
  <h3>${t('Figyelt környékek')}</h3>
  ${r.l === null ? `<p class="small">${t('Betöltés…')}</p>` : r.l.length ? `<ul class="list cimlista">${r.l.map(k => `<li><div class="cimsor"><span class="cimikon" aria-hidden="true">📍</span><span><b>${esc(k.nev)}</b><small>${t('{0} sugarú kör', tavSzoveg(k.sugar_m / 1000))}</small></span>
      <button type="button" class="btn" data-act="riasztMutat" data-id="${k.id}">${t('Mutasd')}</button><button type="button" class="link" data-act="riasztTorol" data-id="${k.id}">${t('Törlés')}</button></div></li>`).join('')}</ul>`
    : `<p class="small">${t('Még nem figyelsz egy környéket sem.')}</p>`}
  ${r.hiba ? `<p class="msg">${esc(r.hiba)}</p>` : ''}
  <div class="box"><b>${t('Új környék')}</b>
    <p class="small" style="margin:4px 0 8px">${t('Told a térképet úgy, hogy a kék kör a figyelni kívánt környék legyen (pl. az otthonod, a bölcsőde útja).')}</p>
    <div class="seg lejarsel" role="group">${[500, 1000, 2000, 5000].map(s => `<button type="button" data-act="riasztSugar" data-v="${s}" aria-pressed="${r.sugar === s}">${tavSzoveg(s / 1000)}</button>`).join('')}</div>
    <label class="f" for="riasztNev">${t('Megnevezés')}</label><input type="text" id="riasztNev" maxlength="80" value="${esc(r.nev)}" placeholder="${t('pl. Otthon környéke')}">
    <div class="row"><button type="button" class="btn pri" data-act="riasztMent">${t('Ezt a környéket figyelem')}</button></div></div>
  <p class="small">${t('A sétáidnál a séta adatlapján kapcsolhatod be a riasztást.')}</p>`;
  $('riasztNev').addEventListener('input', e => { r.nev = e.target.value; });
}
function riasztNyit() { riaszt.l = null; view = 'riaszt'; render(); panel.scrollTop = 0; if (user) riasztBetolt(); }

/* ---------- arcok automatikus elmosása a feltöltött fotókon (face-api, csak a telefonon fut) ---------- */
const arcBe = () => { try { return localStorage.getItem('gordulo-arc') !== '0'; } catch (e) { return true; } };
let arcKesz = null;
function arcBetolt() {
  return arcKesz || (arcKesz = new Promise((ok, no) => {
    if (window.faceapi) return ok();
    const s = document.createElement('script'); s.src = 'lib/arc/face-api.js'; s.onload = ok; s.onerror = () => no(new Error('arc'));
    document.head.appendChild(s);
  }).then(() => faceapi.nets.tinyFaceDetector.loadFromUri('lib/arc')).catch(e => { arcKesz = null; throw e; }));
}
// a megtalált arcok helyén kockásítás; vissza: hány arcot talált (-1 = nem sikerült ellenőrizni)
async function arcElmos(cv) {
  if (!arcBe()) return 0;
  try {
    const dets = await Promise.race([
      arcBetolt().then(() => faceapi.detectAllFaces(cv, new faceapi.TinyFaceDetectorOptions({inputSize: 512, scoreThreshold: 0.35}))),
      new Promise((ok, no) => setTimeout(() => no(new Error('idő')), 20000))]);
    const ctx = cv.getContext('2d'), kis = document.createElement('canvas'), kc = kis.getContext('2d');
    for (const d of dets) {
      const b = d.box, x = Math.max(0, Math.round(b.x - b.width * .2)), y = Math.max(0, Math.round(b.y - b.height * .3));
      const w = Math.min(cv.width - x, Math.round(b.width * 1.4)), h = Math.min(cv.height - y, Math.round(b.height * 1.55));
      if (w < 2 || h < 2) continue;
      kis.width = 7; kis.height = Math.max(2, Math.round(7 * h / w));
      kc.imageSmoothingEnabled = true; kc.drawImage(cv, x, y, w, h, 0, 0, kis.width, kis.height);
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(kis, 0, 0, kis.width, kis.height, x, y, w, h); ctx.restore();
    }
    return dets.length;
  } catch (e) { return -1; }
}
const arcUzenet = n => n > 0 ? '🙂 ' + (n === 1 ? t('1 arcot elmostam a fotón.') : t('{0} arcot elmostam a fotón.', n))
  : n < 0 ? '⚠️ ' + t('Az arcokat most nem tudtam ellenőrizni: nézd meg, nem látszik-e rajta valaki.') : '';


/* ---------- kérdőívek (az admin rakja össze: admin-kerdoiv.js; táblák: kerdoivek, kerdoiv_valaszok) ---------- */
let kerdoivek = null, kerdoivIdo = 0, kv = null;    // kv: a kitöltés alatt álló {k, v: {}, hiba, kuld, kesz}
const kvKesz = () => { try { return JSON.parse(localStorage.getItem('gordulo-kerdoiv') || '{}'); } catch (e) { return {}; } };
const kvJelol = (id, mit) => { try { const o = kvKesz(); o[id] = mit; localStorage.setItem('gordulo-kerdoiv', JSON.stringify(o)); } catch (e) {} };
function kvEszkoz() {
  try { let e = localStorage.getItem('gordulo-eszkoz'); if (!e) { e = (crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 36); localStorage.setItem('gordulo-eszkoz', e); } return e; }
  catch (x) { return null; }
}
const kvNyitott = k => k.allapot === 'aktiv' && (!k.vege || new Date(k.vege + 'T23:59:59') >= new Date());
async function kerdoivBetolt() {
  if (kerdoivek !== null && Date.now() - kerdoivIdo < 600e3) return kerdoivek;
  kerdoivIdo = Date.now();
  const {data} = await sb.from('kerdoivek').select('id, cim, leiras, allapot, vege, csak_belepett').eq('allapot', 'aktiv').order('letrehozva', {ascending: false}).limit(5);
  kerdoivek = (data || []).filter(kvNyitott);
  // belépve a szerveren is megnézzük, mit töltöttél már ki (másik eszközön is)
  if (user && kerdoivek.length) {
    const {data: v} = await sb.from('kerdoiv_valaszok').select('kerdoiv').in('kerdoiv', kerdoivek.map(k => k.id));
    for (const x of v || []) if (kvKesz()[x.kerdoiv] !== 'kesz') kvJelol(x.kerdoiv, 'kesz');
  }
  return kerdoivek;
}
function kerdoivKartya() {
  const o = kvKesz(), k = (kerdoivek || []).find(k => !o[k.id] || (typeof o[k.id] === 'number' && Date.now() - o[k.id] > 3 * 86400e3));
  if (!k) return '';
  return `<div class="kvkartya"><b>📋 ${esc(k.cim)}</b>${k.leiras ? `<p>${esc(k.leiras.length > 140 ? k.leiras.slice(0, 137) + '…' : k.leiras)}</p>` : ''}
    <div class="row"><button type="button" class="btn pri" data-act="kvNyit" data-id="${k.id}">${t('Kitöltöm')}</button><button type="button" class="btn" data-act="kvKesobb" data-id="${k.id}">${t('Most nem')}</button></div></div>`;
}
async function kerdoivNyit(id) {
  kv = {k: null, v: {}, hiba: '', kuld: false, kesz: false, betolt: true};
  view = 'kerdoiv'; render(); panel.scrollTop = 0;
  const {data, error} = await sb.from('kerdoivek').select('*').eq('id', id).maybeSingle();
  if (!kv) return;
  kv.betolt = false;
  if (error || !data) kv.hiba = error ? hibaSzoveg(error) : t('Ez a kérdőív már nem tölthető ki. Köszönjük az érdeklődést!');
  else if (!kvNyitott(data)) kv.hiba = t('Ez a kérdőív már nem tölthető ki. Köszönjük az érdeklődést!');
  else kv.k = data;
  if (kv.k && kvKesz()[id] === 'kesz') kv.kesz = 'mar';
  if (view === 'kerdoiv') renderKerdoiv();
}
function renderKerdoiv() {
  const d = kv; if (!d) { view = 'list'; return render(); }
  const fej = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button>`;
  if (d.betolt) { panel.innerHTML = fej + `<p class="small">${t('Betöltés…')}</p>`; return; }
  if (d.hiba && !d.k) { panel.innerHTML = fej + `<p class="box">${esc(d.hiba)}</p>`; return; }
  const k = d.k;
  if (d.kesz) { panel.innerHTML = fej + `<h2>📋 ${esc(k.cim)}</h2><div class="box kvkoszi">💜 <b>${d.kesz === 'mar' ? t('Ezt a kérdőívet már kitöltötted. Köszönjük!') : t('Köszönjük, hogy kitöltötted!')}</b><p class="small">${t('A válaszaid segítenek, hogy a Gördülünk még jobb legyen.')}</p></div>
    <div class="row"><button type="button" class="btn pri" data-act="back">${t('Vissza a térképhez')}</button></div>`; return; }
  if (k.csak_belepett && !user) { panel.innerHTML = fej + `<h2>📋 ${esc(k.cim)}</h2><p class="box">${t('Ezt a kérdőívet belépés után töltheted ki.')} <button type="button" class="link" data-act="auth" style="padding:0;min-height:0">${t('Belépés')}</button></p>`; return; }
  const kesz = k.kerdesek.filter(q => kvVan(d.v[q.id])).length;
  panel.innerHTML = fej + `<h2>📋 ${esc(k.cim)}</h2>${k.leiras ? `<p class="desc">${esc(k.leiras)}</p>` : ''}
  <div class="kvhalad" aria-hidden="true"><i style="width:${Math.round(kesz / Math.max(1, k.kerdesek.length) * 100)}%"></i></div>
  <form id="kvForm" novalidate>${k.kerdesek.map((q, i) => kvKerdesHtml(q, i, d.v[q.id])).join('')}
  <p class="msg" id="kvMsg">${esc(d.hiba)}</p>
  <div class="row"><button type="submit" class="btn pri" ${d.kuld ? 'disabled' : ''}>${d.kuld ? t('Küldés…') : t('Beküldöm')}</button></div>
  <p class="small">${user ? t('A válaszaidat a fiókodhoz kötve mentjük, csak a szervezők látják.') : t('A válaszaidat név nélkül mentjük, csak a szervezők látják.')}</p></form>`;
  $('kvForm').addEventListener('submit', e => { e.preventDefault(); kerdoivKuld(); });
  $('kvForm').addEventListener('input', e => kvBeir(e.target));
  $('kvForm').addEventListener('change', e => kvBeir(e.target));
}
const kvVan = x => x !== undefined && x !== null && x !== '' && !(Array.isArray(x) && !x.length);
function kvKerdesHtml(q, i, v) {
  const nev = 'kv-' + q.id, cim = `<legend><span class="kvszam">${i + 1}</span>${esc(q.kerdes)}${q.kotelezo ? ' <span class="kvkot" title="' + t('kötelező') + '">*</span>' : ''}</legend>`;
  let tart = '';
  if (q.tipus === 'egy' || q.tipus === 'tobb') {
    const tip = q.tipus === 'egy' ? 'radio' : 'checkbox', vals = [].concat(v ?? []);
    const egyeb = vals.find(x => !q.opciok.includes(x));
    tart = q.opciok.map(o => `<label class="kvopc"><input type="${tip}" name="${nev}" value="${esc(o)}"${vals.includes(o) ? ' checked' : ''}><span>${esc(o)}</span></label>`).join('')
      + (q.egyeb ? `<label class="kvopc"><input type="${tip}" name="${nev}" value="__egyeb"${egyeb !== undefined ? ' checked' : ''}><span>${t('Egyéb')}:</span><input type="text" class="kvegyeb" data-q="${esc(q.id)}" maxlength="200" value="${esc(egyeb !== undefined ? String(egyeb).replace(/^Egyéb: /, '') : '')}"></label>` : '');
    if (q.tipus === 'tobb') tart = `<p class="small" style="margin:0 0 4px">${t('Többet is választhatsz.')}</p>` + tart;
  } else if (q.tipus === 'skala') {
    tart = `<div class="kvskala" role="radiogroup">${[1, 2, 3, 4, 5].map(s => `<label><input type="radio" name="${nev}" value="${s}"${+v === s ? ' checked' : ''}><span aria-label="${s}">${+v >= s ? '★' : '☆'}</span></label>`).join('')}</div>`
      + (q.opciok?.[0] || q.opciok?.[1] ? `<div class="kvskalacim"><span>1 = ${esc(q.opciok[0] || '')}</span><span>5 = ${esc(q.opciok[1] || '')}</span></div>` : '');
  } else if (q.tipus === 'igennem') {
    tart = `<div class="seg" role="radiogroup">${[['igen', t('Igen')], ['nem', t('Nem')]].map(([e, s]) => `<label class="kvin"><input type="radio" name="${nev}" value="${e}"${v === e ? ' checked' : ''}><span>${s}</span></label>`).join('')}</div>`;
  } else tart = `<textarea name="${nev}" maxlength="1000" rows="3" placeholder="${t('Írd ide a válaszod…')}">${esc(v || '')}</textarea>`;
  return `<fieldset class="kvq" id="kvq-${esc(q.id)}">${cim}${tart}</fieldset>`;
}
function kvBeir(el) {
  const d = kv; if (!d?.k) return;
  const qid = el.dataset.q || (el.name || '').replace(/^kv-/, ''), q = d.k.kerdesek.find(x => x.id === qid); if (!q) return;
  const f = $('kvForm');
  if (q.tipus === 'egy' || q.tipus === 'tobb') {
    const be = [...f.querySelectorAll(`input[name="kv-${CSS.escape(q.id)}"]:checked`)].map(x => x.value);
    if (el.classList.contains('kvegyeb') && el.value && !be.includes('__egyeb')) { const r = f.querySelector(`input[name="kv-${CSS.escape(q.id)}"][value="__egyeb"]`); if (r) { r.checked = true; if (q.tipus === 'egy') be.length = 0; be.push('__egyeb'); } }
    const egy = f.querySelector(`.kvegyeb[data-q="${CSS.escape(q.id)}"]`)?.value.trim();
    const l = be.map(x => x === '__egyeb' ? (egy ? 'Egyéb: ' + egy : null) : x).filter(Boolean);
    d.v[q.id] = q.tipus === 'egy' ? l[0] : l;
  } else if (q.tipus === 'skala') {
    d.v[q.id] = +(f.querySelector(`input[name="kv-${CSS.escape(q.id)}"]:checked`)?.value || 0) || undefined;
    f.querySelectorAll(`input[name="kv-${CSS.escape(q.id)}"] + span`).forEach((s, i) => { s.textContent = d.v[q.id] > i ? '★' : '☆'; });
  } else if (q.tipus === 'igennem') d.v[q.id] = f.querySelector(`input[name="kv-${CSS.escape(q.id)}"]:checked`)?.value;
  else d.v[q.id] = el.value;
  $('kvq-' + q.id)?.classList.remove('hiba');
  const kesz = d.k.kerdesek.filter(x => kvVan(d.v[x.id])).length, h = panel.querySelector('.kvhalad i');
  if (h) h.style.width = Math.round(kesz / d.k.kerdesek.length * 100) + '%';
}
async function kerdoivKuld() {
  const d = kv; if (!d?.k || d.kuld) return;
  const hiany = d.k.kerdesek.filter(q => q.kotelezo && !kvVan(typeof d.v[q.id] === 'string' ? d.v[q.id].trim() : d.v[q.id]));
  panel.querySelectorAll('.kvq.hiba').forEach(x => x.classList.remove('hiba'));
  if (hiany.length) {
    hiany.forEach(q => $('kvq-' + q.id)?.classList.add('hiba'));
    $('kvMsg').textContent = hiany.length === 1 ? t('Egy kötelező kérdés kimaradt.') : t('{0} kötelező kérdés kimaradt.', hiany.length);
    $('kvq-' + hiany[0].id)?.scrollIntoView({behavior: 'smooth', block: 'center'});
    return;
  }
  const valasz = {};
  for (const q of d.k.kerdesek) { let x = d.v[q.id]; if (typeof x === 'string') x = x.trim().slice(0, 1000); if (kvVan(x)) valasz[q.id] = x; }
  d.kuld = true; d.hiba = ''; renderKerdoiv();
  const {error} = await sb.from('kerdoiv_valaszok').insert({kerdoiv: d.k.id, valasz, eszkoz: user ? null : kvEszkoz(), nyelv: nyelv || 'hu'});
  d.kuld = false;
  if (error && !/duplicate|unique/i.test(error.message)) { d.hiba = navigator.onLine ? hibaSzoveg(error) : t('Nincs internet. Próbáld újra, ha lesz térerő.'); return renderKerdoiv(); }
  kvJelol(d.k.id, 'kesz'); d.kesz = error ? 'mar' : true;
  renderKerdoiv(); panel.scrollTop = 0;
}


/* ---------- rövid felugró üzenet (alul, magától eltűnik) ---------- */
function felugro(sz, ido = 3500) {
  let d = $('felugro');
  if (!d) { d = document.createElement('div'); d.id = 'felugro'; d.className = 'felugro'; d.setAttribute('role', 'status'); document.body.appendChild(d); }
  d.innerHTML = sz; d.classList.add('on');
  clearTimeout(felugro.t); felugro.t = setTimeout(() => d.classList.remove('on'), ido);
}

/* ---------- liftállapot élőben (public.lift_jelzesek, nézet: lift_allapot) ---------- */
const LIFT_FRISS = 24 * 3600e3;
let liftAll = new Map(), liftTimer = null;
const liftKulcs = it => it.osm ? 'osm:' + it.osm : String(it.id);
// a 24 órán belüli legutóbbi jelzés: {mukodik, ido, db} vagy null
function liftJel(it) {
  if (it?.tipus !== 'lift') return null;
  const r = liftAll.get(liftKulcs(it));
  return r && Date.now() - new Date(r.ido).getTime() < LIFT_FRISS ? r : null;
}
function liftFrissit() {
  clearTimeout(liftTimer);
  liftTimer = setTimeout(async () => {
    const k = [...items.values()].filter(it => it.tipus === 'lift' && !it.helyi).map(liftKulcs).slice(0, 300);
    if (!k.length) return;
    const {data, error} = await sb.from('lift_allapot').select('*').in('hely', k);
    if (error) return;
    const regi = new Set(k.filter(x => liftAll.has(x)));
    for (const r of data) { liftAll.set(r.hely, r); regi.delete(r.hely); }
    regi.forEach(x => liftAll.delete(x));
    for (const it of items.values()) if (it.tipus === 'lift') drawItem(it);
    if (view === 'detail' && items.get(sel)?.tipus === 'lift') { const d = $('liftDoboz'); if (d) d.outerHTML = liftDoboz(items.get(sel)); }
  }, 400);
}
function liftDoboz(it) {
  if (it?.tipus !== 'lift') return '';
  const r = liftJel(it);
  const all = r ? (r.mukodik ? `<b class="nyitva">✅ ${t('Működik')}</b>` : `<b class="zarva">⛔ ${t('Nem működik')}</b>`)
    + ` <span class="small">· ${mikor(r.ido)}${r.db > 1 ? ' · ' + t('{0} jelzés', r.db) : ''}</span>` : `<span class="small">${t('Az elmúlt 24 órában senki nem jelezte, működik-e.')}</span>`;
  return `<div class="liftdoboz" id="liftDoboz"><div>🛗 ${all}</div><p class="small" style="margin:6px 0">${t('Most jártál itt? Jelezd a többieknek:')}</p>
    <div class="valid"><button type="button" data-act="liftJel" data-v="1">✅ ${t('Működik')}</button><button type="button" data-act="liftJel" data-v="0">⛔ ${t('Nem működik')}</button></div></div>`;
}
async function liftJelez(it, mukodik) {
  if (!user) { felugro(t('A lift állapotát belépés után jelezheted.')); return false; }
  const {error} = await sb.from('lift_jelzesek').insert({hely: liftKulcs(it), mukodik});
  if (error) { felugro(esc(hibaSzoveg(error))); return false; }
  const r = liftAll.get(liftKulcs(it)), egyezik = r && r.mukodik === mukodik && Date.now() - new Date(r.ido).getTime() < LIFT_FRISS;
  liftAll.set(liftKulcs(it), {hely: liftKulcs(it), mukodik, ido: new Date().toISOString(), db: egyezik ? r.db + 1 : 1});
  drawItem(it);
  felugro('💜 ' + t('Köszönjük! A többiek már látják.'));
  return true;
}

/* ---------- babakocsis figyelmeztetések navigáció közben (akadály, lift, nem járható rész, pelenkázó) ---------- */
function navFigyKeszit() {
  if (!nav || !ut?.ered) return;
  const l = [], vege = nav.hossz;
  const jeloltek = new Set((ut.ered.kozel || []).map(it => it.id));
  for (const it of items.values()) {
    if (it.rejtett || lejart(it) || it.id === ut.celId) continue;
    const hely = it.tipus === 'pelenkazo' || it.tipus === 'szoptato';
    if (!jeloltek.has(it.id) && !hely && it.tipus !== 'lift') continue;
    const ip = it.tipus === 'szakasz' ? it.geom.coordinates.map(ll) : [ll(it.geom.coordinates)];
    let at = Infinity;
    for (const p of ip) { const [, d, m] = vonalra(p, nav.pts, nav.kum); if (d < (hely ? 45 : 30) && m < at) at = m; }
    if (at < vege - 15 && at > 5) l.push({it, at});
  }
  nav.figy = l.sort((a, b) => a.at - b.at).slice(0, 40);
  nav.figyMondva = nav.figyMondva || {};
}
function navFigySzoveg(it, m) {
  const d = navTavSzo(m), cimke = it.cimkek?.[0] ? t(it.cimkek[0]) : it.nev;
  if (it.tipus === 'lift') { const r = liftJel(it); return t('{0} múlva lift.', d) + (r && !r.mukodik ? ' ' + t('Nemrég jelezték, hogy nem működik.') : ''); }
  if (it.tipus === 'akadaly') return t('Figyelem: {0} múlva akadály: {1}.', d, cimke);
  if (it.tipus === 'pelenkazo') return t('{0} múlva pelenkázó lesz az út mentén.', d);
  if (it.tipus === 'szoptato') return t('{0} múlva szoptatóhely lesz az út mentén.', d);
  if (it.allapot === 'r') return t('Figyelem: {0} múlva nem járható rész: {1}.', d, cimke);
  if (it.allapot === 'y') return t('{0} múlva nehézkes rész: {1}.', d, cimke);
  return '';
}
function navFigyel(megtett) {
  if (!nav?.figy || ut?.mod !== 'baba') return;
  for (const f of nav.figy) {
    const k = f.it.id, elott = f.at - megtett;
    if (elott <= 90 && elott >= 8 && !nav.figyMondva[k]) {
      nav.figyMondva[k] = 1;
      const sz = navFigySzoveg(f.it, elott);
      if (sz) { beszel(sz, true); nav.figyKi = {sz, ido: Date.now()}; if (navigator.vibrate && f.it.allapot === 'r') navigator.vibrate([80, 60, 80, 60, 80]); }
    }
    // a lift után megkérdezzük, működött-e
    if (f.it.tipus === 'lift' && megtett > f.at + 15 && megtett < f.at + 200 && nav.figyMondva[k] !== 2) {
      nav.figyMondva[k] = 2; nav.liftK = {it: f.it, ido: Date.now()};
    }
  }
}

/* ---------- pontok és szintek ---------- */
const SZINTEK = [[0, '🐣', 'Kezdő'], [50, '🚶', 'Felfedező'], [150, '🧭', 'Útkereső'], [400, '🏙️', 'Városismerő'], [1000, '🏆', 'Gördülő-mester'], [2500, '👑', 'Legenda']];
const pontSzam = s => s.jelolesek * 10 + s.fotok * 5 + s.hozzaszolasok * 2 + Number(s.megerositesek) + Number(s.segitett || 0) * 2;
function szintje(p) {
  let i = 0; while (i < SZINTEK.length - 1 && p >= SZINTEK[i + 1][0]) i++;
  const [tol, ikon, nev] = SZINTEK[i], kov = SZINTEK[i + 1];
  return {i, ikon, nev, tol, kov: kov ? kov[0] : null, kovNev: kov ? kov[2] : null, pct: kov ? Math.round((p - tol) / (kov[0] - tol) * 100) : 100};
}
function szintKartya(p) {
  const s = szintje(p);
  return `<div class="szintkartya"><span class="szintikon">${s.ikon}</span><div><b>${esc(t(s.nev))}</b><small>${t('{0} pont', p)}${s.kov ? ' · ' + t('még {0} pont: {1}', s.kov - p, t(s.kovNev)) : ' · ' + t('A legmagasabb szint!')}</small>
    <div class="szintsav"><i style="width:${s.pct}%"></i></div></div></div>`;
}
// szintlépés figyelése (jelölés, hozzászólás után és a fiók megnyitásakor)
async function szintEllenoriz() {
  if (!user) return;
  const u = user, {data} = await sb.rpc('felhasznalo_szamok', {p_user: u.id});
  const s = data?.[0]; if (!s || user !== u) return;
  const p = pontSzam(s), i = szintje(p).i, kulcs = 'gordulo-szint-' + u.id;
  let regi = null; try { regi = localStorage.getItem(kulcs); localStorage.setItem(kulcs, String(i)); } catch (e) {}
  if (regi !== null && i > +regi) {
    const sz = szintje(p);
    felugro(`<span class="szintfel">🎉</span><b>${t('Szintet léptél!')}</b> ${sz.ikon} ${esc(t(sz.nev))}`, 6000);
    if (navigator.vibrate) navigator.vibrate([60, 40, 60, 40, 120]);
  }
}

/* ---------- családi fiók (csaladok, csalad_tagok, csalad_cimek; közös séták és mentett helyek) ---------- */
let csalad = null, csaladTagok = [], csaladCimek = [], csaladAdat = {keres: false, hiba: '', kod: ''};
async function csaladBetolt() {
  if (!user) { csalad = null; csaladTagok = []; csaladCimek = []; return; }
  const {data, error} = await sb.from('csaladok').select('*').maybeSingle();
  if (error) { csalad = null; return; }
  csalad = data || null;
  if (csalad) {
    const [tg, cm] = await Promise.all([sb.rpc('csalad_tagjai'), sb.from('csalad_cimek').select('*').order('letrehozva')]);
    csaladTagok = tg.data || [];
    csaladCimek = (cm.data || []).map(c => ({fajta: c.fajta, nev: c.nev || '', p: [c.lat, c.lng], cim: c.cim || '', csalad: c.id}));
  } else { csaladTagok = []; csaladCimek = []; }
}
// a saját és a családdal megosztott címek együtt
const osszCim = () => cimek.concat(csaladCimek);
const csaladLink = k => location.origin + location.pathname + '?m=csalad&kod=' + k;
async function csaladNyit(kod) {
  view = 'csalad'; csaladAdat = {keres: true, hiba: '', kod: kod || ''}; render(); panel.scrollTop = 0;
  await csaladBetolt(); csaladAdat.keres = false;
  if (view === 'csalad') renderCsalad();
}
async function renderCsalad() {
  const a = csaladAdat, fej = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>👪 ${t('Családunk')}</h2>`;
  if (!user) { panel.innerHTML = fej + `<p class="box">${t('A családi fiókhoz előbb lépj be.')} <button type="button" class="link" data-act="auth" style="padding:0;min-height:0">${t('Belépés')}</button></p>`; return; }
  if (a.keres) { panel.innerHTML = fej + `<p class="small">${t('Betöltés…')}</p>`; return; }
  if (!csalad) {
    panel.innerHTML = fej + `<p class="small">${t('Kösd össze a fiókodat a pároddal, nagyszülőkkel: közös kedvenc címek, közös séták, és látjátok egymás mentett helyeit és jelöléseit.')}</p>
    ${a.hiba ? `<p class="msg">${esc(a.hiba)}</p>` : ''}
    <div class="box"><b>${t('Csatlakozom egy családhoz')}</b><label class="f" for="csKod">${t('Meghívókód')}</label>
      <input type="text" id="csKod" maxlength="6" value="${esc(a.kod)}" placeholder="pl. K7M2QX" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.15em">
      <div class="row"><button type="button" class="btn pri" data-act="csCsatl">${t('Csatlakozom')}</button></div></div>
    <div class="box"><b>${t('Új családot hozok létre')}</b><label class="f" for="csNev">${t('A család neve')}</label>
      <input type="text" id="csNev" maxlength="60" placeholder="${t('pl. Kovács család')}">
      <div class="row"><button type="button" class="btn" data-act="csUj">${t('Létrehozás')}</button></div></div>`;
    return;
  }
  const tobbi = csaladTagok.filter(x => x.user_id !== user.id);
  panel.innerHTML = fej + `<p class="small"><b>${esc(csalad.nev)}</b> · ${t('{0} tag', csaladTagok.length)}</p>
  <div class="cstagok">${csaladTagok.map(x => `<div class="cstag">${avKod(x.avatar) ? avatarSvg(x.avatar, 40) : '<span class="avures"></span>'}<small>${esc(x.nev)}${x.user_id === user.id ? ' (' + t('te') + ')' : ''}</small></div>`).join('')}</div>
  <div class="box"><b>${t('Hívd meg a családtagokat')}</b><p class="small" style="margin:4px 0">${t('Meghívókód:')} <b class="cskod">${esc(csalad.kod)}</b></p>
    <div class="row"><button type="button" class="btn pri" data-act="csMegoszt">🔗 ${t('Meghívó küldése')}</button></div></div>
  ${a.hiba ? `<p class="msg">${esc(a.hiba)}</p>` : ''}
  <h3>🏠 ${t('Közös címek')}</h3>
  ${csaladCimek.length ? `<ul class="list cimlista">${csaladCimek.map(c => `<li><div class="cimsor"><span class="cimikon" aria-hidden="true">${cimIkon(c)}</span><span><b>${esc(cimNev(c))}</b><small>${esc(c.cim)}</small></span>
    <button type="button" class="btn" data-act="cimUt" data-i="${osszCim().indexOf(c)}">🧭 ${t('Vezess ide')}</button></div></li>`).join('')}</ul>` : `<p class="small">${t('Még nincs közös cím. A Kedvenc címeim között egy koppintással megoszthatod a sajátjaidat.')}</p>`}
  <div class="row"><button type="button" class="btn" data-act="cimekNyit">🏠 ${t('Kedvenc címek kezelése')}</button><button type="button" class="btn" data-act="csSetak">🚶 ${t('Közös séták')}</button></div>
  <h3>☆ ${t('A családtagok mentett helyei')}</h3><div id="csMentett"><p class="small">${t('Betöltés…')}</p></div>
  <h3>📍 ${t('A családtagok legutóbbi jelölései')}</h3><div id="csJelol"><p class="small">${t('Betöltés…')}</p></div>
  <div class="row" style="margin-top:20px"><button type="button" class="btn danger" data-act="csKilep">${t('Kilépek a családból')}</button></div>`;
  if (!tobbi.length) { $('csMentett').innerHTML = $('csJelol').innerHTML = `<p class="small">${t('Ha valaki csatlakozik, itt látod az ő helyeit is.')}</p>`; return; }
  const ids = tobbi.map(x => x.user_id), nev = id => tobbi.find(x => x.user_id === id)?.nev || '';
  const [m, j] = await Promise.all([sb.from('mentesek').select('jeloles, lista, user_id').in('user_id', ids).limit(200),
    sb.from('jelolesek_osszes').select('*').in('szerzo', ids).eq('rejtett', false).order('letrehozva', {ascending: false}).limit(20)]);
  if (view !== 'csalad') return;
  (j.data || []).forEach(d => { if (!items.has(d.id)) { items.set(d.id, d); drawItem(d); } });
  const mIds = [...new Set((m.data || []).map(x => x.jeloles))];
  let mj = [];
  if (mIds.length) { const r = await sb.from('jelolesek_osszes').select('*').in('id', mIds.slice(0, 150)); mj = r.data || []; mj.forEach(d => { if (!items.has(d.id)) { items.set(d.id, d); drawItem(d); } }); }
  if (view !== 'csalad') return;
  const sor = (it, kie) => `<li><button type="button" class="st-${it.allapot}" data-act="open" data-id="${esc(it.id)}"><i class="dot${HELYEK[it.tipus] ? ' jt' : ''}"></i><b>${esc(it.nev)}</b><span></span><small>${t(TIPUS[it.tipus])} · ${esc(kie)}</small></button></li>`;
  $('csMentett').innerHTML = mj.length ? `<ul class="list">${mj.map(it => sor(it, [...new Set((m.data || []).filter(x => x.jeloles === it.id).map(x => nev(x.user_id)))].join(', '))).join('')}</ul>` : `<p class="small">${t('A családtagok még nem mentettek helyet.')}</p>`;
  $('csJelol').innerHTML = (j.data || []).length ? `<ul class="list">${j.data.map(it => sor(it, nev(it.szerzo) + ', ' + mikor(it.letrehozva))).join('')}</ul>` : `<p class="small">${t('A családtagok még nem jelöltek semmit.')}</p>`;
}

/* ---------- offline csomag: egy terület jelölései, fotói, úthálózata és térképe egy gombbal ---------- */
let csomagok = [];
try { csomagok = JSON.parse(localStorage.getItem('gordulo-csomagok')) || []; } catch (e) {}
const csomagMent = () => { try { localStorage.setItem('gordulo-csomagok', JSON.stringify(csomagok)); } catch (e) {} };
let csomagFut = null;   // {nev, lepes, kesz, ossz, hiba}
function csomagKeret() {
  const b = map.getBounds();
  return [+b.getSouth().toFixed(4), +b.getWest().toFixed(4), +b.getNorth().toFixed(4), +b.getEast().toFixed(4)];
}
const keretKm = k => [tavM([k[0], k[1]], [k[0], k[3]]) / 1000, tavM([k[0], k[1]], [k[2], k[1]]) / 1000];
function renderCsomag() {
  const k = csomagKeret(), [sz, m] = keretKm(k), nagy = sz * m > 400, kicsi = map.getZoom() < 11, f = csomagFut;
  panel.innerHTML = `<button type="button" class="back" data-act="beallVissza">‹ ${t('Beállítások')}</button><h2>🎒 ${t('Offline csomag')}</h2>
  <p class="small">${t('Utazás vagy nyaralás előtt egy gombbal letöltöm a kiválasztott terület jelöléseit, fotóit, úthálózatát (útvonaltervezéshez) és, ha van, a város offline térképét. Utána térerő nélkül is használhatod.')}</p>
  ${f ? `<div class="box"><b>${esc(f.nev)}</b><p class="small" style="margin:4px 0">${esc(f.lepes)}</p><div class="szintsav"><i style="width:${f.ossz ? Math.round(f.kesz / f.ossz * 100) : 5}%"></i></div>${f.hiba ? `<p class="msg">${esc(f.hiba)}</p>` : ''}</div>`
    : `<div class="box"><b>${t('Új csomag: a térkép mostani részlete')}</b>
    <p class="small" style="margin:4px 0">${t('Kb. {0} × {1} km', tizedes(sz.toFixed(1)), tizedes(m.toFixed(1)))}${nagy ? ' – ' + t('ez túl nagy, nagyíts rá (legfeljebb kb. 20 × 20 km)') : kicsi ? ' – ' + t('nagyíts rá egy településre') : ''}</p>
    <label class="f" for="csgNev">${t('Megnevezés')}</label><input type="text" id="csgNev" maxlength="60" placeholder="${t('pl. Balatonfüred, nyaralás')}">
    <div class="row"><button type="button" class="btn pri" data-act="csgLetolt" ${nagy || kicsi || !navigator.onLine ? 'disabled' : ''}>⬇️ ${t('Csomag letöltése')}</button></div>
    ${!navigator.onLine ? `<p class="msg">${t('Letölteni csak net mellett lehet.')}</p>` : ''}</div>`}
  <h3>${t('Letöltött csomagok')}</h3>
  ${csomagok.length ? `<ul class="list cimlista">${csomagok.map((c, i) => `<li><div class="cimsor"><span class="cimikon" aria-hidden="true">🎒</span><span><b>${esc(c.nev)}</b><small>${t('{0} jelölés, {1} fotó', c.db, c.fotok)}${c.terkep ? ' · ' + t('offline térkép') : ''} · ${mikor(new Date(c.ido).toISOString())}</small></span>
    <button type="button" class="btn" data-act="csgMutat" data-i="${i}">${t('Mutasd')}</button><button type="button" class="btn" data-act="csgFrissit" data-i="${i}" ${f || !navigator.onLine ? 'disabled' : ''}>🔄</button><button type="button" class="link" data-act="csgTorol" data-i="${i}">${t('Törlés')}</button></div></li>`).join('')}</ul>`
    : `<p class="small">${t('Még nincs letöltött csomag.')}</p>`}`;
}
async function csomagLetolt(nev, k) {
  if (csomagFut) return;
  const f = csomagFut = {nev, lepes: t('Jelölések letöltése…'), kesz: 0, ossz: 4, hiba: ''};
  const rajz = () => { if (view === 'csomag') renderCsomag(); };
  rajz();
  try { await navigator.storage?.persist?.(); } catch (e) {}
  try {
    // 1. jelölések (lapozva, legfeljebb 5000)
    let l = [];
    for (let tol = 0; tol < 5000; tol += 1000) {
      const {data, error} = await sb.from('jelolesek_osszes').select('*').lte('min_lat', k[2]).gte('max_lat', k[0]).lte('min_lng', k[3]).gte('max_lng', k[1]).eq('rejtett', false).range(tol, tol + 999);
      if (error) throw error;
      l = l.concat(data); if (data.length < 1000) break;
    }
    await tar.sok('jelolesek', l);
    // 2. fotók (a service worker eltárolja őket)
    const fotok = l.filter(d => d.foto_ut).slice(0, 600);
    f.kesz = 1; f.ossz = 3 + fotok.length / 25;
    let fdb = 0;
    for (let i = 0; i < fotok.length; i += 4) {
      await Promise.all(fotok.slice(i, i + 4).map(d => fetch(fotoUrl(d.foto_ut), {mode: 'cors'}).then(r => { if (r.ok) fdb++; return r.blob(); }).catch(() => {})));
      f.lepes = t('Fotók: {0}/{1}', Math.min(i + 4, fotok.length), fotok.length); f.kesz = 1 + i / 25; rajz();
    }
    // 3. úthálózat (2×2 km-es cellák)
    let cellak = [];
    if (uhBe()) {
      cellak = Uthalo.cellak(k[0], k[1], k[2], k[3]).slice(0, 100);
      uhKell(cellak);
      const indul = uhSor.length;
      while (uhSor.length && csomagFut === f) {
        f.lepes = t('Úthálózat: még {0} környék (az OpenStreetMap-szerver lassú lehet)', uhSor.length);
        f.kesz = f.ossz - 2 + (indul ? 1 - uhSor.length / indul : 1); rajz();
        await new Promise(ok => setTimeout(ok, 1500));
        if (!uhFut && uhSor.length) uhFuttat();
      }
    }
    // 4. a város offline térképe, ha van ilyen
    const kp = [(k[0] + k[2]) / 2, (k[1] + k[3]) / 2];
    const tk = terkepLista.find(x => kp[0] > x.keret[0] && kp[0] < x.keret[2] && kp[1] > x.keret[1] && kp[1] < x.keret[3]);
    if (tk && !terkepMeg[tk.id]) { f.lepes = t('Offline térkép: {0}', tk.nev); f.kesz = f.ossz - 1; rajz(); await terkepLetolt(tk); }
    const cs = {nev, keret: k, ido: Date.now(), db: l.length, fotok: fdb, cellak: cellak.length, terkep: tk ? tk.id : null};
    csomagok = csomagok.filter(c => c.nev !== nev).concat([cs]); csomagMent();
    csomagFut = null; felugro('🎒 ' + t('Kész! A csomag net nélkül is elérhető.'));
  } catch (e) { f.hiba = hibaSzoveg(e); f.lepes = t('A letöltés megszakadt.'); setTimeout(() => { if (csomagFut === f) { csomagFut = null; rajz(); } }, 6000); }
  rajz();
}

/* ---------- program-naptár (public.esemenyek; emlékeztető: esemeny_emlekeztetok + pg_cron + ertesit) ---------- */
const PROG_KAT = {ringato: ['🎵', 'Ringató, zenés foglalkozás'], babauszas: ['🏊', 'Babaúszás'], foglalkozas: ['🧸', 'Baba-mama foglalkozás'], kozosseg: ['☕', 'Baba-mama klub, találkozó'],
  piac: ['🛍️', 'Bababörze, piac'], eloadas: ['🎤', 'Előadás, tanácsadás'], szabadteri: ['🌳', 'Szabadtéri program'], egyeb: ['📅', 'Egyéb program']};
const progLayer = L.layerGroup().addTo(map);
let programok = {l: null, szuro: 'het', kat: '', hiba: ''}, progSel = null, progEmlek = new Set(), progUj = null;
const napKezd = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
function progIdo(e) {
  const k = new Date(e.kezd), v = e.vege ? new Date(e.vege) : null, loc = NYELV_LOC[nyelv] || 'hu-HU';
  const nap = napKezd(k).getTime(), ma = napKezd(Date.now()).getTime();
  const napSz = nap === ma ? t('Ma') : nap === ma + 86400e3 ? t('Holnap') : k.toLocaleDateString(loc, {weekday: 'long', month: 'long', day: 'numeric'});
  const ora = d => d.toLocaleTimeString(loc, {hour: '2-digit', minute: '2-digit'});
  return napSz + ', ' + ora(k) + (v ? '–' + ora(v) : '');
}
function progSzurt() {
  const ma = napKezd(Date.now()).getTime(), sz = programok.szuro;
  return (programok.l || []).filter(e => {
    const n = napKezd(e.kezd).getTime(), wd = new Date(e.kezd).getDay();
    if (programok.kat && e.kategoria !== programok.kat) return false;
    if (sz === 'ma') return n === ma;
    if (sz === 'holnap') return n === ma + 86400e3;
    if (sz === 'hetvege') return (wd === 0 || wd === 6) && n - ma < 7 * 86400e3;
    if (sz === 'het') return n - ma < 7 * 86400e3;
    return true;
  });
}
function progRajz() {
  progLayer.clearLayers();
  if (view !== 'programok' && view !== 'program') return;
  for (const e of view === 'program' ? (programok.l || []).filter(x => x.id === progSel) : progSzurt()) {
    if (e.lat == null) continue;
    L.marker([e.lat, e.lng], {icon: L.divIcon({className: 'progjel' + (e.id === progSel ? ' on' : ''), html: `<span>${PROG_KAT[e.kategoria]?.[0] || '📅'}</span>`, iconSize: [34, 34], iconAnchor: [17, 17]}), title: e.cim})
      .on('click', () => progNyit(e.id)).addTo(progLayer);
  }
}
async function programokBetolt() {
  const {data, error} = await sb.from('esemenyek').select('*').eq('allapot', 'jovahagyva').gte('kezd', new Date(Date.now() - 3 * 3600e3).toISOString())
    .lte('kezd', new Date(Date.now() + 45 * 86400e3).toISOString()).order('kezd').limit(400);
  programok.l = (data || []).filter(e => !e.vege ? new Date(e.kezd) > Date.now() - 2 * 3600e3 : new Date(e.vege) > Date.now());
  programok.hiba = error ? hibaSzoveg(error) : '';
  if (user) { const {data: m} = await sb.from('esemeny_emlekeztetok').select('esemeny'); progEmlek = new Set((m || []).map(x => x.esemeny)); }
  if (view === 'programok') renderProgramok(); else if (view === 'program') renderProgram();
}
function programokNyit() { view = 'programok'; progSel = null; render(); panel.scrollTop = 0; programokBetolt(); }
function renderProgramok() {
  const p = programok, l = progSzurt(), c = map.getCenter();
  panel.innerHTML = `<button type="button" class="back" data-act="back">‹ ${t('Vissza a térképhez')}</button><h2>📅 ${t('Programok')}</h2>
  <p class="small">${t('Baba-mama programok, foglalkozások és események a közelben.')}</p>
  <div class="chips">${[['ma', 'Ma'], ['holnap', 'Holnap'], ['hetvege', 'Hétvégén'], ['het', 'A héten'], ['mind', 'Mind']].map(([k, s]) => `<button type="button" class="chip" data-act="progSzuro" data-v="${k}" aria-pressed="${p.szuro === k}">${t(s)}</button>`).join('')}</div>
  <div class="chips" style="margin-top:6px"><button type="button" class="chip" data-act="progKat" data-v="" aria-pressed="${!p.kat}">${t('Mind')}</button>${Object.entries(PROG_KAT).map(([k, [ik, nev]]) => `<button type="button" class="chip" data-act="progKat" data-v="${k}" aria-pressed="${p.kat === k}">${ik} ${t(nev)}</button>`).join('')}</div>
  ${p.l === null ? `<p class="small">${t('Betöltés…')}</p>` : p.hiba ? `<p class="msg">${esc(p.hiba)}</p>`
    : l.length ? `<ul class="list proglista">${l.map(e => `<li><button type="button" data-act="progNyit" data-id="${e.id}"><i class="progik">${PROG_KAT[e.kategoria]?.[0] || '📅'}</i><b>${esc(e.cim)}</b><span class="tav">${e.lat != null ? tavSzoveg(tavM([c.lat, c.lng], [e.lat, e.lng]) / 1000) : ''}</span><small>${esc(progIdo(e))}${e.hely_nev ? ' · ' + esc(e.hely_nev) : ''}${progEmlek.has(e.id) ? ' · 🔔' : ''}</small></button></li>`).join('')}</ul>`
    : `<p class="box">${t('Ebben az időszakban nincs program. Tudsz egyet? Küldd be!')}</p>`}
  <div class="row"><button type="button" class="btn pri" data-act="progUjNyit">＋ ${t('Program beküldése')}</button>${user ? `<button type="button" class="btn" data-act="progSajat">${t('Beküldött programjaim')}</button>` : ''}</div>`;
  progRajz();
}
async function progNyit(id) {
  let e = (programok.l || []).find(x => x.id === id);
  if (!e) { const {data} = await sb.from('esemenyek').select('*').eq('id', id).maybeSingle(); if (!data) { felugro(t('Ez a program már nem elérhető.')); return; } e = data; programok.l = (programok.l || []).concat([data]); }
  progSel = id; view = 'program'; render(); panel.scrollTop = 0;
  if (e.lat != null) map.setView([e.lat, e.lng], Math.max(map.getZoom(), 15));
  if (user && !progEmlek.size) { const {data: m} = await sb.from('esemeny_emlekeztetok').select('esemeny'); progEmlek = new Set((m || []).map(x => x.esemeny)); if (view === 'program') renderProgram(); }
}
function renderProgram() {
  const e = (programok.l || []).find(x => x.id === progSel); if (!e) { view = 'programok'; return render(); }
  const [ik, kat] = PROG_KAT[e.kategoria] || PROG_KAT.egyeb, sajat = user && e.szerzo === user.id;
  const hely = e.jeloles ? items.get(e.jeloles) : null;
  panel.innerHTML = `<button type="button" class="back" data-act="progVissza">‹ ${t('Programok')}</button>
  <div><span class="pill" style="background:#7b3fe4;color:#fff">${ik} ${t(kat)}</span>${e.allapot !== 'jovahagyva' ? `<span class="kind">· ${e.allapot === 'fuggo' ? t('jóváhagyásra vár') : t('elutasítva')}</span>` : ''}</div>
  <h2>${esc(e.cim)}</h2>
  <p class="progido">🗓️ <b>${esc(progIdo(e))}</b></p>
  ${e.hely_nev ? `<p>📍 ${e.jeloles ? `<button type="button" class="link" data-act="open" data-id="${esc(e.jeloles)}" style="padding:0;min-height:0">${esc(e.hely_nev)}</button>` : esc(e.hely_nev)}</p>` : ''}
  <div class="chips">${e.ar ? `<span class="chip">💰 ${esc(e.ar)}</span>` : ''}${e.korosztaly ? `<span class="chip">👶 ${esc(e.korosztaly)}</span>` : ''}</div>
  <div class="row" style="margin:8px 0">${e.lat != null ? `<button type="button" class="btn pri" data-act="progVezet">🧭 ${t('Vezess oda')}</button>` : ''}
    <button type="button" class="btn" data-act="progEmlek" aria-pressed="${progEmlek.has(e.id)}">${progEmlek.has(e.id) ? '🔔 ' + t('Emlékeztetlek') : '🔕 ' + t('Emlékeztess')}</button>
    <button type="button" class="btn" data-act="progNaptar">📅 ${t('Naptárba')}</button><button type="button" class="btn" data-act="progMegoszt">🔗 ${t('Megosztás')}</button></div>
  ${progEmlek.has(e.id) ? `<p class="small">${t('2 órával a kezdés előtt értesítést küldök.')}${pushBe() ? '' : ' ' + t('Ehhez kapcsold be az értesítéseket a Beállításokban.')}</p>` : ''}
  ${e.leiras ? `<p class="desc">${esc(e.leiras)}</p>` : ''}
  ${/^https?:\/\//.test(e.link || '') ? `<p><a href="${esc(e.link)}" target="_blank" rel="noopener">${t('Részletek, jelentkezés')} ↗</a></p>` : ''}
  ${hely?.partner ? partnerDoboz(hely) : ''}
  <p class="msg" id="progMsg"></p>
  ${sajat || profil?.moderator ? `<div class="row" style="margin-top:16px"><button type="button" class="btn" data-act="progSzerk">✏️ ${t('Szerkesztés')}</button><button type="button" class="btn danger" data-act="progTorol">${t('Program törlése')}</button></div>` : ''}`;
  progRajz();
}
function progIcs(e) {
  const f = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const sz = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
  const v = e.vege || new Date(new Date(e.kezd).getTime() + 3600e3).toISOString();
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gordulunk//HU', 'BEGIN:VEVENT', 'UID:program-' + e.id + '@gordulunk.hu', 'DTSTAMP:' + f(Date.now()),
    'DTSTART:' + f(e.kezd), 'DTEND:' + f(v), 'SUMMARY:' + sz(e.cim), 'LOCATION:' + sz(e.hely_nev), 'DESCRIPTION:' + sz((e.leiras || '') + '\n' + location.origin + location.pathname + '?m=program&p=' + e.id),
    ...(e.lat != null ? ['GEO:' + e.lat + ';' + e.lng] : []), 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:' + sz(e.cim), 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], {type: 'text/calendar;charset=utf-8'})); a.download = 'gordulunk-program-' + e.id + '.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// beküldés / szerkesztés
function progUjNyit(e, jeloles) {
  if (!user) { view = 'auth'; render(); renderAuth('be', t('Programot belépés után küldhetsz be.')); return; }
  const k = e ? new Date(e.kezd) : new Date(Date.now() + 86400e3), v = e?.vege ? new Date(e.vege) : null;
  const d2 = n => String(n).padStart(2, '0'), datum = x => x.getFullYear() + '-' + d2(x.getMonth() + 1) + '-' + d2(x.getDate()), ora = x => d2(x.getHours()) + ':' + d2(x.getMinutes());
  const h = jeloles ? items.get(jeloles) : e?.jeloles ? items.get(e.jeloles) : null;
  progUj = {id: e?.id || null, cim: e?.cim || '', kategoria: e?.kategoria || 'foglalkozas', nap: datum(k), tol: e ? ora(k) : '10:00', ig: v ? ora(v) : '', leiras: e?.leiras || '', ar: e?.ar || '', korosztaly: e?.korosztaly || '', link: e?.link || '',
    hely_nev: e?.hely_nev || (h ? h.nev : ''), p: e?.lat != null ? [e.lat, e.lng] : h ? utPont(h) : null, jeloles: e?.jeloles || jeloles || null, talalat: [], terkep: false};
  view = 'programUj'; render(); panel.scrollTop = 0;
}
function renderProgramUj() {
  const d = progUj; if (!d) { view = 'programok'; return render(); }
  const sajatHelyek = [...partnerSajat].map(id => items.get(id)).filter(Boolean);
  panel.innerHTML = `<button type="button" class="back" data-act="progUjMegse">‹ ${t('Mégse')}</button><h2>📅 ${d.id ? t('Program szerkesztése') : t('Program beküldése')}</h2>
  <p class="small">${partnerSajat.size ? t('A saját partnerhelyedre beküldött program rögtön megjelenik, a többit egy moderátor nézi át.') : t('Egy moderátor átnézi, és utána jelenik meg mindenkinek.')}</p>
  <label class="f" for="pgCim">${t('Cím')}</label><input type="text" id="pgCim" data-m="cim" maxlength="120" value="${esc(d.cim)}" placeholder="${t('pl. Ringató a könyvtárban')}">
  <label class="f" for="pgKat">${t('Fajta')}</label><select id="pgKat" data-m="kategoria">${Object.entries(PROG_KAT).map(([k, [ik, n]]) => `<option value="${k}"${d.kategoria === k ? ' selected' : ''}>${ik} ${t(n)}</option>`).join('')}</select>
  <div class="ket3"><div><label class="f" for="pgNap">${t('Nap')}</label><input type="date" id="pgNap" data-m="nap" value="${d.nap}"></div>
    <div><label class="f" for="pgTol">${t('Kezdés')}</label><input type="time" id="pgTol" data-m="tol" value="${d.tol}"></div>
    <div><label class="f" for="pgIg">${t('Vége')}</label><input type="time" id="pgIg" data-m="ig" value="${d.ig}"></div></div>
  <label class="f">${t('Helyszín')}</label>
  ${sajatHelyek.length ? `<div class="chips">${sajatHelyek.map(h => `<button type="button" class="chip" data-act="pgSajatHely" data-id="${esc(h.id)}" aria-pressed="${d.jeloles === h.id}">⭐ ${esc(h.nev)}</button>`).join('')}</div>` : ''}
  <input type="text" id="pgHely" data-m="hely_nev" maxlength="120" value="${esc(d.hely_nev)}" placeholder="${t('pl. Fővárosi Szabó Ervin Könyvtár, Szabó Ervin tér 1.')}">
  <div class="row"><button type="button" class="btn" data-act="pgHelyKeres">🔎 ${t('Megkeresem a térképen')}</button><button type="button" class="btn" data-act="pgTerkep" aria-pressed="${d.terkep}">🗺️ ${t('Koppintok a térképen')}</button></div>
  ${d.talalat.length ? `<ul class="list">${d.talalat.map((f, i) => { const c = talCim(f.properties); return `<li><button type="button" data-act="pgTal" data-i="${i}"><i></i><b>${esc(c.fo)}</b><span></span><small>${esc(c.hol)}</small></button></li>`; }).join('')}</ul>` : ''}
  <p class="small">${d.p ? '✓ ' + t('A helyszín a térképen kijelölve.') : t('A helyszínt a térképen is jelöld ki, hogy oda tudjunk vezetni.')}</p>
  <div class="ket"><div><label class="f" for="pgAr">${t('Ár')}</label><input type="text" id="pgAr" data-m="ar" maxlength="60" value="${esc(d.ar)}" placeholder="${t('pl. ingyenes, 2000 Ft')}"></div>
    <div><label class="f" for="pgKor">${t('Korosztály')}</label><input type="text" id="pgKor" data-m="korosztaly" maxlength="60" value="${esc(d.korosztaly)}" placeholder="${t('pl. 0–3 év')}"></div></div>
  <label class="f" for="pgLink">${t('Weboldal, jelentkezés')} <span class="small">(${t('nem kötelező')})</span></label><input type="url" id="pgLink" data-m="link" maxlength="300" value="${esc(d.link)}" placeholder="https://">
  <label class="f" for="pgLeir">${t('Leírás')}</label><textarea id="pgLeir" data-m="leiras" maxlength="2000" placeholder="${t('Mi lesz ott? Kell-e jelentkezni? Babakocsival hogy lehet bejutni?')}">${esc(d.leiras)}</textarea>
  <p class="msg" id="pgMsg"></p>
  <div class="row"><button type="button" class="btn pri" data-act="pgMent">${d.id ? t('Mentés') : t('Beküldöm')}</button><button type="button" class="btn" data-act="progUjMegse">${t('Mégse')}</button></div>`;
  panel.querySelectorAll('[data-m]').forEach(el => el.addEventListener('input', () => { d[el.dataset.m] = el.value; }));
  $('hint').textContent = t('Koppints a térképen a helyszínre'); $('hint').classList.toggle('on', !!d.terkep);
}
map.on('click', e => {
  if (view !== 'programUj' || !progUj?.terkep) return;
  const p = [+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)]; if (!magyarE(p)) return;
  progUj.p = p; progUj.terkep = false; renderProgramUj();
});
async function progMent(b) {
  const d = progUj; if (!d) return;
  const hiba = s => { $('pgMsg').textContent = s; };
  if (d.cim.trim().length < 3) return hiba(t('Adj címet a programnak.'));
  if (!d.nap || !d.tol) return hiba(t('Add meg a napot és a kezdés idejét.'));
  const kezd = new Date(d.nap + 'T' + d.tol), vege = d.ig ? new Date(d.nap + 'T' + d.ig) : null;
  if (isNaN(kezd)) return hiba(t('Add meg a napot és a kezdés idejét.'));
  if (vege && vege < kezd) return hiba(t('A vége nem lehet a kezdés előtt.'));
  if (d.link && !/^https?:\/\//.test(d.link)) return hiba(t('A weboldal címe https://-sel kezdődjön.'));
  const rek = {cim: d.cim.trim(), kategoria: d.kategoria, kezd: kezd.toISOString(), vege: vege ? vege.toISOString() : null, hely_nev: d.hely_nev.trim() || null,
    lat: d.p ? d.p[0] : null, lng: d.p ? d.p[1] : null, jeloles: d.jeloles, ar: d.ar.trim() || null, korosztaly: d.korosztaly.trim() || null, link: d.link.trim() || null, leiras: d.leiras.trim() || null};
  b.disabled = true;
  const {data, error} = d.id ? await sb.from('esemenyek').update(rek).eq('id', d.id).select().single() : await sb.from('esemenyek').insert(rek).select().single();
  b.disabled = false;
  if (error) return hiba(hibaSzoveg(error));
  progUj = null; programok.l = (programok.l || []).filter(x => x.id !== data.id).concat([data]);
  felugro(data.allapot === 'jovahagyva' ? '📅 ' + t('A program kint van!') : '📅 ' + t('Köszönjük! Jóváhagyás után jelenik meg.'), 5000);
  progSel = data.id; view = 'program'; render();
}
async function progSajatLista() {
  panel.innerHTML = `<button type="button" class="back" data-act="progVissza">‹ ${t('Programok')}</button><h2>${t('Beküldött programjaim')}</h2><div id="pgSajat"><p class="small">${t('Betöltés…')}</p></div>`;
  view = 'progSajat';
  const {data} = await sb.from('esemenyek').select('*').eq('szerzo', user.id).order('kezd', {ascending: false}).limit(50);
  const l = data || []; programok.l = (programok.l || []).filter(x => !l.some(y => y.id === x.id)).concat(l);
  const d = $('pgSajat'); if (!d) return;
  d.innerHTML = l.length ? `<ul class="list proglista">${l.map(e => `<li><button type="button" data-act="progNyit" data-id="${e.id}"><i class="progik">${PROG_KAT[e.kategoria]?.[0] || '📅'}</i><b>${esc(e.cim)}</b><span class="tav">${e.allapot === 'jovahagyva' ? '✅' : e.allapot === 'fuggo' ? '⏳' : '✖'}</span><small>${esc(progIdo(e))} · ${e.allapot === 'jovahagyva' ? t('kint van') : e.allapot === 'fuggo' ? t('jóváhagyásra vár') : t('elutasítva')}</small></button></li>`).join('')}</ul>`
    : `<p class="small">${t('Még nem küldtél be programot.')}</p>`;
}

/* ---------- partner-önkiszolgálás (partner_igenyek, partner_kezelok, rpc partner_frissit) ---------- */
let partnerSajat = new Set(), partnerNezve = new Set(), pSzerk = null;
async function partnerSajatBetolt() {
  partnerSajat = new Set();
  if (!user) return;
  const {data} = await sb.from('partner_kezelok').select('jeloles').eq('user_id', user.id);
  (data || []).forEach(x => partnerSajat.add(x.jeloles));
}
// a partner adatlapjának megtekintése (naponta számolva; a kezelő látja)
function partnerMegnez(it) {
  if (!it?.partner || partnerNezve.has(it.id) || partnerSajat.has(it.id)) return;
  partnerNezve.add(it.id); sb.rpc('partner_nezve', {p_jeloles: it.id}).then(() => {}, () => {});
}
function partnerSor(it) {
  if (it.helyi) return '';
  if (user && partnerSajat.has(it.id)) return `<div class="row"><a class="btn" href="partner.html#fiok">⭐ ${t('Adatlap és akciók szerkesztése')}</a></div>`;
  if (!it.partner && ['csaladbarat', 'pelenkazo', 'szoptato', 'jatszoter'].includes(it.tipus)) return `<div class="partnerhivo"><p class="small">🏪 ${t('Ez a te üzleted, intézményed?')}</p><div class="row"><button type="button" class="btn" data-act="pIgeny">⭐ ${t('Legyél Bababarát partner!')}</button><a class="btn" href="partner.html">${t('Részletek')}</a></div></div>`;
  return '';
}
// a partner futó akciói (partner_akciok; az RLS csak a futókat adja vissza, a kezelőnek mindet)
async function helyAkciok(it) {
  if (!it.partner) return;
  const ma = new Date().toLocaleDateString('sv');
  const {data} = await sb.from('partner_akciok').select('*').eq('jeloles', it.id).lte('kezd', ma).order('kezd', {ascending: false}).limit(10);
  const l = (data || []).filter(a => !a.vege || a.vege >= ma);
  const d = $('helyAkcio'); if (!d || sel !== it.id || !l.length) return;
  const nap = x => new Date(x + 'T12:00').toLocaleDateString(nyelv === 'hu' ? 'hu-HU' : nyelv, {month: 'long', day: 'numeric'});
  d.innerHTML = `<h3>🏷️ ${t('Akciók')}</h3>${l.map(a => `<div class="akcio">${a.kep ? `<img src="${esc(SB_URL + '/storage/v1/object/public/tartalom/' + a.kep.split('/').map(encodeURIComponent).join('/'))}" alt="" loading="lazy">` : ''}
    <div><b>${esc(a.cim)}</b>${a.leiras ? `<p>${esc(a.leiras)}</p>` : ''}<small>${a.vege ? t('Lejár:') + ' ' + nap(a.vege) : t('Visszavonásig')}</small></div></div>`).join('')}`;
}
// programok ezen a helyen (partner)
async function helyProgramok(it) {
  if (!it.partner) return;
  const {data} = await sb.from('esemenyek').select('*').eq('jeloles', it.id).eq('allapot', 'jovahagyva').gte('kezd', new Date().toISOString()).order('kezd').limit(5);
  const d = $('helyProg'); if (!d || sel !== it.id || !data?.length) return;
  programok.l = (programok.l || []).filter(x => !data.some(y => y.id === x.id)).concat(data);
  d.innerHTML = `<h3>📅 ${t('Programok itt')}</h3><ul class="list proglista">${data.map(e => `<li><button type="button" data-act="progNyit" data-id="${e.id}"><i class="progik">${PROG_KAT[e.kategoria]?.[0] || '📅'}</i><b>${esc(e.cim)}</b><span></span><small>${esc(progIdo(e))}</small></button></li>`).join('')}</ul>`;
}
function renderPartnerIgeny() {
  const it = items.get(sel); if (!it) { view = 'list'; return render(); }
  panel.innerHTML = `<button type="button" class="back" data-act="pVissza">‹ ${esc(it.nev)}</button><h2>⭐ ${t('Bababarát partner leszek')}</h2>
  <p class="small">${t('A partnerhelyek kiemelt, csillagos tűt kapnak a térképen, saját adatlapot (leírás, nyitvatartás, kedvezmény, logó) és programokat tehetnek közzé a szülőknek. Jóváhagyás után te szerkesztheted.')}</p>
  <label class="f" for="piCeg">${t('Üzlet, intézmény neve')}</label><input type="text" id="piCeg" maxlength="120" value="${esc(it.nev)}">
  <label class="f" for="piKap">${t('Elérhetőség (e-mail vagy telefon)')}</label><input type="text" id="piKap" maxlength="120" value="${esc(user?.email || '')}">
  <label class="f" for="piUz">${t('Üzenet')} <span class="small">(${t('nem kötelező')})</span></label><textarea id="piUz" maxlength="1000" placeholder="${t('pl. Mi vagyunk a kávézó tulajdonosai, van pelenkázónk és babasarkunk.')}"></textarea>
  <p class="msg" id="piMsg"></p>
  <div class="row"><button type="button" class="btn pri" data-act="pIgenyKuld">${t('Igénylés elküldése')}</button></div>`;
}
const PNAPOK = [['Mo', 'Hétfő'], ['Tu', 'Kedd'], ['We', 'Szerda'], ['Th', 'Csütörtök'], ['Fr', 'Péntek'], ['Sa', 'Szombat'], ['Su', 'Vasárnap']];
// OSM opening_hours (napi bontás) ↔ szerkesztő
function nyitvaBont(s) {
  const o = {};
  for (const r of String(s || '').split(';')) {
    const m = /^\s*(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?\s+(\d\d:\d\d)-(\d\d:\d\d)\s*$/.exec(r); if (!m) continue;
    const a = PNAPOK.findIndex(n => n[0] === m[1]), b = m[2] ? PNAPOK.findIndex(n => n[0] === m[2]) : a;
    for (let i = a; i <= b; i++) o[PNAPOK[i][0]] = [m[3], m[4]];
  }
  return o;
}
function nyitvaOsszerak(o) {
  const r = []; let i = 0;
  while (i < 7) {
    const v = o[PNAPOK[i][0]]; if (!v) { i++; continue; }
    let j = i; while (j + 1 < 7 && o[PNAPOK[j + 1][0]] && o[PNAPOK[j + 1][0]].join() === v.join()) j++;
    r.push(PNAPOK[i][0] + (j > i ? '-' + PNAPOK[j][0] : '') + ' ' + v[0] + '-' + v[1]); i = j + 1;
  }
  return r.join('; ');
}
async function partnerSzerkNyit() {
  const it = items.get(sel); if (!it) return;
  const p = it.partner_info || {};
  pSzerk = {id: it.id, leiras: p.leiras || '', kedvezmeny: p.kedvezmeny || '', link: p.link || '', telefon: p.telefon || '', nyitva: nyitvaBont(p.nyitva), logo: p.logo || '', logoBlob: null, logoPrev: '', nezes: null};
  view = 'partnerSzerk'; render(); panel.scrollTop = 0;
  const {data} = await sb.from('partner_megtekintes').select('db, nap').eq('jeloles', it.id).gte('nap', new Date(Date.now() - 30 * 86400e3).toISOString().slice(0, 10));
  if (pSzerk?.id === it.id) { pSzerk.nezes = (data || []).reduce((a, x) => a + x.db, 0); const e = $('pNezes'); if (e) e.textContent = t('{0} megtekintés az elmúlt 30 napban', pSzerk.nezes); }
}
function renderPartnerSzerk() {
  const d = pSzerk, it = d && items.get(d.id); if (!it) { view = 'list'; return render(); }
  const logo = d.logoPrev || (d.logo ? `${SB_URL}/storage/v1/object/public/tartalom/${d.logo.split('/').map(encodeURIComponent).join('/')}` : '');
  panel.innerHTML = `<button type="button" class="back" data-act="pVissza">‹ ${esc(it.nev)}</button><h2>⭐ ${t('Partner-adatlap')}</h2>
  <p class="small" id="pNezes">${d.nezes != null ? t('{0} megtekintés az elmúlt 30 napban', d.nezes) : ''}</p>
  <label class="f" for="psLeir">${t('Bemutatkozás')}</label><textarea id="psLeir" data-p="leiras" maxlength="600" placeholder="${t('pl. Pelenkázó, etetőszék, játszósarok; babakocsival a bejárat akadálymentes.')}">${esc(d.leiras)}</textarea>
  <label class="f" for="psKedv">${t('Kedvezmény a Gördülünk-felhasználóknak')} <span class="small">(${t('nem kötelező')})</span></label><input type="text" id="psKedv" data-p="kedvezmeny" maxlength="200" value="${esc(d.kedvezmeny)}" placeholder="${t('pl. 10% kedvezmény a babás menüből')}">
  <div class="ket"><div><label class="f" for="psLink">${t('Weboldal')}</label><input type="url" id="psLink" data-p="link" maxlength="300" value="${esc(d.link)}" placeholder="https://"></div>
    <div><label class="f" for="psTel">${t('Telefon')}</label><input type="tel" id="psTel" data-p="telefon" maxlength="40" value="${esc(d.telefon)}"></div></div>
  <label class="f">${t('Nyitvatartás')}</label>
  <div class="nyszerk">${PNAPOK.map(([k, n]) => { const v = d.nyitva[k]; return `<div class="nysor"><label><input type="checkbox" data-nyk="${k}"${v ? ' checked' : ''}> ${t(n)}</label>
    <input type="time" data-nyt="${k}" value="${v ? v[0] : '09:00'}"${v ? '' : ' disabled'}><span>–</span><input type="time" data-nyi="${k}" value="${v ? v[1] : '18:00'}"${v ? '' : ' disabled'}></div>`; }).join('')}</div>
  <label class="f">${t('Logó')}</label>
  <div class="row" style="align-items:center">${logo ? `<img src="${esc(logo)}" alt="" class="plogo">` : ''}<label class="btn">🖼️ ${t('Logó feltöltése')}<input type="file" id="psLogo" accept="image/*" hidden></label></div>
  <p class="msg" id="psMsg"></p>
  <div class="row"><button type="button" class="btn pri" data-act="pMent">${t('Mentés')}</button><button type="button" class="btn" data-act="pProgram">📅 ${t('Program hozzáadása')}</button></div>`;
  panel.querySelectorAll('[data-p]').forEach(el => el.addEventListener('input', () => { d[el.dataset.p] = el.value; }));
  panel.querySelector('.nyszerk').addEventListener('change', e => {
    const k = e.target.dataset.nyk || e.target.dataset.nyt || e.target.dataset.nyi; if (!k) return;
    const be = panel.querySelector(`[data-nyk="${k}"]`).checked, tt = panel.querySelector(`[data-nyt="${k}"]`), ii = panel.querySelector(`[data-nyi="${k}"]`);
    tt.disabled = ii.disabled = !be;
    if (be) d.nyitva[k] = [tt.value || '09:00', ii.value || '18:00']; else delete d.nyitva[k];
  });
  $('psLogo').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const k = await kepKicsinyit(f, 400); d.logoBlob = k.blob; d.logoPrev = k.prev; renderPartnerSzerk(); } catch (x) { $('psMsg').textContent = t('Ezt a képet nem tudom megnyitni. Próbálj JPG-t vagy PNG-t.'); }
  });
}
async function partnerMent(b) {
  const d = pSzerk, it = d && items.get(d.id); if (!it) return;
  if (d.link && !/^https?:\/\//.test(d.link)) { $('psMsg').textContent = t('A weboldal címe https://-sel kezdődjön.'); return; }
  b.disabled = true; $('psMsg').innerHTML = `<span class="ok">${t('Mentés…')}</span>`;
  let logo = d.logo;
  if (d.logoBlob) {
    const ut2 = `partner/${d.id}/logo-${Date.now().toString(36)}.jpg`;
    const {error} = await sb.storage.from('tartalom').upload(ut2, d.logoBlob, {contentType: 'image/jpeg', cacheControl: '31536000'});
    if (error) { b.disabled = false; $('psMsg').textContent = hibaSzoveg(error); return; }
    logo = ut2;
  }
  const info = {leiras: d.leiras, kedvezmeny: d.kedvezmeny, link: d.link, telefon: d.telefon, nyitva: nyitvaOsszerak(d.nyitva), logo: logo || null};
  const {error} = await sb.rpc('partner_frissit', {p_jeloles: d.id, p_info: info});
  b.disabled = false;
  if (error) { $('psMsg').textContent = hibaSzoveg(error); return; }
  nyitvaCache.delete(d.id);
  await refreshItem(d.id);
  felugro('⭐ ' + t('Az adatlap frissült.'));
  pSzerk = null; view = 'detail'; render();
}

/* ---------- események ---------- */
panel.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const act = b.dataset.act, it = items.get(sel);
  if (act === 'flt') { flt[b.dataset.s] = !flt[b.dataset.s]; szuroValtozott(); }
  else if (act === 'liftJel') { const it = items.get(sel); if (it && await liftJelez(it, b.dataset.v === '1')) { const d = $('liftDoboz'); if (d) d.outerHTML = liftDoboz(it); } }
  // család
  else if (act === 'csUj' || act === 'csCsatl') {
    b.disabled = true; csaladAdat.hiba = '';
    const r = act === 'csUj' ? await sb.rpc('csalad_letrehoz', {p_nev: $('csNev').value}) : await sb.rpc('csalad_csatlakoz', {p_kod: $('csKod').value});
    b.disabled = false;
    if (r.error) { csaladAdat.hiba = hibaSzoveg(r.error); csaladAdat.kod = $('csKod')?.value || ''; return renderCsalad(); }
    await csaladBetolt(); felugro('👪 ' + (act === 'csUj' ? t('Kész a család! Küldd el a meghívót.') : t('Csatlakoztál a családhoz.'))); renderCsalad();
  }
  else if (act === 'csMegoszt' && csalad) {
    const url = csaladLink(csalad.kod), sz = t('Csatlakozz a családunkhoz a Gördülünkön! Meghívókód: {0}', csalad.kod);
    try { if (navigator.share) { await navigator.share({title: 'Gördülünk', text: sz, url}); return; } } catch (x) { if (x.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(sz + ' ' + url); felugro(t('A meghívó a vágólapra került.')); } catch (x) { felugro(esc(url)); }
  }
  else if (act === 'csSetak') { view = 'setak'; setaLista.mod = 'csalad'; render(); setakBetolt(); }
  else if (act === 'csKilep') {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = t('Biztosan? Kattints újra.'); return; }
    const {error} = await sb.rpc('csalad_kilep'); if (error) { csaladAdat.hiba = hibaSzoveg(error); return renderCsalad(); }
    await csaladBetolt(); renderCsalad();
  }
  else if (act === 'cimCsaladba' && csalad) {
    const c = cimek[+b.dataset.i]; if (!c) return;
    const {error} = await sb.from('csalad_cimek').insert({csalad: csalad.id, fajta: c.fajta, nev: c.nev || null, lat: c.p[0], lng: c.p[1], cim: c.cim || null});
    if (error) return felugro(esc(hibaSzoveg(error)));
    cimek.splice(+b.dataset.i, 1); cimekMent(); await csaladBetolt(); felugro('👪 ' + t('Megosztva a családdal.')); renderCimek();
  }
  else if (act === 'cimCsTorol') { const {error} = await sb.from('csalad_cimek').delete().eq('id', +b.dataset.id); if (error) felugro(esc(hibaSzoveg(error))); await csaladBetolt(); renderCimek(); }
  // offline csomag
  else if (act === 'csomagNyit') { view = 'csomag'; render(); panel.scrollTop = 0; }
  else if (act === 'beallVissza') { view = 'beall'; render(); }
  else if (act === 'csgLetolt') {
    const k = csomagKeret(), c = map.getCenter();
    const nev = ($('csgNev').value.trim() || (await autoNev({t: 'pont', pts: [[c.lat, c.lng]], alap: ''}))).slice(0, 60);
    csomagLetolt(nev, k);
  }
  else if (act === 'csgMutat') { const c = csomagok[+b.dataset.i]; if (c) map.fitBounds([[c.keret[0], c.keret[1]], [c.keret[2], c.keret[3]]]); }
  else if (act === 'csgFrissit') { const c = csomagok[+b.dataset.i]; if (c) csomagLetolt(c.nev, c.keret); }
  else if (act === 'csgTorol') {
    const c = csomagok.splice(+b.dataset.i, 1)[0]; csomagMent();
    if (c) try { const l = (await tar.osszes('jelolesek')).filter(d => d.max_lat >= c.keret[0] && d.min_lat <= c.keret[2] && d.max_lng >= c.keret[1] && d.min_lng <= c.keret[3]).map(d => d.id); if (l.length) await tar.torol('jelolesek', l); } catch (x) {}
    renderCsomag();
  }
  // programok
  else if (act === 'progSzuro') { programok.szuro = b.dataset.v; renderProgramok(); }
  else if (act === 'progKat') { programok.kat = b.dataset.v; renderProgramok(); }
  else if (act === 'progNyit') progNyit(+b.dataset.id);
  else if (act === 'progVissza') { progSel = null; view = 'programok'; render(); if (programok.l === null) programokBetolt(); }
  else if (act === 'progVezet') {
    const e = (programok.l || []).find(x => x.id === progSel); if (!e || e.lat == null) return;
    startUt(e.jeloles && items.get(e.jeloles) ? items.get(e.jeloles) : {id: 'prog:' + e.id, nev: e.hely_nev || e.cim, tipus: 'pont', geom: {type: 'Point', coordinates: [e.lng, e.lat]}});
  }
  else if (act === 'progEmlek') {
    if (!user) { view = 'auth'; render(); renderAuth('be', t('Emlékeztetőt belépés után kérhetsz.')); return; }
    const id = progSel, be = !progEmlek.has(id);
    const {error} = be ? await sb.from('esemeny_emlekeztetok').insert({esemeny: id}) : await sb.from('esemeny_emlekeztetok').delete().eq('esemeny', id).eq('user_id', user.id);
    if (error && !/duplicate/i.test(error.message)) return felugro(esc(hibaSzoveg(error)));
    be ? progEmlek.add(id) : progEmlek.delete(id);
    if (be && !pushBe() && pushTud() && !ANDROID_APP) { felugro(t('Az emlékeztetőhöz engedélyezd az értesítéseket.')); pushKapcsol(true).then(() => { if (view === 'program') renderProgram(); }); }
    renderProgram();
  }
  else if (act === 'progNaptar') { const e = (programok.l || []).find(x => x.id === progSel); if (e) progIcs(e); }
  else if (act === 'progMegoszt') {
    const e = (programok.l || []).find(x => x.id === progSel); if (!e) return;
    const url = location.origin + location.pathname + '?m=program&p=' + e.id, cim = e.cim + ' – ' + progIdo(e);
    try { if (navigator.share) { await navigator.share({title: e.cim, text: cim, url}); return; } } catch (x) { if (x.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); $('progMsg').innerHTML = `<span class="ok">${t('A link a vágólapra került.')}</span>`; } catch (x) { $('progMsg').textContent = url; }
  }
  else if (act === 'progSzerk') progUjNyit((programok.l || []).find(x => x.id === progSel));
  else if (act === 'progTorol') {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = t('Biztosan? Nem vonható vissza. Kattints újra.'); return; }
    const {error} = await sb.from('esemenyek').delete().eq('id', progSel);
    if (error) { $('progMsg').textContent = hibaSzoveg(error); return; }
    programok.l = (programok.l || []).filter(x => x.id !== progSel); progSel = null; view = 'programok'; render();
  }
  else if (act === 'progUjNyit') progUjNyit();
  else if (act === 'progUjMegse') { const id = progUj?.id; progUj = null; if (id) { progSel = id; view = 'program'; } else view = 'programok'; render(); }
  else if (act === 'progSajat') progSajatLista();
  else if (act === 'pgSajatHely' && progUj) { const h = items.get(b.dataset.id); if (h) { progUj.jeloles = h.id; progUj.hely_nev = h.nev; progUj.p = utPont(h); renderProgramUj(); } }
  else if (act === 'pgTerkep' && progUj) { progUj.terkep = !progUj.terkep; render(); }
  else if (act === 'pgHelyKeres' && progUj) {
    const q = (progUj.hely_nev || '').trim(); if (!q) { $('pgMsg').textContent = t('Írd be a helyszín nevét vagy címét.'); return; }
    try {
      const c = map.getCenter();
      const j = await (await fetch('https://photon.komoot.io/api/?limit=5&lang=default&bbox=16.1,45.7,22.95,48.6&lat=' + c.lat.toFixed(3) + '&lon=' + c.lng.toFixed(3) + '&q=' + encodeURIComponent(q))).json();
      progUj.talalat = (j.features || []).filter(f => !f.properties.countrycode || f.properties.countrycode === 'HU');
      if (!progUj.talalat.length) $('pgMsg').textContent = t('Nem találtam ezt a címet: ') + q; else renderProgramUj();
    } catch (x) { $('pgMsg').textContent = t('A keresés most nem elérhető'); }
  }
  else if (act === 'pgTal' && progUj) {
    const f = progUj.talalat[+b.dataset.i]; if (!f) return;
    const c = talCim(f.properties), [lng, lat] = f.geometry.coordinates;
    progUj.p = [lat, lng]; progUj.hely_nev = c.fo + (c.hol ? ', ' + c.hol : ''); progUj.talalat = []; progUj.jeloles = null;
    map.setView([lat, lng], 16); renderProgramUj();
  }
  else if (act === 'pgMent') progMent(b);
  // partner
  else if (act === 'pIgeny') {
    if (!user) { view = 'auth'; render(); renderAuth('be', t('A partner-igényléshez lépj be. Ha még nincs fiókod, regisztrálj, csak egy perc.')); return; }
    view = 'partnerIgeny'; render(); panel.scrollTop = 0;
  }
  else if (act === 'pVissza') { pSzerk = null; view = 'detail'; render(); }
  else if (act === 'pIgenyKuld') {
    const ceg = $('piCeg').value.trim(), kap = $('piKap').value.trim();
    if (ceg.length < 2 || kap.length < 5) { $('piMsg').textContent = t('Add meg a nevet és az elérhetőséget.'); return; }
    b.disabled = true;
    const pit = items.get(sel), alap = {cegnev: ceg, kapcsolat: kap, uzenet: $('piUz').value.trim() || null};
    const {error} = await sb.from('partner_igenyek').insert(pit?.osm
      ? {...alap, osm: pit.osm, osm_nev: (pit.nev || '').slice(0, 120) || null, osm_tipus: pit.tipus, lat: pit.min_lat, lng: pit.min_lng}
      : {...alap, jeloles: sel});
    b.disabled = false;
    if (error) { $('piMsg').textContent = /duplicate|unique/i.test(error.message) ? t('Ezt a helyet már igényelted, hamarosan jelentkezünk.') : hibaSzoveg(error); return; }
    felugro('⭐ ' + t('Köszönjük! Hamarosan jelentkezünk.'), 5000); view = 'detail'; render();
  }
  else if (act === 'pSzerk') partnerSzerkNyit();
  else if (act === 'pMent') partnerMent(b);
  else if (act === 'pProgram') progUjNyit(null, sel || pSzerk?.id);
  else if (act === 'kocsi') { kocsiAllit(b.dataset.v); renderBeall(); }
  else if (act === 'utKocsiNyit' && ut) { ut.kocsiNyit = !ut.kocsiNyit; renderUt(); }
  else if (act === 'utKocsi' && ut) { kocsiAllit(b.dataset.v); ut.kocsiNyit = false; if (ut.start) utTervez(); else renderUt(); }
  else if (act === 'utSetaba' && ut?.ered) setaUjNyit(ut.ered.pts.slice());
  else if (act === 'utCimKedv' && ut) { const c = osszCim()[+b.dataset.i]; if (c) { ut.start = c.p.slice(); ut.startNev = cimNev(c); ut.cimSzoveg = ''; utTervez(); } }
  else if (act === 'cimekNyit') { cimUj = null; view = 'cimek'; render(); panel.scrollTop = 0; }
  else if (act === 'cimUjNyit') { cimUj = {fajta: cimek.some(c => c.fajta === 'Otthon') ? 'Egyéb' : 'Otthon', nev: '', p: null, cim: '', talalat: [], hiba: ''}; renderCimek(); }
  else if (act === 'cimFajta' && cimUj) { cimUj.fajta = b.dataset.v; renderCimek(); }
  else if (act === 'cimTal' && cimUj) { const f = cimUj.talalat[+b.dataset.i]; if (f) { const c = talCim(f.properties), [lng, lat] = f.geometry.coordinates; cimUj.p = [lat, lng]; cimUj.cim = c.fo + (c.hol ? ', ' + c.hol : ''); cimUj.talalat = []; renderCimek(); } }
  else if (act === 'cimHol' && cimUj) {
    const u = cimUj; u.hiba = t('Helymeghatározás…'); renderCimek();
    helyKer(p => { if (u !== cimUj) return; u.p = [+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)]; u.hiba = ''; u.cim = t('Ahol most vagyok');
      autoNev({t: 'pont', pts: [u.p], alap: ''}).then(n => { if (u === cimUj && view === 'cimek') { u.cim = n; renderCimek(); } }); renderCimek(); },
      e => { if (u === cimUj) { u.hiba = helyHiba(e); renderCimek(); } });
  }
  else if (act === 'cimTerkep' && cimUj) { cimUj.terkep = !cimUj.terkep; renderCimek(); }
  else if (act === 'cimMent' && cimUj?.p) {
    const u = cimUj; cimek.push({fajta: u.fajta, nev: u.nev.trim().slice(0, 40), p: u.p, cim: u.cim.slice(0, 120)}); cimekMent(); cimUj = null; renderCimek();
  }
  else if (act === 'cimMegse') { cimUj = null; renderCimek(); }
  else if (act === 'cimTorol') { cimek.splice(+b.dataset.i, 1); cimekMent(); renderCimek(); }
  else if (act === 'cimUt') { const i = +b.dataset.i, c = osszCim()[i]; if (c) { startUt(cimElem(c, i)); } }
  else if (act === 'ajanlo') ajanloNyit();
  else if (act === 'ajVezet') {
    const x = ajanlo.lista.find(k => k.it.id === b.dataset.id); if (!x) return;
    if (!items.has(x.it.id)) items.set(x.it.id, x.it);
    startUt(x.it);
    if (ajanlo.hely && !ajanlo.terkeprol) { ut.start = ajanlo.hely.slice(); ut.startNev = 'a helyedről'; utTervez(); }
  }
  else if (act === 'kozelNyit2') {
    const x = ajanlo.lista.find(k => k.it.id === b.dataset.id); if (!x) return;
    if (!items.has(x.it.id)) items.set(x.it.id, x.it);
    map.setView(ll(x.it.geom.coordinates), 17); open(x.it.id);
  }
  else if (act === 'ajTovabb') { ajanlo.kezd += 3; renderAjanlo(); panel.scrollTop = 0; }
  else if (act === 'ajElolrol') { ajanlo.kezd = 0; renderAjanlo(); panel.scrollTop = 0; }
  else if (act === 'setaMod') { setaLista.mod = b.dataset.v; setakBetolt(); }
  else if (act === 'setaUjNyit') setaUjNyit();
  else if (act === 'setaNyit') setaNyit(b.dataset.id);
  else if (act === 'setakVissza') { setaSel = null; view = 'setak'; render(); setakBetolt(); }
  else if (act === 'setaIndul') {
    const s = setak.get(setaSel); if (!s) return;
    const p = setaPts(s)[0];
    startUt({id: 'seta:' + s.id, nev: t('A séta kezdete: {0}', s.nev), tipus: 'pont', geom: {type: 'Point', coordinates: [p[1], p[0]]}});
  }
  else if (act === 'setaMegoszt') {
    const s = setak.get(setaSel); if (!s) return;
    const url = location.origin + location.pathname + '#s=' + s.id, cim = s.nev + ' – Gördülünk';
    try { if (navigator.share) { await navigator.share({title: cim, text: cim, url}); return; } } catch (x) { if (x.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); $('setaMsg').innerHTML = `<span class="ok">${t('A link a vágólapra került.')}</span>`; } catch (x) { $('setaMsg').textContent = url; }
  }
  else if (act === 'setaTorol') {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = t('Biztosan? Nem vonható vissza. Kattints újra.'); return; }
    const {error} = await sb.from('setak').delete().eq('id', setaSel);
    if (error) { $('setaMsg').textContent = hibaSzoveg(error); return; }
    setak.delete(setaSel); setaSel = null; view = 'setak'; render(); setakBetolt();
  }
  else if (act === 'setaRejt') { const s = setak.get(setaSel); if (!s) return; const {error} = await sb.from('setak').update({rejtett: !s.rejtett}).eq('id', s.id); if (!error) s.rejtett = !s.rejtett; renderSeta(); }
  else if (act === 'setaUjMegse') { const volt = setaUj; setaUj = null; if (volt?.fix && ut?.ered) { view = 'ut'; render(); } else { view = 'setak'; render(); setakBetolt(); } }
  else if (act === 'setaVissza1' && setaUj) { setaUj.wps.pop(); setaUtFrissit(); }
  else if (act === 'setaMent') setaMent(b);
  else if (act === 'riasztNyit') riasztNyit();
  else if (act === 'riasztMutat') { const k = (riaszt.l || []).find(x => String(x.id) === b.dataset.id); if (k) map.fitBounds(L.latLng(k.lat, k.lng).toBounds(k.sugar_m * 2.4)); }
  else if (act === 'riasztTorol') { const {error} = await sb.from('figyelt_kornyekek').delete().eq('id', +b.dataset.id); if (error) riaszt.hiba = hibaSzoveg(error); riasztBetolt(); }
  else if (act === 'riasztSugar') { riaszt.sugar = +b.dataset.v; renderRiaszt(); }
  else if (act === 'riasztMent') {
    const c = map.getCenter(); if (!magyarE([c.lat, c.lng])) { riaszt.hiba = t('Csak Magyarországon belül lehet jelölni.'); return renderRiaszt(); }
    b.disabled = true;
    const nev = riaszt.nev.trim() || (await autoNev({t: 'pont', pts: [[c.lat, c.lng]], alap: t('Környék')})).slice(0, 80);
    const {error} = await sb.from('figyelt_kornyekek').insert({nev, lat: +c.lat.toFixed(5), lng: +c.lng.toFixed(5), sugar_m: riaszt.sugar});
    riaszt.hiba = error ? hibaSzoveg(error) : ''; if (!error) riaszt.nev = '';
    riasztBetolt();
  }
  else if (act === 'idoSzuro') { idoSzuro = idoSzuro === b.dataset.v ? '' : b.dataset.v; szuroValtozott(); }
  else if (act === 'gyorsOk') gyorsMent(+b.dataset.i);
  else if (act === 'gyorsMegse') { gyors = null; draftLayer.clearLayers(); view = sel ? 'detail' : 'list'; render(); }
  else if (act === 'bemutato') bemutatoNyit();
  else if (act === 'nlejar' && draft) { draft.lejarNap = +b.dataset.v; panel.querySelectorAll('[data-act=nlejar]').forEach(x => x.setAttribute('aria-pressed', x === b)); }
  else if (act === 'open') {
    let j = items.get(b.dataset.id);
    if (!j) j = await refreshItem(b.dataset.id);
    if (j) { open(j.id); map.fitBounds([[j.min_lat, j.min_lng], [j.max_lat, j.max_lng]], {maxZoom: 18, padding: [40, 40]}); }
  }
  else if (act === 'nagyit') { nagyLista = !nagyLista; render(); panel.scrollTop = 0; }
  else if (act === 'back') { nagyLista = false; const p = sel; sel = null; view = 'list'; if (p && items.get(p)) drawItem(items.get(p)); render(); }
  else if (act === 'auth') { view = 'auth'; render(); }
  else if (act === 'aMode') renderAuth(b.dataset.m);
  else if (act === 'aKi') { authKi = b.dataset.k; renderAuth(b.dataset.m); }
  else if (act === 'kilep') { await sb.auth.signOut(); view = 'list'; render(); }
  else if (act === 'nevMent') {
    const nev = $('pNev').value.trim();
    if (!nev) { $('aMsg').textContent = t('A név nem lehet üres.'); return; }
    const {error} = await sb.from('profiles').update({nev}).eq('id', user.id);
    if (error) { $('aMsg').textContent = hibaSzoveg(error); return; }
    await loadProfil(); $('aMsg').innerHTML = `<span class="ok">${t('Elmentve.')}</span>`;
  }
  else if (act === 'av') { const p = avKod(avDraft); p[+b.dataset.k] = +b.dataset.v; avDraft = avSzoveg(p); avRajz(); }
  else if (act === 'avVel') { avDraft = avVeletlen(); avRajz(); }
  else if (act === 'avMent' && user) {
    b.disabled = true;
    const {error} = await sb.from('profiles').update({avatar: avDraft}).eq('id', user.id);
    if (error) { avRajz(esc(hibaSzoveg(error))); return; }
    await loadProfil(); avRajz(`<span class="ok">${t('Elmentve.')}</span>`);
    if (nav) navRajz(null);
  }
  else if (act === 'mod') { view = 'mod'; render(); }
  else if (act === 'telefon') { view = 'telefon'; render(); panel.scrollTop = 0; }
  else if (act === 'pwa' && telepito) { telepito.prompt(); telepito = null; }
  else if (act === 'vjTip') { const sz = $('vjSz')?.value || '', em = $('vjEm')?.value || ''; vjTipus = b.dataset.v; renderVissza(); $('vjSz').value = sz; if ($('vjEm')) $('vjEm').value = em; }
  else if (act === 'top') { view = 'top'; render(); panel.scrollTop = 0; }
  else if (act === 'topNap') { topNapok = +b.dataset.v; renderTop(); }
  else if (act === 'vjUj') { vjKuldve = false; renderVissza(); }
  else if (act === 'vjKesz') { b.disabled = true; const {error} = await sb.from('visszajelzesek').update({kesz: true}).eq('id', b.dataset.id); if (!error) b.closest('.box').remove(); }
  else if (act === 'tema') { tema = b.dataset.v; try { localStorage.setItem('gordulo-tema', tema); } catch (x) {} temaAlkalmaz(); render(); }
  else if (act === 'rate' && it && user) {
    const v = +b.dataset.v;
    const {error} = navigator.onLine ? await sb.from('ertekelesek').upsert({jeloles: it.id, szerzo: user.id, csillag: v}) : {error: {message: 'Failed to fetch'}};
    if (error && halozatHiba(error)) { await sorba({tip: 'ert', jeloles: it.id, csillag: v}).catch(() => {}); renderDetail(); }
    else if (!error) { await refreshItem(it.id); renderDetail(); }
  }
  else if (act === 'vote' && it) {
    if (!user) { view = 'auth'; render(); return; }
    const v = b.dataset.v === '1', torles = panel.dataset.myVote === b.dataset.v;
    if (await szavaz(it, v, torles)) renderDetail();
  }
  else if (act === 'com' && it) {
    const sz = $('ctext').value.trim(); if (!sz) { $('ctext').focus(); return; }
    b.disabled = true;
    let foto = null;
    if (comFoto) {
      if (!navigator.onLine) { $('cMsg').textContent = t('Fotót csak internettel tudsz feltölteni. Vedd ki a fotót, vagy próbáld újra később.'); b.disabled = false; return; }
      foto = `${user.id}/h-${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from('fotok').upload(foto, comFoto, {contentType: 'image/jpeg', upsert: false});
      if (up.error) { $('cMsg').textContent = hibaSzoveg(up.error); b.disabled = false; return; }
    }
    const {error} = navigator.onLine ? await sb.from('hozzaszolasok').insert({jeloles: it.id, szoveg: sz, ...(foto ? {foto_ut: foto} : {})}) : {error: {message: 'Failed to fetch'}};
    if (error && foto) sb.storage.from('fotok').remove([foto]).catch(() => {});
    if (error && halozatHiba(error)) {
      try { await sorba({tip: 'hsz', jeloles: it.id, szoveg: sz}); }
      catch (x) { $('cMsg').textContent = t('Net nélkül ebben a böngészőben nem tudom elmenteni.'); b.disabled = false; return; }
      await renderDetail(); panel.scrollTop = panel.scrollHeight; return;
    }
    if (error) { $('cMsg').textContent = hibaSzoveg(error); b.disabled = false; return; }
    comFoto = null; pushKerdes = true;
    await refreshItem(it.id); await renderDetail(); panel.scrollTop = panel.scrollHeight;
  }
  else if (act === 'cfotoTorol') { comFoto = null; $('cprev').innerHTML = ''; const cf = $('cfoto'); if (cf) cf.value = ''; }
  else if (act === 'hszFotoNagy') window.open(b.src, '_blank', 'noopener');
  else if (act === 'hasznos' && user) {
    const on = b.getAttribute('aria-pressed') === 'true'; b.disabled = true;
    const {error} = on ? await sb.from('hasznos').delete().eq('hozzaszolas', b.dataset.id).eq('szerzo', user.id) : await sb.from('hasznos').insert({hozzaszolas: b.dataset.id});
    if (error) { b.disabled = false; b.textContent = hibaSzoveg(error); return; }
    renderDetail();
  }
  else if (act === 'pushIgen') { pushKerdes = false; b.disabled = true; await pushKapcsol(true); if (view === 'detail') renderDetail(); else if (view === 'riaszt') renderRiaszt(); }
  else if (act === 'kvNyit') kerdoivNyit(+b.dataset.id);
  else if (act === 'kvKesobb') { kvJelol(b.dataset.id, Date.now()); const h = $('kerdoivHely'); if (h) h.innerHTML = kerdoivKartya(); }
  else if (act === 'pushNem') { pushKerdes = false; try { localStorage.setItem('gordulo-push-kerdes', String(Date.now())); } catch (x) {} b.closest('.pushkerdes')?.remove(); }
  else if (act === 'mentNyit' && it && user) { const h = $('mentHely'); h.innerHTML = h.innerHTML ? '' : mentBox(it); }
  else if (act === 'ujLista' && it && user) {
    const n = $('ujLista').value.trim(); if (!n) { $('ujLista').focus(); return; }
    const hiba = await mentesValt(it, n, true); $('mentHely').innerHTML = mentBox(it); if (hiba) $('mentHely').insertAdjacentHTML('beforeend', `<p class="msg">${esc(hiba)}</p>`);
  }
  else if (act === 'kozelTip') { kozel.tip = b.dataset.v; if (kozel.hely) kozelBetolt(); renderKozel(); }
  else if (act === 'kozelUjra') kozelKeres();
  else if (act === 'kozelNyit') {
    const x = kozel.lista.find(k => k.it.id === b.dataset.id); if (!x) return;
    if (!items.has(x.it.id)) items.set(x.it.id, x.it);
    map.setView(ll(x.it.geom.coordinates), 17); open(x.it.id);
  }
  else if (act === 'uhTorol') { await uhTorol(); renderBeall(); }
  else if (act === 'tkLetolt') { terkepHiba = ''; const tk = terkepLista.find(x => x.id === b.dataset.id); if (tk) terkepLetolt(tk); }
  else if (act === 'tkTorol') { const tk = terkepLista.find(x => x.id === b.dataset.id); if (tk) terkepTorol(tk); }
  else if (act === 'uhKornyek') {
    if (!navigator.onLine) { b.textContent = t('Ehhez net kell.'); return; }
    const c = map.getCenter();
    uhKell(Uthalo.cellak(c.lat - 0.03, c.lng - 0.045, c.lat + 0.03, c.lng + 0.045));
    renderBeall();
  }
  else if (act === 'megoszt' && it) megoszt(it);
  else if (act === 'szerk' && it && !it.osm && !it.helyi) szerkeszt(it);
  else if (act === 'fotoTorol' && draft) { draft.fotoTorol = b.checked; if (b.checked) { draft.blob = null; draft.prev = ''; $('prev').innerHTML = ''; } }
  else if (act === 'sajatNyit') {
    const id = b.dataset.id; let it = items.get(id) || await refreshItem(id);
    if (!it) return;
    if (it.tipus === 'szakasz') map.fitBounds(L.latLngBounds(it.geom.coordinates.map(ll)), {maxZoom: 17}); else map.setView(ll(it.geom.coordinates), 17);
    open(id);
  }
  else if (act === 'osmErt' && it?.osm) {
    // saját jelölés az OSM-hely alapján: típus, hely, név és a mi címkéink előre kitöltve
    const d = ujDraft(); d.t = it.tipus; d.pts = [ll(it.geom.coordinates)]; d.name = it.nev || ''; d.tags = it.cimkek.filter(c => HELYEK[it.tipus].tags.includes(c));
    draft = d; startNew();
  }
  else if (act === 'helyiTorol' && it?.helyi) {
    await tar.torol('sor', +it.id.slice(6)).catch(() => {});
    sel = null; view = 'list'; await sorOlvas(); render();
  }
  else if (act === 'comDel') {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = t('Biztosan törlöd? Kattints újra.'); return; }
    const {data: hz} = await sb.from('hozzaszolasok').delete().eq('id', b.dataset.id).select('foto_ut').maybeSingle();
    if (hz?.foto_ut) sb.storage.from('fotok').remove([hz.foto_ut]).catch(() => {});
    await refreshItem(sel); renderDetail();
  }
  else if (act === 'utnyit' && it) startUt(it);
  else if (act === 'utMod' && ut) { ut.mod = b.dataset.m; try { localStorage.setItem('gordulo-utmod', ut.mod); } catch (e) {} utModMentett = ut.mod; if (ut.start) utTervez(); else renderUt(); }
  else if (act === 'utHol' && ut) utSajatHely();
  else if (act === 'navIndit') navIndit();
  else if (act === 'utKijel' && ut) { ut.valaszt = true; ut.hiba = ''; render(); }
  else if (act === 'utNezet') utNezet(b.dataset.n);
  else if (act === 'tomegValaszt' && ut?.tomeg?.opciok) {
    const i = +b.dataset.i, tm = ut.tomeg;
    tm.valasztott = tm.valasztott === i ? -1 : i;
    if (tm.valasztott < 0) { tomegLayer.clearLayers(); utLayer.eachLayer(x => x.setStyle?.({opacity: .9})); } else tomegRajz(tm.opciok[i]);
    renderUt();
  }
  else if (act === 'utTorol') { utLayer.clearLayers(); tomegLayer.clearLayers(); if (ut) { ut.ered = null; ut.start = null; ut.startNev = ''; } render(); }
  else if (act === 'utVissza') utZar(true);
  else if (act === 'report' && it) repForm('j', it.id);
  else if (act === 'comRep') repForm('h', b.dataset.id);
  else if (act === 'repSend') {
    const ok = $('repOk').value.trim(); if (!ok) { $('repOk').focus(); return; }
    const row = b.dataset.k === 'h' ? {hozzaszolas: b.dataset.id, ok} : {jeloles: b.dataset.id, ok};
    const {error} = await sb.from('jelentesek').insert(row);
    $('repBox').innerHTML = error ? `<p class="msg">${esc(hibaSzoveg(error))}</p>` : `<p class="box ok">${t('Köszönjük, a moderátor megnézi.')}</p>`;
  }
  else if (act === 'del' && it) {
    if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = t('Biztosan? Nem vonható vissza. Kattints újra.'); return; }
    const {error} = await sb.from('jelolesek').delete().eq('id', it.id);
    if (error) { $('repBox').innerHTML = `<p class="msg">${esc(hibaSzoveg(error))}</p>`; return; }
    if (it.foto_ut) await sb.storage.from('fotok').remove([it.foto_ut]);
    const l = layers.get(it.id); if (l) featLayer.removeLayer(l);
    items.delete(it.id); layers.delete(it.id); sel = null; view = 'list'; render();
  }
  else if (act === 'hide' && it) { await sb.from('jelolesek').update({rejtett: !it.rejtett}).eq('id', it.id); await refreshItem(it.id); renderDetail(); }
  else if (act === 'modHide') {
    await sb.from(b.dataset.k === 'h' ? 'hozzaszolasok' : 'jelolesek').update({rejtett: true}).eq('id', b.dataset.id);
    await sb.from('jelentesek').update({lezarva: true}).eq('id', b.dataset.r); load(); renderMod();
  }
  else if (act === 'modClose') { await sb.from('jelentesek').update({lezarva: true}).eq('id', b.dataset.r); renderMod(); }
  else if (act === 'nt') {
    const pontbol = draft.t !== 'szakasz' && b.dataset.t !== 'szakasz';   // pont ↔ játszótér: a hely maradhat
    draft.t = b.dataset.t; if (!pontbol) draft.pts = []; draft.wps = [];
    const ok = HELYEK[draft.t]?.tags || TAGS; draft.tags = draft.tags.filter(c => ok.includes(c)); draft.utHiba = ''; utSeq++; draft.keres = false; renderNew(); }
  else if (act === 'kovet') { draft.koveti = b.checked; frissitUt(); }
  else if (act === 'igazit' && it) {
    let wps = it.geom.coordinates.map(ll);
    if (wps.length > 25) { const k = Math.ceil(wps.length / 25); wps = wps.filter((p, i) => i % k === 0 || i === wps.length - 1); }
    b.disabled = true; b.textContent = t('Útvonal keresése…');
    try {
      const pts = egyszerusit(await utvonal(wps));
      const {error} = await sb.from('jelolesek').update({geom: {type: 'LineString', coordinates: pts.map(p => [p[1], p[0]])}}).eq('id', it.id);
      if (error) throw error;
      await refreshItem(it.id); renderDetail();
    } catch (err) { b.disabled = false; b.textContent = t('Igazítás az úthoz'); $('repBox').innerHTML = `<p class="msg">${esc(/útvonal|fetch/i.test(String(err)) ? t('Az útvonaltervező most nem érhető el, próbáld később.') : hibaSzoveg(err))}</p>`; }
  }
  else if (act === 'nst') { draft.st = b.dataset.s; panel.querySelectorAll('[data-act=nst]').forEach(x => x.setAttribute('aria-pressed', x === b)); drawDraft(); }
  else if (act === 'tag') { const c = b.dataset.t, i = draft.tags.indexOf(c); if (i < 0) draft.tags.push(c); else draft.tags.splice(i, 1); b.setAttribute('aria-pressed', i < 0);
    if (draft.t === 'akadaly' && !draft.lejarNap && !draft.szerk) panel.querySelectorAll('[data-act=nlejar]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.v === akadalyNap(draft.tags))); }
  else if (act === 'undo') { if (draft.t === 'szakasz') { draft.wps.pop(); frissitUt(); } else { draft.pts.pop(); upNew(); } }
  else if (act === 'cancel') { const sz = draft?.szerk; draft = null; draftLayer.clearLayers(); if (sz) sel = sz; view = sel ? 'detail' : 'list'; render(); }
  else if (act === 'save' && draft && user) saveNew();
});

function render() {
  hashFrissit();
  const adding = view === 'new' || view === 'gyors' || (view === 'setaUj' && !setaUj?.fix) || (view === 'programUj' && !!progUj?.terkep);
  if (view !== 'gyors') gyors = null;
  $('hint').classList.toggle('on', adding);
  $('map').classList.toggle('add', adding);
  $('szurosav').hidden = adding;
  $('ujBtn').disabled = adding;
  if (!adding) draftLayer.clearLayers();
  // telefonon: lista = kis doboz a térkép szélén; minden más (és a kinagyított lista) = nagy lap
  // útvonalnál a térkép látsszon: kijelöléskor és a kész útvonalnál a panel kicsi marad
  const utKicsi = view === 'ut' && ut && (ut.valaszt || ut.ered);
  panel.classList.toggle('nagy', view !== 'list' || nagyLista);
  panel.classList.toggle('utkicsi', !!utKicsi);
  panel.classList.toggle('uj', adding);
  // oldalra csukás: csak a lista csukható be; ha valami megnyílik (részletek, új jelölés), a panel előjön
  const rejt = csukva && view === 'list' && !nagyLista;
  const fo = document.querySelector('main'), volt = fo.classList.contains('csukva');
  fo.classList.toggle('csukva', rejt);
  fo.classList.toggle('lapnyitva', view !== 'list' || nagyLista);
  const ob = $('oldalBtn');
  ob.textContent = rejt ? '◂ ' + t('Jelölések') : '▸';
  ob.title = rejt ? t('Jelöléslista megnyitása') : t('Jelöléslista becsukása oldalra');
  ob.setAttribute('aria-label', ob.title);
  ob.setAttribute('aria-expanded', String(!rejt));
  if (volt !== rejt) setTimeout(() => map.invalidateSize(), 0);
  if (view === 'list') renderList();
  else if (view === 'detail') renderDetail();
  else if (view === 'new') renderNew();
  else if (view === 'auth') renderAuth();
  else if (view === 'mod') renderMod();
  else if (view === 'telefon') renderTelefon();
  else if (view === 'ut') renderUt();
  else if (view === 'beall') renderBeall();
  else if (view === 'vissza') renderVissza();
  else if (view === 'top') renderTop();
  else if (view === 'kozel') renderKozel();
  else if (view === 'gyors') renderGyors();
  else if (view === 'cimek') renderCimek();
  else if (view === 'ajanlo') renderAjanlo();
  else if (view === 'setak') renderSetak();
  else if (view === 'seta') renderSeta();
  else if (view === 'setaUj') renderSetaUj();
  else if (view === 'riaszt') renderRiaszt();
  else if (view === 'kerdoiv') renderKerdoiv();
  else if (view === 'csalad') renderCsalad();
  else if (view === 'csomag') renderCsomag();
  else if (view === 'programok') renderProgramok();
  else if (view === 'program') renderProgram();
  else if (view === 'programUj') renderProgramUj();
  else if (view === 'progSajat') progSajatLista();
  else if (view === 'partnerIgeny') renderPartnerIgeny();
  else if (view === 'partnerSzerk') renderPartnerSzerk();
  if (view !== 'programok' && view !== 'program') progLayer.clearLayers();
  if (view !== 'programUj' && progUj) progUj.terkep = false;
  if (view !== 'seta' && view !== 'setaUj') setaLayer.clearLayers();
  if (view !== 'riaszt') riasztLayer.clearLayers();
  if (view !== 'cimek' && cimUj) cimUj.terkep = false;
  szurosavRajz();
}

/* ---------- menü (☰, mint a Waze-ben) ---------- */
function menuNyit(nyit) {
  $('menu').hidden = !nyit; $('menuHatter').hidden = !nyit;
  $('menuBtn').setAttribute('aria-expanded', String(nyit));
  document.body.classList.toggle('menunyitva', nyit);
  if (nyit) setTimeout(() => $('menuZar').focus(), 0);
}
$('menuBtn').addEventListener('click', () => menuNyit($('menu').hidden));
$('menuZar').addEventListener('click', () => menuNyit(false));
$('menuHatter').addEventListener('click', () => menuNyit(false));
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { menuNyit(false); $('menuBtn').focus(); } });
// bármelyik menüpont után a menü becsukódik (a nyelvválasztó után nyitva marad)
$('menu').addEventListener('click', e => { if (e.target.closest('.menupont')) menuNyit(false); });
$('menuLista').addEventListener('click', () => {
  if (nav) return;
  const p = sel; sel = null; view = 'list'; csukva = false; nagyLista = matchMedia('(max-width:760px)').matches;
  if (p && items.get(p)) drawItem(items.get(p));
  render(); panel.scrollTop = 0;
});
$('menuTelefon').addEventListener('click', () => { view = 'telefon'; render(); panel.scrollTop = 0; });
// a Bolt menüpont csak akkor látszik, ha van megjelent termék
sb.from('termekek').select('id', {count: 'exact', head: true}).eq('megjelent', true)
  .then(({count}) => { if (count) $('menuBolt').hidden = false; }, () => {});
$('menuBeall').addEventListener('click', () => { view = 'beall'; render(); panel.scrollTop = 0; });
$('menuTop').addEventListener('click', () => { view = 'top'; render(); panel.scrollTop = 0; });
$('menuGyors').addEventListener('click', () => { if (!nav) gyorsNyit(); });
$('menuAjanlo').addEventListener('click', () => { if (!nav) ajanloNyit(); });
$('menuSetak').addEventListener('click', () => { if (nav) return; view = 'setak'; render(); panel.scrollTop = 0; setakBetolt(); });
$('menuHaza').addEventListener('click', () => { if (!nav) hazaUt(); });
$('menuRiaszt').addEventListener('click', () => { if (!nav) riasztNyit(); });
$('menuProgram').addEventListener('click', () => { if (!nav) programokNyit(); });
$('menuCsalad').addEventListener('click', () => { if (!nav) csaladNyit(); });
$('menuKozel').addEventListener('click', () => { view = 'kozel'; kozel.lista = []; render(); panel.scrollTop = 0; kozelKeres(); });
$('menuVissza').addEventListener('click', () => { view = 'vissza'; vjKuldve = false; render(); panel.scrollTop = 0; });

$('oldalBtn').addEventListener('click', () => {
  csukva = !document.querySelector('main').classList.contains('csukva');
  try { localStorage.setItem('gordulo-csukva', csukva ? '1' : '0'); } catch (e) {}
  render();
});

// telefonon az alsó lap húzható: felfelé kinyílik, lefelé becsukódik (a részleteknél vissza a listához)
let huzas = null;
panel.addEventListener('touchstart', e => {
  if (!matchMedia('(max-width:760px)').matches || e.touches.length !== 1) { huzas = null; return; }
  const y = e.touches[0].clientY, top = panel.getBoundingClientRect().top;
  huzas = y - top < 56 || panel.scrollTop <= 0 ? {y, felul: y - top < 56, scroll: panel.scrollTop} : null;
}, {passive: true});
panel.addEventListener('touchend', e => {
  if (!huzas) return;
  const dy = e.changedTouches[0].clientY - huzas.y, h = huzas; huzas = null;
  if (dy < -40 && view === 'list' && !nagyLista) { nagyLista = true; render(); panel.scrollTop = 0; }
  else if (dy > 60 && (h.felul || h.scroll <= 0)) {
    if (view === 'list' && nagyLista) { nagyLista = false; render(); }
    else if (h.felul && ['detail', 'kozel', 'top', 'telefon', 'beall', 'vissza', 'auth'].includes(view)) { nagyLista = false; const p = sel; sel = null; view = 'list'; if (p && items.get(p)) drawItem(items.get(p)); render(); }
  }
}, {passive: true});
// telefonon az alsó lap (panel) magassága: a térkép forrásmegjelölése e fölé kerül (stilus.css: --lap)
function lapMeret() {
  const mw = document.querySelector('.mapw').getBoundingClientRect(), r = panel.getBoundingClientRect();
  const lap = matchMedia('(max-width:760px)').matches && r.height && Math.abs(r.bottom - mw.bottom) < 6 ? Math.max(0, Math.round(mw.bottom - r.top)) : 0;
  document.documentElement.style.setProperty('--lap', lap + 'px');
}
if ('ResizeObserver' in window) new ResizeObserver(lapMeret).observe(panel);
addEventListener('resize', lapMeret);

/* indulás */
(async () => {
  const {data} = await sb.auth.getSession();
  user = data.session?.user || null;
  await loadProfil();
  await sorOlvas();
  render(); load(); uhNezet(); idoBetolt();
  hashMegnyit();
  terkepAllapot();
  let bemutatva = true; try { bemutatva = !!localStorage.getItem('gordulo-bemutato'); } catch (e) {}
  if (!inditoKezel() && !bemutatva && !/^#[jos]=/.test(location.hash)) bemutatoNyit();
})();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
