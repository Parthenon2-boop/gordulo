// Gördülünk service worker: offline is elindul.
// - az alkalmazás váza (saját fájlok + helyben tárolt Leaflet, Supabase, betűtípus): hálózat először, net nélkül a tárolt változat
// - térképcsempék: amit már megnéztél, eltesszük (legfeljebb CSEMPE_MAX darabot); 7 napnál frissebbet a tárolóból adunk,
//   régebbit a hálózatról frissítjük, net nélkül a régit adjuk. Előre letölteni az OSM csempeszerver szabályai miatt nem szabad.
// - feltöltött fotók: amit már megnéztél, eltesszük (legfeljebb FOTO_MAX darabot)
// - az adatbázist nem itt, hanem az app.js tárolja (IndexedDB)
const CACHE = 'gordulo-v46';
const CSEMPE = 'gordulo-csempek', FOTO = 'gordulo-fotok', TERKEP = 'gordulo-terkep';   // TERKEP: a letöltött offline térképek (app.js tölti le)
const CSEMPE_MAX = 4000, FOTO_MAX = 1500, CSEMPE_FRISS = 7 * 86400e3;
const SHELL = ['./', 'index.html', 'stilus.css', 'app.js', 'nyelv.js', 'avatar.js', 'hatar.js', 'uthalo.js', 'tomeg.js', 'bkk/halozat.json', 'manifest.webmanifest', 'ikon.svg', 'ikon-192.png', 'ikon-512.png', 'adatvedelem.html',
  'lib/leaflet/leaflet.js', 'lib/leaflet/leaflet.css', 'lib/leaflet/images/layers.png', 'lib/leaflet/images/layers-2x.png', 'lib/leaflet/images/marker-icon.png', 'lib/leaflet/images/marker-icon-2x.png', 'lib/leaflet/images/marker-shadow.png',
  'lib/supabase.js', 'lib/protomaps-leaflet.js', 'osm/helyek.json', 'lib/betu/nunito.css', 'lib/betu/nunito-latin.woff2', 'lib/betu/nunito-latin-ext.woff2'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  const marad = [CACHE, CSEMPE, FOTO, TERKEP];
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => !marad.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// a legrégebben eltett elemek törlése, ha túl sok van (a kulcsok sorrendje = a betevés sorrendje)
const nyesesek = {};
function nyes(nev, max) {
  if (nyesesek[nev]) return;
  nyesesek[nev] = caches.open(nev).then(async c => {
    const k = await c.keys();
    if (k.length > max) await Promise.all(k.slice(0, k.length - max + Math.round(max / 10)).map(r => c.delete(r)));
  }).catch(() => {}).finally(() => { nyesesek[nev] = null; });
}
let betett = 0;
async function eltesz(nev, max, req, r) {
  if (!r || !r.ok) return;
  const fej = new Headers(r.headers); fej.set('x-mentve', String(Date.now()));
  const masolat = new Response(await r.clone().blob(), {status: r.status, statusText: r.statusText, headers: fej});
  const c = await caches.open(nev);
  await c.delete(req);              // újra a sor végére kerüljön (frissen használt)
  await c.put(req, masolat);
  if (++betett % 50 === 0) nyes(nev, max);
}

async function csempe(e) {
  const req = e.request, c = await caches.open(CSEMPE), regi = await c.match(req);
  if (regi && Date.now() - +(regi.headers.get('x-mentve') || 0) < CSEMPE_FRISS) return regi;
  try {
    const r = await fetch(req);
    if (r.ok) e.waitUntil(eltesz(CSEMPE, CSEMPE_MAX, req, r.clone()));
    return r.ok || !regi ? r : regi;
  } catch (err) {
    if (regi) return regi;
    throw err;
  }
}
async function foto(e) {
  const req = e.request, c = await caches.open(FOTO), regi = await c.match(req);
  if (regi) return regi;                    // a feltöltött fotó nem változik (új fotó = új fájlnév)
  const r = await fetch(req);
  if (r.ok) e.waitUntil(eltesz(FOTO, FOTO_MAX, req, r.clone()));
  return r;
}

// letöltött offline térkép (PMTiles): a térképkönyvtár darabokat kér belőle (Range), ezeket a tárolt fájlból vágjuk ki
const tBlob = {};
async function pmtiles(e) {
  const kulcs = e.request.url.split('?')[0];
  let blob = tBlob[kulcs];
  if (!blob) {
    const m = await (await caches.open(TERKEP)).match(kulcs);
    if (!m) return fetch(e.request);
    blob = tBlob[kulcs] = await m.blob();
  }
  const r = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get('range') || '');
  if (!r) return new Response(blob, {headers: {'Content-Type': 'application/octet-stream', 'Content-Length': String(blob.size), 'Accept-Ranges': 'bytes'}});
  const a = +r[1], b = Math.min(r[2] ? +r[2] : blob.size - 1, blob.size - 1);
  return new Response(blob.slice(a, b + 1), {status: 206, headers: {'Content-Type': 'application/octet-stream', 'Content-Range': `bytes ${a}-${b}/${blob.size}`, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes'}});
}
// az app szól, ha egy térképet letöltött vagy törölt (a memóriában tartott példány érvénytelen)
self.addEventListener('message', e => { if (e.data && e.data.terkep) for (const k in tBlob) delete tBlob[k]; });

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin && /\/terkep\/[^/]+\.pmtiles$/.test(u.pathname)) return e.respondWith(pmtiles(e));
  if (u.hostname === 'tile.openstreetmap.org') return e.respondWith(csempe(e));
  if (u.hostname.endsWith('.supabase.co') && u.pathname.startsWith('/storage/v1/object/public/fotok/')) return e.respondWith(foto(e));
  if (u.origin !== location.origin) return;
  // hálózat először, ha nincs net: a tárolt változat (a ?v=… nélkül is megtalálja)
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});

// push-értesítés: új hozzászólás vagy „Már nem így van” a saját jelölésednél (supabase/functions/ertesit),
// vagy az admin körlevele (supabase/functions/korlevel, url-lel)
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.cim || 'Gördülünk', {body: d.szoveg || '', icon: 'ikon-192.png', badge: 'ikon-192.png',
    tag: d.tag || (d.jeloles ? 'j-' + d.jeloles : undefined), data: {url: d.url || (d.jeloles ? './#j=' + d.jeloles : './')}}));
});
// értesítésre koppintva (telefonon vagy az órán) visszahozza az oldalt; a push-értesítésnél a jelölést nyitja meg
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data && e.notification.data.url;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(async l => {
    if (!l.length) return self.clients.openWindow(url || './');
    if (url) { try { await l[0].navigate(new URL(url, self.registration.scope).href); } catch (x) {} }
    return l[0].focus();
  }));
});
