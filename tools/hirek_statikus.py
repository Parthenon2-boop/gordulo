"""Gördülünk – a megjelent hírekből kész HTML-oldalak (docs/hirek/<slug>.html) a Google-nek és a megosztásnak.

A hirek.html a böngészőben tölti be a híreket, ezt a keresők és a Facebook/Messenger-előnézet nem látja jól.
Ez a szkript a nyilvános adatbázisból (csak a megjelent, már nem időzített hírek) minden hírhez statikus oldalt ír
Open Graph-adatokkal (cím, összefoglaló, borítókép), és frissíti a sitemap.xml hírek-részét.
Futtatja: .github/workflows/hirek-statikus.yml (óránként). Kézzel: python tools/hirek_statikus.py
"""
import html
import json
import os
import re
import sys
import urllib.parse
import urllib.request

SB_URL = 'https://snjrccztjdadjmpodhpc.supabase.co'
SB_KEY = 'sb_publishable_cusqYposASgZL4IPe3WGTA_8GXkJhqq'  # nyilvános kulcs
GYOKER = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs')
MAPPA = os.path.join(GYOKER, 'hirek')
OLDAL = 'https://gordulunk.hu'


def letolt():
    url = SB_URL + '/rest/v1/bejegyzesek?select=cim,slug,kivonat,szoveg,borito,megjelenes,frissitve,forditasok&megjelent=eq.true&order=megjelenes.desc'
    req = urllib.request.Request(url, headers={'apikey': SB_KEY, 'User-Agent': 'gordulo-hirek'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode('utf-8'))


def kep_url(p):
    if not p:
        return ''
    if re.match(r'^https?://', p):
        return p
    return SB_URL + '/storage/v1/object/public/tartalom/' + '/'.join(urllib.parse.quote(x) for x in p.split('/'))


# ---- a docs/tartalom.js jelolo() függvényének megfelelője (HTML-mentes jelölőnyelv) ----
def jo_link(u):
    return re.match(r'^(https?://|mailto:|\.?/|#|[a-z0-9-]+\.html)', u, re.I) and not re.match(r'^\s*javascript:', u, re.I)


def soron(s):
    s = html.escape(s, quote=True).replace('&#x27;', '&#39;')

    def kep(m):
        a, u = m.group(1), html.unescape(m.group(2))
        if jo_link(u) or ':' not in u:
            fc = f'<figcaption>{a}</figcaption>' if a else ''
            return f'<figure><img src="{html.escape(kep_url(u), quote=True)}" alt="{a}" loading="lazy">{fc}</figure>'
        return m.group(0)
    s = re.sub(r'!\[([^\]]*)\]\(([^)\s]+)\)', kep, s)

    def link(m):
        a, u = m.group(1), html.unescape(m.group(2))
        if not jo_link(u):
            return a
        # a statikus oldal a /hirek/ mappában van: az oldalon belüli relatív linkek egy szinttel feljebb mutatnak
        if not re.match(r'^(https?:|mailto:|#|/)', u):
            u = '../' + u.lstrip('./')
        kulso = ' target="_blank" rel="noopener"' if u.startswith('http') else ''
        return f'<a href="{html.escape(u, quote=True)}"{kulso}>{a}</a>'
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(^|[^*])\*([^*\s][^*]*)\*', r'\1<em>\2</em>', s)
    return s


def jelolo(szoveg):
    ki, bek, lista = [], [], None

    def zar_bek():
        nonlocal bek
        if bek:
            ki.append('<p>' + '<br>'.join(soron(x) for x in bek) + '</p>')
            bek = []

    def zar_lista():
        nonlocal lista
        if lista:
            ki.append(f'<{lista[0]}>' + ''.join('<li>' + soron(x) + '</li>' for x in lista[1]) + f'</{lista[0]}>')
            lista = None

    for sor in (szoveg or '').replace('\r', '').split('\n'):
        if not sor.strip():
            zar_bek(); zar_lista(); continue
        m = re.match(r'^(#{1,3})\s+(.*)$', sor)
        if m:
            zar_bek(); zar_lista(); h = len(m.group(1)) + 1
            ki.append(f'<h{h}>{soron(m.group(2))}</h{h}>'); continue
        m = re.match(r'^\s*[-*]\s+(.*)$', sor) or re.match(r'^\s*\d+[.)]\s+(.*)$', sor)
        if m:
            t = 'ol' if re.match(r'^\s*\d', sor) else 'ul'
            zar_bek()
            if lista and lista[0] != t:
                zar_lista()
            if not lista:
                lista = (t, [])
            lista[1].append(m.group(1)); continue
        m = re.match(r'^>\s?(.*)$', sor)
        if m:
            zar_bek(); zar_lista(); ki.append(f'<blockquote>{soron(m.group(1))}</blockquote>'); continue
        if re.match(r'^\s*!\[[^\]]*\]\([^)]+\)\s*$', sor):
            zar_bek(); zar_lista(); ki.append(soron(sor.strip())); continue
        zar_lista(); bek.append(sor)
    zar_bek(); zar_lista()
    return '\n'.join(ki)


HONAP = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december']


def datum(d):
    if not d:
        return ''
    y, mo, nap = d[:10].split('-')
    return f'{y}. {HONAP[int(mo) - 1]} {int(nap)}.'


def oldal(b):
    e = lambda s: html.escape(s or '', quote=True)
    url = f'{OLDAL}/hirek/{b["slug"]}.html'
    kep = kep_url(b.get('borito')) or f'{OLDAL}/ikon-512.png'
    leiras = b.get('kivonat') or re.sub(r'\s+', ' ', re.sub(r'[#*>\[\]()!]', '', b.get('szoveg') or ''))[:160]
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'NewsArticle', 'headline': b['cim'], 'description': leiras,
                     'image': [kep], 'datePublished': b.get('megjelenes'), 'dateModified': b.get('frissitve'), 'inLanguage': 'hu',
                     'mainEntityOfPage': url, 'publisher': {'@type': 'Organization', 'name': 'Gördülünk', 'logo': {'@type': 'ImageObject', 'url': f'{OLDAL}/ikon-512.png'}}},
                    ensure_ascii=False).replace('</', '<\\/')
    nyelvek = ''.join(f'<link rel="alternate" hreflang="{k}" href="{OLDAL}/hirek.html?p={b["slug"]}&amp;lang={k}">'
                      for k, v in (b.get('forditasok') or {}).items() if v and v.get('cim'))
    borito = f'<img class="borito" src="{e(kep_url(b["borito"]))}" alt="">' if b.get('borito') else ''
    return f'''<!DOCTYPE html>
<html lang="hu">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(b["cim"])} – Gördülünk</title>
<meta name="description" content="{e(leiras)}">
<meta name="theme-color" content="#1d2bd8">
<link rel="canonical" href="{url}">{nyelvek}
<link rel="icon" href="../ikon.svg?v=2" type="image/svg+xml">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Gördülünk">
<meta property="og:locale" content="hu_HU">
<meta property="og:title" content="{e(b["cim"])}">
<meta property="og:description" content="{e(leiras)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{e(kep)}">
<meta property="article:published_time" content="{e(b.get("megjelenes"))}">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{ld}</script>
<script>try{{var m=localStorage.getItem('gordulo-tema');if(m==='vilagos'||m==='sotet')document.documentElement.dataset.tema=m;var n=localStorage.getItem('gordulo-nyelv');if(n&&n!=='hu'&&{json.dumps([k for k, v in (b.get("forditasok") or {}).items() if v and v.get("cim")])}.indexOf(n)>=0)location.replace('../hirek.html?p={b["slug"]}&lang='+n)}}catch(e){{}}</script>
<link rel="stylesheet" href="../lib/betu/nunito.css">
<link rel="stylesheet" href="../tartalom.css?v=1">
</head>
<body>
<header class="fejlec">
  <a class="logo" href="../"><img src="../ikon.svg?v=2" width="30" height="30" alt=""> Gördülünk</a>
  <nav aria-label="Oldalak"><a href="../">🗺️ Térkép</a><a href="../hirek.html">📰 Hírek</a></nav>
</header>
<main class="tart">
<article class="cikk"><p><a href="../hirek.html">‹ Minden hír</a></p>
<h1>{e(b["cim"])}</h1><p class="mute" style="margin:0">{datum(b.get("megjelenes"))}</p>
{borito}
<div class="szoveg">{jelolo(b.get("szoveg"))}</div>
<p style="margin-top:32px"><a class="btn pri" href="../">🗺️ Babakocsis térkép megnyitása</a></p>
</article>
</main>
</body>
</html>
'''


