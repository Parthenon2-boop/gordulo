// GĂ¶rdĂĽlĹ‘ service worker: az alkalmazĂˇs vĂˇzĂˇt tĂˇrolja, hogy telepĂ­thetĹ‘ legyen Ă©s gyorsan induljon.
// A tĂ©rkĂ©pcsempĂ©ket Ă©s az adatbĂˇzist nem tĂˇrolja: azok mindig frissen jĂ¶nnek a hĂˇlĂłzatrĂłl.
const CACHE = 'gordulo-v10';
const SHELL = ['./', 'index.html', 'stilus.css', 'app.js', 'manifest.webmanifest', 'ikon.svg', 'ikon-192.png', 'ikon-512.png', 'adatvedelem.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // hĂˇlĂłzat elĹ‘szĂ¶r, ha nincs net: a tĂˇrolt vĂˇltozat
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
