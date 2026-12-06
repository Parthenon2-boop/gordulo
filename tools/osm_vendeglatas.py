"""Gördülünk – kávézók, éttermek, cukrászdák az OpenStreetMapből Magyarország területére.

Kimenet: docs/osm/vendeglatas.json – a térképen utcaszintű nagyításnál, halvány „OSM-adat” jelölésként, a
„Családbarát” szűrő alatt jelenik meg. Külön fájl, mert nagy, és csak nagyításkor kell (az app akkor tölti be).
Formátum: {"ido": "...", "h": [[fajta, lat, lng, nev, osm_azonosito, [cimkek], nyitvatartas?], ...]}
  fajta: k = kávézó, e = étterem, c = cukrászda, fagylaltozó
  cimkek: a Gördülünk családbarát-címkéi, amennyit az OSM tud (etetőszék, játszósarok, pelenkázó, akadálymentes)
Futtatás: python tools/osm_vendeglatas.py   (a GitHub Action hetente lefuttatja)
Az adatok forrása: © OpenStreetMap-közreműködők, ODbL.
"""
import json, os, sys, time, urllib.parse, urllib.request, datetime

KISZOLGALOK = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
               'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
LEKERES = """[out:json][timeout:600];
area["ISO3166-1"="HU"][admin_level=2]->.hu;
(
  nwr["amenity"~"^(cafe|restaurant|ice_cream)$"]["name"](area.hu);
  nwr["shop"~"^(pastry|confectionery)$"]["name"](area.hu);
);
out center tags qt;"""


def fajta(t):
    if t.get('amenity') == 'cafe': return 'k'
    if t.get('amenity') == 'restaurant': return 'e'
    return 'c'


def cimkek(f, t):
    c = [{'k': 'kávézó', 'e': 'étterem', 'c': 'cukrászda'}[f]]
    if t.get('highchair') in ('yes',) or (t.get('highchair') or '').isdigit(): c.append('etetőszék')
    if t.get('kids_area') == 'yes' or t.get('kids_area:indoor') == 'yes': c.append('játszósarok')
    if t.get('changing_table') == 'yes' or (t.get('diaper') or '').startswith(('yes', '1', '2')): c.append('pelenkázó')
    if t.get('wheelchair') in ('yes', 'designated'): c.append('akadálymentes')
    if t.get('outdoor_seating') == 'yes': c.append('terasz')
    if t.get('kids_menu') == 'yes' or t.get('menu:kids') == 'yes': c.append('gyerekmenü')
    return c


def letolt():
    adat = urllib.parse.urlencode({'data': LEKERES}).encode()
    for p in range(9):
        url = KISZOLGALOK[p % len(KISZOLGALOK)]
        try:
            kr = urllib.request.Request(url, data=adat, headers={'User-Agent': 'gordulo-osm-vendeglatas/1.0 (+https://gordulunk.hu)'})
            with urllib.request.urlopen(kr, timeout=700) as v:
                j = json.loads(v.read().decode('utf-8'))
            if j.get('remark') and 'error' in j['remark'].lower(): raise RuntimeError(j['remark'][:200])
            return j
        except Exception as e:
            print(f'{url}: {e}', file=sys.stderr)
            time.sleep(20 * (p + 1))
    sys.exit('nem sikerült letölteni')


def main():
    j = letolt()
    ki, latott = [], set()
    for e in j.get('elements', []):
        t = e.get('tags', {})
        if e['type'] == 'node': lat, lng = e.get('lat'), e.get('lon')
        else: lat, lng = (e.get('center') or {}).get('lat'), (e.get('center') or {}).get('lon')
        if lat is None or t.get('access') in ('private', 'no') or t.get('disused') == 'yes': continue
        azon = e['type'][0] + str(e['id'])
        if azon in latott: continue
        latott.add(azon)
        f = fajta(t)
        sor = [f, round(lat, 6), round(lng, 6), t['name'][:80], azon, cimkek(f, t)]
        if t.get('opening_hours'): sor.append(t['opening_hours'][:200])
        ki.append(sor)
    ki.sort(key=lambda x: (x[1], x[2]))
    cel = os.path.join(os.path.dirname(__file__), '..', 'docs', 'osm', 'vendeglatas.json')
    with open(cel, 'w', encoding='utf-8') as fh:
        json.dump({'ido': datetime.date.today().isoformat(), 'h': ki}, fh, ensure_ascii=False, separators=(',', ':'))
    db = {k: sum(1 for x in ki if x[0] == k) for k in 'kec'}
    csb = sum(1 for x in ki if len(x[5]) > 1 and any(c in x[5] for c in ('etetőszék', 'játszósarok', 'pelenkázó')))
    print(f'{len(ki)} hely: kávézó {db["k"]}, étterem {db["e"]}, cukrászda {db["c"]}; családbarát jellel: {csb}; '
          f'{os.path.getsize(cel) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