def main():
    hirek = letolt()
    os.makedirs(MAPPA, exist_ok=True)
    kellenek = set()
    for b in hirek:
        if not re.match(r'^[a-z0-9]+(-[a-z0-9]+)*$', b['slug'] or ''):
            continue
        nev = b['slug'] + '.html'
        kellenek.add(nev)
        ut = os.path.join(MAPPA, nev)
        uj = oldal(b)
        regi = open(ut, encoding='utf-8').read() if os.path.exists(ut) else None
        if regi != uj:
            with open(ut, 'w', encoding='utf-8', newline='\n') as f:
                f.write(uj)
            print('írva:', nev)
    for nev in os.listdir(MAPPA):
        if nev.endswith('.html') and nev not in kellenek:
            os.remove(os.path.join(MAPPA, nev))
            print('törölve:', nev)
    # sitemap: a <!-- hirek --> és <!-- /hirek --> közötti rész
    sm = os.path.join(GYOKER, 'sitemap.xml')
    s = open(sm, encoding='utf-8').read()
    blokk = '\t<!-- hirek -->\n' + ''.join(
        f'\t<url><loc>{OLDAL}/hirek/{b["slug"]}.html</loc><lastmod>{(b.get("frissitve") or "")[:10]}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>\n'
        for b in hirek if b['slug'] + '.html' in kellenek) + '\t<!-- /hirek -->\n'
    if '<!-- hirek -->' in s:
        s = re.sub(r'\t<!-- hirek -->\n.*?\t<!-- /hirek -->\n', lambda m: blokk, s, flags=re.S)
    else:
        s = s.replace('</urlset>', blokk + '</urlset>')
    with open(sm, 'w', encoding='utf-8', newline='\n') as f:
        f.write(s)
    print(f'{len(kellenek)} hír.')


if __name__ == '__main__':
    sys.exit(main())
