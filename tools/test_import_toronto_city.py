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
import toronto_corridor


class TorontoCityImporterTests(unittest.TestCase):
    def test_snapshot_is_reproducible(self):
        # Spec 0019: the whole import (scene, context and corridor sectors, skyline, map streets)
        # is regenerated from the archives and must equal the committed files byte for byte.
        import tempfile, contextlib, io
        public = FILE.parents[1] / 'public' / 'data'
        with tempfile.TemporaryDirectory() as tmp:
            out, ctx = pathlib.Path(tmp) / 'toronto-city.osm.json', pathlib.Path(tmp) / 'ctx'
            with contextlib.redirect_stdout(io.StringIO()):
                corridor.main(['--output', str(out), '--context-dir', str(ctx)])
            for name in ('toronto-city.osm.json', 'toronto-skyline.json', 'toronto-overview.json'):
                self.assertEqual((pathlib.Path(tmp) / name).read_bytes(), (public / name).read_bytes(), name)
            produced = sorted(p.name for p in ctx.glob('*.json'))
            self.assertEqual(produced, sorted(p.name for p in (public / 'toronto-context').glob('*.json')))
            for name in produced:
                self.assertEqual((ctx / name).read_bytes(), (public / 'toronto-context' / name).read_bytes(), name)
        snapshot = json.loads((public / 'toronto-city.osm.json').read_text())
        files = {s['context'] for s in snapshot['sectors'] if s['context']}
        self.assertEqual(files, {'data/toronto-context/' + n for n in produced})

    def test_corridor_reaches_union_and_the_cn_tower_district(self):
        # Spec 0019: playable sectors from Dundas West to Union Station. Spec 0043 (V5): the CN Tower
        # district is playable too, nothing is reserved, and the landmarks have their own file.
        snapshot = json.loads((FILE.parents[1] / 'public/data/toronto-city.osm.json').read_text())
        status = {s['id']: s['status'] for s in snapshot['sectors']}
        local = lambda lat, lon: corridor.project(lat, lon, corridor.ORIGIN, rounded=False)
        for lat, lon in ((43.6453, -79.3806), (43.6683, -79.3999), (43.6602, -79.4355)):  # Union, St George, Dufferin
            self.assertEqual(status[corridor.sector_of(*local(lat, lon))], 'playable')
        for lat, lon in ((43.6426, -79.3871), (43.6414, -79.3894), (43.6424, -79.3860), (43.6413, -79.3852)):  # CN Tower, Rogers, Ripley's, Roundhouse
            self.assertEqual(status[corridor.sector_of(*local(lat, lon))], 'playable')
        self.assertNotIn('reserved', status.values())
        skyline = json.loads((FILE.parents[1] / 'public/data/toronto-skyline.json').read_text())
        self.assertEqual(skyline['placeholders'], [])
        landmarks = json.loads((FILE.parents[1] / 'public/data/toronto-landmarks.json').read_text())
        ids = {l['id']: l for l in landmarks['landmarks']}
        self.assertEqual(set(ids), {'cn-tower', 'rogers-centre', 'ripleys-aquarium', 'roundhouse', 'skywalk', 'rod-robbie-bridge', 'the-parker', 'redpath-parkette', 'redpath-roehampton', 'line-5-condos',
                                     'ec-toronto', 'northern-district-library', 'sake-bar-kushi',
                                     'north-toronto-community-centre', 'parkwood-6', 'street-grill-bar', 'japanese-yakitori-izakaya', 'casa-loma',
                                 'churchill-park', 'spadina-house', 'montclair-parkette', 'second-cup', 'loblaws-st-clair', 'tower-hill-plaza', 'wychwood-library', 'toronto-reference-library', 'no-frills-mount-pleasant',
                                 'north-toronto-collegiate', 'ntci-athletics', 'st-monicas-church', 'bishop-strachan', 'bmo-field', 'coca-cola-coliseum', 'princes-gates', 'billy-bishop-terminal',  # spec 0133
                                 'university-college', 'hart-house', 'soldiers-tower', 'trinity-college', 'knox-college', 'convocation-hall', 'simcoe-hall', 'robarts-library', 'massey-college', 'wycliffe-college', 'sanford-fleming', 'varsity-stadium', 'back-campus-fields',  # spec 0147
                                 *(f'fhv-{o}' for o, _ in toronto_corridor.VILLAGE_SHOPS), *(f'shop-{s["osmId"]}' for s in toronto_corridor._STREET_SHOPS)})  # + specs 0078, 0079, 0080, 0081, 0083, 0085 (and its revisão 1), 0088
        self.assertEqual(ids['cn-tower']['osmId'], 32742038)
        self.assertEqual(max(p['height'] for p in ids['cn-tower']['parts']), 553)
        # A landmark's own ways never reach the generic buildings of its sector.
        own = {ids['cn-tower']['osmId'], *(p['osmId'] for p in ids['cn-tower']['parts'])}
        tower_file = json.loads((FILE.parents[1] / 'public/data/toronto-context' / (corridor.sector_of(6275, 1086).replace(':', '_') + '.json')).read_text())
        self.assertFalse(own & ({b['osmId'] for b in tower_file['buildings']} | {p['osmId'] for p in tower_file['parts']}))
        self.assertGreater(snapshot['corridor']['centreline']['matchedShare'], .9)

    def test_lower_simcoe_underpass_is_the_ground_route_to_bremner(self):
        # Spec 0043: Lower Simcoe St and its sidewalks under the rail are kept (open underpass), the
        # SkyWalk's bridge buildings are the landmark's (overhead, not solid), and the walks on the
        # Rod Robbie Bridge deck are marked overhead.
        sector = json.loads((FILE.parents[1] / 'public/data/toronto-context' / (corridor.sector_of(6490, 980).replace(':', '_') + '.json')).read_text())
        walks = {w['osmId']: w for w in sector['walks'] + sector['roads']}
        for way in corridor.OPEN_UNDERPASSES:
            self.assertIn(way, walks)
            self.assertNotIn('tunnel', walks[way])
        self.assertFalse({951773295, 951773297} & {b['osmId'] for b in sector['buildings']})
        landmarks = {l['id']: l for l in json.loads((FILE.parents[1] / 'public/data/toronto-landmarks.json').read_text())['landmarks']}
        self.assertEqual({e['osmId'] for e in landmarks['skywalk']['extras']}, {951773295, 951773297})
        self.assertEqual(landmarks['rod-robbie-bridge']['overhead'], [22689361, 34773419])

    def test_sectors_have_stable_ids(self):
        self.assertEqual(corridor.sector_of(0, 0), 'toronto:0:0')
        self.assertEqual(corridor.sector_of(-0.1, 199.9), 'toronto:-1:0')
        self.assertEqual(corridor.sector_bounds('toronto:-2:3'), [-400, 600, -200, 800])

    def test_context_archives_carry_no_personal_data(self):
        for path in (corridor.CONTEXT_SOURCE, corridor.EAST_SOURCE, corridor.V4_SOURCE):
            raw = json.loads(gzip.decompress(path.read_bytes()))
            self.assertTrue(all(not {'user', 'uid', 'changeset', 'timestamp', 'version'} & set(e) for e in raw['elements']))
        trees = json.loads(gzip.decompress(corridor.TREES_SOURCE.read_bytes()))
        self.assertTrue(all(set(t) == {'id', 'lat', 'lon', 'species', 'dbh'} for t in trees['trees']))
        # Sidewalk Inventory: no address ranges, only the block's id, name, code and geometry.
        sidewalks = json.loads(gzip.decompress(corridor.SIDEWALK_SOURCE.read_bytes()))
        self.assertTrue(all(set(s) == {'geoId', 'name', 'code', 'description', 'roadType', 'parts'} for s in sidewalks['segments']))
        # 3D Massing: heights and footprint only; Centreline: id, name, class and line.
        massing = json.loads(gzip.decompress(corridor.MASSING_SOURCE.read_bytes()))
        self.assertTrue(all(set(s) <= {'AVG_HEIGHT', 'MAX_HEIGHT', 'MIN_HEIGHT', 'HEIGHT_MSL', 'SURF_ELEV', 'parts'} for s in massing['shapes']))
        centreline = json.loads(gzip.decompress(corridor.CENTRELINE_SOURCE.read_bytes()))
        self.assertTrue(all(set(s) == {'id', 'name', 'feature', 'lines'} for s in centreline['segments']))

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
