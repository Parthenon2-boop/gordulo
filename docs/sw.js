// Gördülünk service worker: az alkalmazás vázát tárolja, hogy telepíthető legyen és gyorsan induljon.
// A térképcsempéket és az adatbázist nem tárolja: azok mindig frissen jönnek a hálózatról.
const CACHE = 'gordulo-v25';
const SHELL = ['./', 'index.html', 'stilus.css', 'app.js', 'nyelv.js', 'avatar.js', 'hatar.js', 'manifest.webmanifest', 'ikon.svg', 'ikon-192.png', 'ikon-512.png', 'adatvedelem.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // hálózat először, ha nincs net: a tárolt változat
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});

// a navigációs értesítésre (telefonon vagy az órán) koppintva visszahozza az oldalt
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});