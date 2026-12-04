"""A docs/terkep/lista.json elkészítése a tools/offline_terkepek.txt és a kész .pmtiles fájlok alapján.
Az app ebből tudja, milyen offline térképek tölthetők le, mekkorák, és melyik területet fedik."""
import json, os, sys

NEVEK = {'budapest': 'Budapest'}
ALAP = os.path.join(os.path.dirname(__file__), '..')
lista = []
with open(os.path.join(ALAP, 'tools', 'offline_terkepek.txt'), encoding='utf-8') as f:
    for sor in f:
        sor = sor.strip()
        if not sor or sor.startswith('#'): continue
        azon, bbox, maxz = sor.split('|')
        fajl = os.path.join(ALAP, 'docs', 'terkep', azon + '.pmtiles')
        if not os.path.exists(fajl): continue
        ny, d, k, e = map(float, bbox.split(','))
        lista.append({'id': azon, 'nev': NEVEK.get(azon, azon), 'meret': os.path.getsize(fajl), 'keret': [d, ny, e, k], 'maxz': int(maxz)})
forras = sys.argv[1] if len(sys.argv) > 1 else ''
with open(os.path.join(ALAP, 'docs', 'terkep', 'lista.json'), 'w', encoding='utf-8') as f:
    json.dump({'forras': forras, 'terkepek': lista}, f, ensure_ascii=False, indent=1)
print(json.dumps(lista, ensure_ascii=False))
