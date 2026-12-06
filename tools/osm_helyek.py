"""Gördülünk – helyek az OpenStreetMapből (játszótér, pelenkázó, szoptatóhely, lift) Magyarország területére.

Kimenet: docs/osm/helyek.json – tömör lista, a térkép halványabb „OSM-adat” jelöléseként jelenik meg.
Formátum: {"ido": "...", "h": [[tipus, lat, lng, nev, osm_azonosito, [cimkek], nyitvatartas?], ...]}
  tipus: j = játszótér, p = pelenkázó, s = szoptatóhely, l = lift
  osm_azonosito: n123 / w123 / r123 (node / way / relation)
  nyitvatartas: az OSM opening_hours szövege (csak ha van; az app „Most nyitva” szűrője ebből dolgozik)
Futtatás: python tools/osm_helyek.py   (a GitHub Action hetente lefuttatja)
Az adatok forrása: © OpenStreetMap-közreműködők, ODbL.
"""
import json, os, sys, time, urllib.parse, urllib.request, datetime

KISZOLGALOK = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter',
               'https://maps.mail.ru/osm/tools/overpass/api/interpreter']
LEKERES = """[out:json][timeout:600];
area["ISO3166-1"="HU"][admin_level=2]->.hu;
(
  nwr["leisure"="playground"](area.hu);
  nwr["changing_table"="yes"](area.hu);
  nwr["diaper"~"^(yes|[1-9])"](area.hu);
  nwr["amenity"="baby_feeding"](area.hu);
  nwr["amenity"="lactation_room"](area.hu);
  nwr["breastfeeding"="yes"](area.hu);
  nwr["baby_feeding"~"^(yes|room)$"](area.hu);
  node["highway"="elevator"](area.hu);
);
out center tags qt;"""

# a felület cimkéi → a Gördülünk címkéi (amelyek a jelölésnél is vannak)
def cimkek(tipus, t):
    c = []
    kerekes = t.get('wheelchair')
    if tipus == 'j':
        if t.get('fee') == 'yes': c.append('fizetős')
        if t.get('barrier') == 'fence' or t.get('fenced') == 'yes': c.append('kerítéses')
        if kerekes in ('yes', 'designated'): c.append('babakocsival bejárható')
        if t.get('surface') in ('rubber', 'tartan', 'rubber_tiles'): c.append('gumiburkolat')
        if t.get('playground:baby_swing') or t.get('playground') == 'baby_swing': c.append('babahinta')
        if t.get('playground:sandpit') or t.get('playground') == 'sandpit': c.append('homokozó')
        if t.get('playground:slide') or t.get('playground') == 'slide': c.append('csúszda')
        if t.get('covered') == 'yes' or t.get('indoor') == 'yes': c.append('fedett')
    elif tipus == 'p':
        if t.get('fee') == 'no': c.append('ingyenes')
        elif t.get('fee') == 'yes': c.append('fizetős')
        if t.get('access') == 'customers': c.append('csak vásárlóknak')
        if kerekes in ('yes', 'designated'): c.append('akadálymentes')
        loc = t.get('changing_table:location', '')
        if 'male_toilet' in loc or 'unisex' in loc: c.append('férfimosdóban is')
        if 'room' in loc or 'dedicated_room' in loc: c.append('külön babaszoba')
    elif tipus == 's':
        if t.get('fee') == 'no': c.append('ingyenes')
        if t.get('access') == 'customers': c.append('csak vásárlóknak')
        if t.get('amenity') == 'lactation_room' or t.get('baby_feeding') == 'room': c.append('külön szoba')
    elif tipus == 'l':
        if kerekes in ('yes', 'designated'): c.append('tágas, befér a babakocsi')
        elif kerekes == 'no': c.append('szűk')
    return c

def fajta(t):
    if t.get('highway') == 'elevator': return 'l'
    if t.get('leisure') == 'playground': return 'j'
    if t.get('amenity') in ('baby_feeding', 'lactation_room') or t.get('breastfeeding') == 'yes' or t.get('baby_feeding') in ('yes', 'room'): return 's'
    return 'p'

def nev(tipus, t):
    n = t.get('name') or t.get('description') or ''
    if not n and tipus == 'p' and t.get('amenity') == 'toilets': n = ''
    if not n and t.get('operator') and tipus in ('p', 's'): n = t['operator']
    return n[:80]

def letolt():
    adat = urllib.parse.urlencode({'data': LEKERES}).encode()
    for p in range(9):
        url = KISZOLGALOK[p % len(KISZOLGALOK)]
        try:
            kr = urllib.request.Request(url, data=adat, headers={'User-Agent': 'gordulo-osm-helyek/1.0 (+https://gordulunk.hu)'})
            with urllib.request.urlopen(kr, timeout=700) as v:
                szoveg = v.read().decode('utf-8')
            j = json.loads(szoveg)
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
        if lat is None: continue
        if t.get('access') in ('private', 'no') or t.get('changing_table') == 'no' and fajta(t) == 'p' and not t.get('diaper'): continue
        tip = fajta(t)
        azon = e['type'][0] + str(e['id'])
        if azon in latott: continue
        latott.add(azon)
        sor = [tip, round(lat, 6), round(lng, 6), nev(tip, t), azon, cimkek(tip, t)]
        if t.get('opening_hours'): sor.append(t['opening_hours'][:200])
        ki.append(sor)
    ki.sort(key=lambda x: (x[0], x[1], x[2]))
    cel = os.path.join(os.path.dirname(__file__), '..', 'docs', 'osm', 'helyek.json')
    os.makedirs(os.path.dirname(cel), exist_ok=True)
    with open(cel, 'w', encoding='utf-8') as f:
        json.dump({'ido': datetime.date.today().isoformat(), 'h': ki}, f, ensure_ascii=False, separators=(',', ':'))
    db = {k: sum(1 for x in ki if x[0] == k) for k in 'jpsl'}
    print(f'nyitvatartással: {sum(1 for x in ki if len(x) > 6)}')
    print(f'{len(ki)} hely: játszótér {db["j"]}, pelenkázó {db["p"]}, szoptatóhely {db["s"]}, lift {db["l"]}; {os.path.getsize(cel) / 1e6:.2f} MB')

if __name__ == '__main__':
    main()
