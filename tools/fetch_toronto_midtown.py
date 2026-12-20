#!/usr/bin/env python3
"""Spec 0077 (V11): archive the OSM data of the two Midtown areas reached by the TTC.

  python3 tools/fetch_toronto_midtown.py [osm|trees|west|manor|davisville]

- Eglinton: Eglinton Station (Line 1), Yonge St, Eglinton Ave W to 124 Eglinton Ave W (EC Toronto),
  Redpath Ave and Broadway Ave (The Parker, 122 Broadway Ave).
- Parkwood: St Clair West Station (Line 1), St Clair Ave W and the streets to 6 Parkwood Ave.
OSM Map API tiles, contributor metadata dropped (tools/fetch_toronto_sources.py). © OpenStreetMap
contributors, ODbL 1.0. Spec 0080 (V13.1): `west` adds the Eglinton West strip from Oriole Pkwy to
Avenue Rd (Sake Bar Kushi, 257 Eglinton Ave W) to the archive; elements already archived are kept as they
were, so the approved sectors do not change. Street trees: City of Toronto Street Tree Data (OGL – Toronto), wards 08 and 12.
"""
import math
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_toronto_sources as f  # noqa: E402

DATA = f.ROOT / 'tools' / 'data'
# (south, west, north, east), WGS84.
AREAS = {
    'eglinton': (43.7020, -79.4065, 43.7135, -79.3895),
    'parkwood': (43.6810, -79.4190, 43.6885, -79.4060),
}
# Spec 0080 (V13.1): west of the first box, Eglinton Ave W to Avenue Rd (both frontages).
WEST = ('eglinton-west', (43.7025, -79.4095, 43.7075, -79.4065))
MANOR = ('yonge-manor', (43.6989, -79.4010, 43.7030, -79.3935))
DAVISVILLE = ('yonge-davisville', (43.6954, -79.4005, 43.7004, -79.3925))
OUTPUT = DATA / 'toronto-midtown.osm-source.json.gz'
TREES = DATA / 'toronto-midtown-trees.json.gz'


def main():
    what = sys.argv[1] if len(sys.argv) > 1 else 'osm'
    if what == 'osm':
        import gzip, json
        parts = []
        for name, box in AREAS.items():
            out = DATA / f'.midtown-{name}.tmp.json.gz'
            f.fetch_osm_corridor(box, out, reach=math.inf)
            parts.append((name, box, json.loads(gzip.decompress(out.read_bytes()))))
            out.unlink()
        elements = {}
        for _, _, body in parts:
            for e in body['elements']:
                elements[(e['type'], e['id'])] = e
        body = {'version': '0.6', 'elements': sorted(elements.values(), key=lambda e: (e['type'], e['id'])),
                'areas': {name: {'bboxWgs84': list(box), 'tiles': body['tiles'], 'sourceUrl': body['sourceUrl']} for name, box, body in parts},
                'sourceUrl': ' + '.join(body['sourceUrl'] for _, _, body in parts),
                'extractedAt': f.now(), 'license': '© OpenStreetMap contributors, ODbL 1.0', 'spec': '0077'}
        OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
        print('Midtown OSM', len(elements), 'elements ->', OUTPUT)
    elif what in ('west', 'manor', 'davisville'):
        import gzip, json
        name, box = {'west': WEST, 'manor': MANOR, 'davisville': DAVISVILLE}[what]
        out = DATA / f'.midtown-{name}.tmp.json.gz'
        f.fetch_osm_corridor(box, out, reach=math.inf)
        extra = json.loads(gzip.decompress(out.read_bytes()))
        out.unlink()
        body = json.loads(gzip.decompress(OUTPUT.read_bytes()))
        have = {(e['type'], e['id']) for e in body['elements']}
        added = [e for e in extra['elements'] if (e['type'], e['id']) not in have]
        body['elements'] = sorted(body['elements'] + added, key=lambda e: (e['type'], e['id']))
        body['areas'][name] = {'bboxWgs84': list(box), 'tiles': extra['tiles'], 'sourceUrl': extra['sourceUrl'], 'extractedAt': extra['extractedAt'],
                               'spec': '0080' if what == 'west' else '0082', 'note': 'elements already archived were kept'}
        body['sourceUrl'] += ' + ' + extra['sourceUrl']
        OUTPUT.write_bytes(gzip.compress(json.dumps(body, separators=(',', ':')).encode(), mtime=0))
        print('Midtown', name, len(added), 'new elements ->', OUTPUT)
    elif what == 'trees':
        s = min(b[0] for b in AREAS.values()); w = min(b[1] for b in AREAS.values())
        n = max(b[2] for b in AREAS.values()); e = max(b[3] for b in AREAS.values())
        f.fetch_trees(['08', '12'], (s, w, n, e), TREES)


if __name__ == '__main__':
    main()
