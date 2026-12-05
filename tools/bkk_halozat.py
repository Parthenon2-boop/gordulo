"""BKK menetrend (GTFS) → docs/bkk/halozat.json: a Gördülő tömegközlekedési útvonaltervezőjének adatai.

Egy hétköznap járatait dolgozza fel. Minden járatmintára (vonal + megállósor) eltárolja:
  - a megállókat és a menetidőt az első megállótól (perc),
  - hány járat közlekedik 6 és 20 óra között (ebből jön a várható várakozás),
  - a járatok hány százaléka akadálymentes (alacsonypadlós) a GTFS wheelchair_accessible mezője szerint.
A megállóknál a wheelchair_boarding mező mondja meg, akadálymentes-e a felszállás.

Futtatás: python tools/bkk_halozat.py [gtfs.zip]   (zip nélkül letölti a BKK nyilvános adatait)
Forrás: BKK Zrt. nyilvános GTFS (https://bkk.hu/apps/gtfs/)
"""
import csv, datetime, io, json, os, statistics, sys, urllib.request, zipfile
from collections import defaultdict

URL = 'https://go.bkk.hu/api/static/v1/public-gtfs/budapest_gtfs.zip'
KI = os.path.join(os.path.dirname(__file__), '..', 'docs', 'bkk', 'halozat.json')
# GTFS route_type → rövid jel: 0 villamos, 1 metró, 3 busz, 4 hajó, 11 troli, 109 HÉV
TIPUS = {'0': 'v', '1': 'm', '3': 'b', '4': 'h', '11': 't', '109': 'H'}


def beolvas():
    if len(sys.argv) > 1:
        return zipfile.ZipFile(sys.argv[1])
    req = urllib.request.Request(URL, headers={'User-Agent': 'gordulo-halozat/1.0'})
    with urllib.request.urlopen(req, timeout=300) as r:
        return zipfile.ZipFile(io.BytesIO(r.read()))


def main():
    z = beolvas()
    rd = lambda f: csv.DictReader(io.TextIOWrapper(z.open(f), 'utf-8-sig'))
    feed = next(rd('feed_info.txt'))
    # hétköznap: az első szerda a feed érvényességén belül, legalább holnap
    kezd = max(datetime.date.today() + datetime.timedelta(days=1), datetime.datetime.strptime(feed['feed_start_date'], '%Y%m%d').date())
    nap = kezd + datetime.timedelta(days=(2 - kezd.weekday()) % 7)
    nap_s = nap.strftime('%Y%m%d')
    szolg = {r['service_id'] for r in rd('calendar_dates.txt') if r['date'] == nap_s and r['exception_type'] == '1'}
    vonal = {r['route_id']: r for r in rd('routes.txt') if r['route_type'] in TIPUS}
    jarat = {}
    for t in rd('trips.txt'):
        if t['service_id'] in szolg and t['route_id'] in vonal:
            jarat[t['trip_id']] = (t['route_id'], t['trip_headsign'], t['wheelchair_accessible'] == '1')
    print('nap', nap_s, 'járat', len(jarat), file=sys.stderr)

    # járatonként a megállósor és az indulási idők (perc)
    def perc(s):
        h, m, sec = s.split(':')
        return int(h) * 60 + int(m) + int(sec) / 60
    sorok = defaultdict(list)
    for r in rd('stop_times.txt'):
        if r['trip_id'] in jarat:
            sorok[r['trip_id']].append((int(r['stop_sequence']), r['stop_id'], perc(r['departure_time'] or r['arrival_time'])))

    minta = {}   # (route_id, megállósor) → adatok
    for tid, s in sorok.items():
        s.sort()
        kulcs = (jarat[tid][0], tuple(x[1] for x in s))
        m = minta.setdefault(kulcs, {'fej': defaultdict(int), 'ido': [], 'db': 0, 'nappal': 0, 'akad': 0})
        t0 = s[0][2]
        m['ido'].append([x[2] - t0 for x in s])
        m['db'] += 1
        m['nappal'] += 6 * 60 <= t0 < 20 * 60
        m['akad'] += jarat[tid][2]
        m['fej'][jarat[tid][1]] += 1

    # ritka mintákat (pl. garázsmenetek) elhagyjuk: kell legalább 4 járat, és a vonal járatainak legalább 5%-a
    vonal_db = defaultdict(int)
    for (rid, _), m in minta.items():
        vonal_db[rid] += m['db']
    hasznalt = {}
    megallo_id = []
    def mi(sid):
        if sid not in hasznalt:
            hasznalt[sid] = len(megallo_id); megallo_id.append(sid)
        return hasznalt[sid]
    mintak = []
    for (rid, sor), m in sorted(minta.items(), key=lambda kv: (vonal[kv[0][0]].get('route_sort_order', ''), -kv[1]['db'])):
        if m['db'] < 4 or m['db'] < 0.05 * vonal_db[rid] or len(sor) < 2:
            continue
        v = vonal[rid]
        ido = [round(statistics.median(x[i] for x in m['ido']), 1) for i in range(len(sor))]
        mintak.append({
            'r': v['route_short_name'], 'k': TIPUS[v['route_type']], 'c': v['route_color'] or '666666',
            'h': max(m['fej'], key=m['fej'].get),
            's': [mi(x) for x in sor], 'o': ido,
            'n': m['nappal'], 'a': round(100 * m['akad'] / m['db'])})

    stops = {r['stop_id']: r for r in rd('stops.txt')}
    nevek, nev_i, M = [], {}, []
    for sid in megallo_id:
        s = stops[sid]
        n = s['stop_name']
        if n not in nev_i:
            nev_i[n] = len(nevek); nevek.append(n)
        w = s['wheelchair_boarding'] or (stops.get(s['parent_station'], {}).get('wheelchair_boarding') if s['parent_station'] else '') or '0'
        M.append([nev_i[n], round(float(s['stop_lat']) * 1e5), round(float(s['stop_lon']) * 1e5), int(w)])

    ki = {'forras': 'BKK Zrt. GTFS', 'verzio': feed.get('feed_version', ''), 'nap': nap_s,
          'nevek': nevek, 'megallok': M, 'mintak': mintak}
    os.makedirs(os.path.dirname(KI), exist_ok=True)
    with open(KI, 'w', encoding='utf-8') as f:
        json.dump(ki, f, ensure_ascii=False, separators=(',', ':'))
    print('megálló', len(M), 'minta', len(mintak), 'méret', os.path.getsize(KI), file=sys.stderr)


if __name__ == '__main__':
    main()
