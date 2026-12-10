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
        # Spec 0018: the scene is converted from the three archives merged by element id.
        raw, digest, sources = corridor.merge_sources([corridor.SOURCE, corridor.CONTEXT_SOURCE, corridor.EAST_SOURCE])
        snapshot = json.loads((FILE.parents[1] / 'public/data/toronto-city.osm.json').read_text())
        derived = {key: snapshot.pop(key) for key in ('sources', 'streetTrees', 'context', 'sectorSize', 'sectors', 'overview', 'sidewalkInventory')}
        converted = corridor.convert(raw, digest)
        trees = json.loads(gzip.decompress(corridor.TREES_SOURCE.read_bytes()))
        scene_trees = [p for p in converted['points'] if p['type'] == 'tree']
        context = corridor.context_layer(raw, digest, trees, converted['bbox'], {f['osmId'] for f in converted['features']}, scene_trees)
        # Spec 0018: the Sidewalk Inventory sides are tagged after the conversion.
        self.assertEqual(corridor.apply_sidewalk_inventory(converted, context), derived['sidewalkInventory'])
        self.assertEqual(converted, snapshot)
        self.assertEqual(derived['sources'], sources)
        self.assertEqual(derived['context']['coverage'], context['coverage'])
        self.assertEqual(derived['streetTrees'], [t for t in context['trees'] if t.get('inScene')])
        # Every sector file is the split of that layer, and the manifest points at it.
        split = corridor.split_context(context, snapshot['bbox'])
        for sector in derived['sectors']:
            if sector['context'] is None:
                self.assertNotIn(sector['id'], split)
                continue
            body = json.loads((FILE.parents[1] / 'public' / sector['context']).read_text())
            self.assertEqual(body['sector'], sector['id'])
            self.assertEqual({k: body[k] for k in ('buildings', 'roads', 'walks', 'woods', 'trees')}, split[sector['id']])

    def test_sectors_have_stable_ids(self):
        self.assertEqual(corridor.sector_of(0, 0), 'toronto:0:0')
        self.assertEqual(corridor.sector_of(-0.1, 199.9), 'toronto:-1:0')
        self.assertEqual(corridor.sector_bounds('toronto:-2:3'), [-400, 600, -200, 800])

    def test_context_archives_carry_no_personal_data(self):
        for path in (corridor.CONTEXT_SOURCE, corridor.EAST_SOURCE):
            raw = json.loads(gzip.decompress(path.read_bytes()))
            self.assertTrue(all(not {'user', 'uid', 'changeset', 'timestamp', 'version'} & set(e) for e in raw['elements']))
        trees = json.loads(gzip.decompress(corridor.TREES_SOURCE.read_bytes()))
        self.assertTrue(all(set(t) == {'id', 'lat', 'lon', 'species', 'dbh'} for t in trees['trees']))
        # Sidewalk Inventory: no address ranges, only the block's id, name, code and geometry.
        sidewalks = json.loads(gzip.decompress(corridor.SIDEWALK_SOURCE.read_bytes()))
        self.assertTrue(all(set(s) == {'geoId', 'name', 'code', 'description', 'roadType', 'parts'} for s in sidewalks['segments']))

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
