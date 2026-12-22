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

    def test_incremental_refresh_updates_counters_only_for_removed_buildings(self):
        from import_broadway_campus import update_generic_counts
        counts = {'buildings': 4, 'massingHeights': 1, 'osmHeights': 1, 'levelsOnly': 2, 'parts': 7}
        city = {'corridor': {'buildings': counts}}
        raw = json.loads(gzip.decompress((ROOT / 'tools/data/toronto-midtown.osm-source.json.gz').read_bytes()))
        removed = {e['id']: {'tags': e['tags']} for e in raw['elements'] if e['type'] == 'way' and e['id'] in (167925705, 43804453)}
        update_generic_counts(city, removed)
        self.assertEqual(counts, {'buildings': 2, 'massingHeights': 1, 'osmHeights': 1, 'levelsOnly': 0, 'parts': 7})
        update_generic_counts(city, {})
        self.assertEqual(counts['buildings'], 2, 'A repeated refresh with no removed buildings must be a no-op')
        self.assertEqual(counts['buildings'], counts['massingHeights'] + counts['osmHeights'] + counts['levelsOnly'])

    def test_existing_redpath_references_and_height_edits_keep_their_published_ids(self):
        data = json.loads((ROOT / 'public/data/toronto-landmarks.json').read_text())
        published = next(l for l in data['landmarks'] if l['id'] == 'redpath-roehampton')
        definition = next(l for l in tc.LANDMARKS if l['id'] == 'redpath-roehampton')
        self.assertEqual(definition['refs'], [ref['osmId'] for ref in published['refs']])
        parts = json.loads((ROOT / 'public/data/toronto-context/toronto_28_-32.json').read_text())['parts']
        for osm_id, tags in tc.MIDTOWN_EDITS['tags'].items():
            if 'min_height' not in tags:
                continue
            part = next((p for p in parts if p['osmId'] == osm_id), None)
            self.assertIsNotNone(part, 'Height edit must reference the same published building part')
            self.assertEqual(part['minHeight'], float(tags['min_height']))
