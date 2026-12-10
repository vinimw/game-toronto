import gzip
import importlib.util
import json
import pathlib
import sys
import unittest

FILE = pathlib.Path(__file__).with_name('import_station_corridor.py')
sys.path.insert(0, str(FILE.parent))
spec = importlib.util.spec_from_file_location('import_station_corridor', FILE)
corridor = importlib.util.module_from_spec(spec)
spec.loader.exec_module(corridor)


class StationCorridorImporterTests(unittest.TestCase):
    def test_snapshot_is_reproducible(self):
        source = gzip.decompress((FILE.with_name('data') / 'high-park-station.osm-source.json.gz').read_bytes())
        snapshot = json.loads((FILE.parents[1] / 'public/data/high-park-station.osm.json').read_text())
        self.assertEqual(corridor.convert(json.loads(source), source), snapshot)

    def test_archive_has_no_contributor_metadata(self):
        raw = json.loads(gzip.decompress((FILE.with_name('data') / 'high-park-station.osm-source.json.gz').read_bytes()))
        self.assertTrue(all(not {'user', 'uid', 'changeset'} & set(e) for e in raw['elements']))

    def test_underground_ways_are_skipped(self):
        self.assertTrue(corridor.underground({'layer': '-1'}))
        self.assertTrue(corridor.underground({'indoor': 'yes'}))
        self.assertFalse(corridor.underground({'layer': '1'}))


if __name__ == '__main__':
    unittest.main()
