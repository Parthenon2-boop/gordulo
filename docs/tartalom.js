/* Gördülünk – hírek, bolt és admin közös része.
   A szöveg egyszerű jelölésekkel íródik (nem HTML, így nem lehet bele kártékony kódot tenni):
   # Cím, ## Alcím, **félkövér**, *dőlt*, [szöveg](https://link), ![képaláírás](kép-url), - felsorolás, 1. számozott, > idézet */
const T_SB_URL = 'https://snjrccztjdadjmpodhpc.supabase.co';
const T_SB_KEY = 'sb_publishable_cusqYposASgZL4IPe3WGTA_8GXkJhqq'; // nyilvános kulcs, a böngészőbe való
// tKeepalive: az admin oldal bezárásakor a függő törlések akkor is lefussanak (keepalive)
const tsb = supabase.createClient(T_SB_URL, T_SB_KEY, {global: {fetch: (u, o) => fetch(u, window.tKeepalive ? {...o, keepalive: true} : o)}});   // ugyanaz a munkamenet, mint a térképen (ugyanaz a domain)

const tEsc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const kepUrl = p => !p ? '' : /^https?:\/\//.test(p) ? p : tsb.storage.from('tartalom').getPublicUrl(p).data.publicUrl;
const datum = d => d ? new Date(d).toLocaleDateString('hu-HU', {year: 'numeric', month: 'long', day: 'numeric'}) : '';
const forint = n => n == null ? '' : new Intl.NumberFormat('hu-HU').format(n) + ' Ft';

// csak biztonságos link: http(s), mailto, vagy az oldalon belüli út
const joLink = u => /^(https?:\/\/|mailto:|\.?\/|#|[a-z0-9-]+\.html)/i.test(u) && !/^\s*javascript:/i.test(u);

function soron(s) {
  s = tEsc(s);
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, a, u) => joLink(u) || !/:/.test(u)
    ? `<figure><img src="${tEsc(kepUrl(u))}" alt="${a}" loading="lazy">${a ? `<figcaption>${a}</figcaption>` : ''}</figure>` : m);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, a, u) => joLink(u)
    ? `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${a}</a>` : a);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}

function jelolo(szoveg) {
  const sorok = String(szoveg || '').replace(/\r/g, '').split('\n');
  const ki = []; let bek = [], lista = null;
  const zarBek = () => { if (bek.length) { ki.push('<p>' + bek.map(soron).join('<br>') + '</p>'); bek = []; } };
  const zarLista = () => { if (lista) { ki.push(`<${lista.t}>${lista.e.map(x => '<li>' + soron(x) + '</li>').join('')}</${lista.t}>`); lista = null; } };
  for (const sor of sorok) {
    let m;
    if (!sor.trim()) { zarBek(); zarLista(); continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(sor))) { zarBek(); zarLista(); const h = m[1].length + 1; ki.push(`<h${h}>${soron(m[2])}</h${h}>`); continue; }
    if ((m = /^\s*[-*]\s+(.*)$/.exec(sor)) || (m = /^\s*\d+[.)]\s+(.*)$/.exec(sor))) {
      const t = /^\s*\d/.test(sor) ? 'ol' : 'ul';
      zarBek(); if (lista && lista.t !== t) zarLista();
      (lista ||= {t, e: []}).e.push(m[1]); continue;
    }
    if ((m = /^>\s?(.*)$/.exec(sor))) { zarBek(); zarLista(); ki.push(`<blockquote>${soron(m[1])}</blockquote>`); continue; }
    if (/^\s*!\[[^\]]*\]\([^)]+\)\s*$/.test(sor)) { zarBek(); zarLista(); ki.push(soron(sor.trim())); continue; }
    zarLista(); bek.push(sor);
  }
  zarBek(); zarLista();
  return ki.join('\n');
}

// ékezetes címből URL-barát azonosító: „Új játszótér Óbudán” -> uj-jatszoter-obudan
const slugbol = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 100).replace(/-+$/, '');
