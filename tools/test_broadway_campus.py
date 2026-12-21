import gzip
import json
import pathlib
import unittest
import toronto_corridor as tc
from import_osm import project

ROOT = pathlib.Path(__file__).resolve().parents[1]


class BroadwayCampusImportTests(unittest.TestCase):
    def test_published_landmarks_rebuild_from_the_archived_osm(self):
        raw = json.loads(gzip.decompress((ROOT / 'tools/data/toronto-midtown.osm-source.json.gz').read_bytes()))
        nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
        data = json.loads((ROOT / 'public/data/toronto-landmarks.json').read_text())
        original = tc.LANDMARKS
        try:
            tc.LANDMARKS = tc.BROADWAY_CAMPUS
            records, excluded = tc.landmark_layer(raw, nodes, lambda lat, lon: project(lat, lon, data['origin'], rounded=False))
        finally:
            tc.LANDMARKS = original
        published = {l['id']: l for l in data['landmarks']}
        self.assertEqual(len(records), 3)
        for record in records:
            self.assertEqual(record, published[record['id']])
        self.assertIn(167925705, excluded)
        self.assertIn(43804453, excluded)
        self.assertNotIn(141532976, excluded, 'The athletics field keeps its walkable ground')
