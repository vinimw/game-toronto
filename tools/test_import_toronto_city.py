import gzip
import importlib.util
import json
import pathlib
import sys
import unittest

FILE = pathlib.Path(__file__).with_name('import_toronto_city.py')
sys.path.insert(0, str(FILE.parent))
spec = importlib.util.spec_from_file_location('import_toronto_city', FILE)
corridor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(corridor)


class TorontoCityImporterTests(unittest.TestCase):
    def test_snapshot_is_reproducible(self):
        source = gzip.decompress((FILE.with_name('data') / 'toronto-city.osm-source.json.gz').read_bytes())
        snapshot = json.loads((FILE.parents[1] / 'public/data/toronto-city.osm.json').read_text())
        snapshot_context = snapshot.pop('context', None)
        self.assertEqual(corridor.convert(json.loads(source), source), snapshot)
        # Spec 0017, iteration 3: the surroundings layer is rebuilt identically from its two archives.
        context_bytes = gzip.decompress(corridor.CONTEXT_SOURCE.read_bytes())
        trees = json.loads(gzip.decompress(corridor.TREES_SOURCE.read_bytes()))
        scene_trees = [p for p in snapshot['points'] if p['type'] == 'tree']
        context = corridor.context_layer(json.loads(context_bytes), context_bytes, trees, snapshot['bbox'],
                                         {f['osmId'] for f in snapshot['features']}, scene_trees)
        self.assertEqual(context, snapshot_context)

    def test_context_archives_carry_no_personal_data(self):
        raw = json.loads(gzip.decompress(corridor.CONTEXT_SOURCE.read_bytes()))
        self.assertTrue(all(not {'user', 'uid', 'changeset'} & set(e) for e in raw['elements']))
        trees = json.loads(gzip.decompress(corridor.TREES_SOURCE.read_bytes()))
        self.assertTrue(all(set(t) == {'id', 'lat', 'lon', 'species', 'dbh'} for t in trees['trees']))

    def test_archive_has_no_contributor_metadata(self):
        raw = json.loads(gzip.decompress((FILE.with_name('data') / 'toronto-city.osm-source.json.gz').read_bytes()))
        self.assertTrue(all(not {'user', 'uid', 'changeset'} & set(e) for e in raw['elements']))

    def test_underground_ways_are_skipped(self):
        self.assertTrue(corridor.underground({'layer': '-1'}))
        self.assertTrue(corridor.underground({'indoor': 'yes'}))
        self.assertFalse(corridor.underground({'layer': '1'}))

    def test_shops_and_building_parts_come_from_tags(self):
        # Spec 0017: storefronts only where a shop or food amenity is mapped; parts keep their storey range.
        self.assertEqual(corridor.point_kind({'shop': 'convenience'}), 'storefront')
        self.assertEqual(corridor.point_kind({'amenity': 'cafe'}), 'storefront')
        self.assertIsNone(corridor.point_kind({'amenity': 'vending_machine'}))
        self.assertEqual(corridor.point_kind({'amenity': 'bicycle_parking'}), 'bicycle_parking')
        snapshot = json.loads((FILE.parents[1] / 'public/data/toronto-city.osm.json').read_text())
        parts = {p['osmId']: p for p in snapshot['buildingParts']}
        self.assertEqual((parts[1037897871]['levels'], parts[1037897871]['minLevel']), (25, 0))
        self.assertEqual((parts[663018135]['levels'], parts[663018135]['minLevel']), (31, 30))
        names = {p['tags'].get('name') for p in snapshot['points'] if p['type'] == 'storefront'}
        self.assertIn('Lafayette Cafe', names)


if __name__ == '__main__':
    unittest.main()
