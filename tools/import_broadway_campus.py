#!/usr/bin/env python3
"""Spec 0100: refresh only the Broadway landmarks from the already committed OSM archive.
The full importer uses the same BROADWAY_CAMPUS definitions and landmark_layer.
"""
import gzip
import json
import pathlib
from import_osm import project
import toronto_corridor as tc

ROOT = pathlib.Path(__file__).resolve().parents[1]
raw = json.loads(gzip.decompress((ROOT / 'tools/data/toronto-midtown.osm-source.json.gz').read_bytes()))
nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
city = json.loads((ROOT / 'public/data/toronto-city.osm.json').read_text())
order = {spec['id']: i for i, spec in enumerate(tc.LANDMARKS)}
tc.LANDMARKS = tc.BROADWAY_CAMPUS
records, excluded = tc.landmark_layer(raw, nodes, lambda lat, lon: project(lat, lon, city['origin'], rounded=False))
assert len(records) == 3
file = ROOT / 'public/data/toronto-landmarks.json'
landmarks = json.loads(file.read_text())
ids = {r['id'] for r in records}
landmarks['landmarks'] = sorted([l for l in landmarks['landmarks'] if l['id'] not in ids] + records, key=lambda l: order[l['id']])
file.write_text(json.dumps(landmarks, ensure_ascii=False, separators=(',', ':')))
changed = []
for file in (ROOT / 'public/data/toronto-context').glob('*.json'):
    data = json.loads(file.read_text())
    dirty = False
    for key in ('buildings', 'parts', 'containers'):
        if key not in data:
            continue
        kept = [b for b in data[key] if b.get('osmId') not in excluded]
        if len(kept) != len(data[key]):
            data[key] = kept
            dirty = True
    if dirty:
        file.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
        changed.append(file.name)
file = ROOT / 'public/data/toronto-skyline.json'
data = json.loads(file.read_text())
kept = [b for b in data['buildings'] if b.get('osmId') not in excluded]
if len(kept) != len(data['buildings']):
    data['buildings'] = kept
    file.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))
print('Broadway landmarks:', [(r['id'], len(r['points']), len(r.get('paths', []))) for r in records], 'sectors:', changed)
