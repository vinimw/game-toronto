#!/usr/bin/env python3
"""Build the real Toronto scene: Bloor St W at the High Park gate to High Park Station
(docs/specs/0015, revision "cena Toronto").

Reads the archived OSM Map API responses in tools/data/ (toronto-city, toronto-context and,
from spec 0018, toronto-east, merged by element id) and writes public/data/toronto-city.osm.json
plus the surroundings split by sector in public/data/toronto-context/<sector>.json. It uses the same local frame as the
High Park snapshots (same origin, metres east/south), so the shared portal at the
gate sits at the same coordinates in both scenes.

Copyright © OpenStreetMap contributors, licensed ODbL 1.0.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import math
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from import_osm import classify, clip_line, clip_polygon, collect_areas, collect_barriers, project  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools' / 'data' / 'toronto-city.osm-source.json.gz'
# Spec 0017, iteration 3: the surroundings, drawn as a backdrop outside the playable box.
CONTEXT_SOURCE = ROOT / 'tools' / 'data' / 'toronto-context.osm-source.json.gz'
# Spec 0018: Bloor St W east to Keele and Dundas West.
EAST_SOURCE = ROOT / 'tools' / 'data' / 'toronto-east.osm-source.json.gz'
# Spec 0019: the V4 corridor, Dundas West to Union Station (OSM tiles along the corridor), with the
# City's 3D Massing heights and Centreline (topology report only).
V4_SOURCE = ROOT / 'tools' / 'data' / 'toronto-v4.osm-source.json.gz'
MASSING_SOURCE = ROOT / 'tools' / 'data' / 'toronto-massing-v4.json.gz'
CENTRELINE_SOURCE = ROOT / 'tools' / 'data' / 'toronto-centreline-v4.json.gz'
SKYLINE_OUTPUT = ROOT / 'public' / 'data' / 'toronto-skyline.json'
OVERVIEW_OUTPUT = ROOT / 'public' / 'data' / 'toronto-overview.json'
STREETCAR_OUTPUT = ROOT / 'public' / 'data' / 'toronto-streetcar.json'  # spec 0099
LANDMARKS_OUTPUT = ROOT / 'public' / 'data' / 'toronto-landmarks.json'
# Spec 0019: the HRDEM crop under the whole corridor (public/data/toronto-terrain.json).
TERRAIN_BBOX = (43.6370, -79.4740, 43.6760, -79.3720)
CONTEXT_DIR = ROOT / 'public' / 'data' / 'toronto-context'
# Fixed sector grid in the local frame (stable ids whatever the box): toronto:<col>:<row>.
SECTOR_SIZE = 200
TREES_SOURCE = ROOT / 'tools' / 'data' / 'toronto-street-trees.json.gz'
# Spec 0018: City of Toronto Sidewalk Inventory, which side of each centreline block has a sidewalk.
SIDEWALK_SOURCE = ROOT / 'tools' / 'data' / 'toronto-sidewalk-inventory.json.gz'
INVENTORY_ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street'}
# SDWLK_Code: 1 south, 2 north, 4 west, 5 east, 7 both. 3 (none or partial), 6, 10-13 say nothing usable.
INVENTORY_SIDES = {1: [(0, 1)], 2: [(0, -1)], 4: [(-1, 0)], 5: [(1, 0)], 7: 'both'}
CONTEXT_BBOX = (43.6505, -79.4740, 43.6605, -79.4465)
HOUSES = {'house', 'detached', 'semidetached_house', 'terrace', 'bungalow'}
CONTEXT_ROADS = {'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street'}
CONTEXT_WALKS = {'footway', 'path', 'pedestrian', 'cycleway', 'steps'}
OUTPUT = ROOT / 'public' / 'data' / 'toronto-city.osm.json'
# Spec 0072 (V6): the waterfront's own archives, read only for its sectors and its data file.
WATERFRONT = {key: ROOT / 'tools' / 'data' / f'toronto-waterfront{suffix}.json.gz' for key, suffix in
              (('osm', '.osm-source'), ('trees', '-trees'), ('sidewalks', '-sidewalks'), ('massing', '-massing'))}
ISLANDS_SOURCE = ROOT / 'tools' / 'data' / 'toronto-islands.osm-source.json.gz'  # spec 0074 (V8)
# Spec 0077 (V11): Midtown (Eglinton and St Clair West), OSM and street trees (tools/fetch_toronto_midtown.py).
# Merged under the others, so the older archives win where they overlap and the approved areas do not change.
MIDTOWN_SOURCE = ROOT / 'tools' / 'data' / 'toronto-midtown.osm-source.json.gz'
MIDTOWN_TREES = ROOT / 'tools' / 'data' / 'toronto-midtown-trees.json.gz'
# Spec 0083 (V15): Chinatown and Baldwin Village (tools/fetch_toronto_chinatown.py), merged under the older archives.
CHINATOWN_SOURCE = ROOT / 'tools' / 'data' / 'toronto-chinatown.osm-source.json.gz'
# Its ways east of McCaul St / St Patrick St (lon −79.3915) are left out: the approved V4 sectors along University Ave
# keep their own (older) download, and newer OSM edits there (John St split into new ways) would double their streets.
CHINATOWN_EAST = -79.3915


def chinatown_keep(element, nodes):
    if element['type'] != 'way':
        return True
    return any(n in nodes and nodes[n]['lon'] <= CHINATOWN_EAST for n in element.get('nodes', []))
# Spec 0087: St Clair Ave from the Midtown archive's east edge (lon -79.406, x 4752) to Yonge St (tools/fetch_toronto_stclair.py), merged
# under the older archives. Only ways with a node east of the old edge are added, so a way split in two by a newer OSM edit cannot
# double a street the old archive already holds.
STCLAIR_SOURCE = ROOT / 'tools' / 'data' / 'toronto-stclair.osm-source.json.gz'
STCLAIR_WEST = -79.4062


def stclair_keep(element, nodes):
    if element['type'] != 'way':
        return True
    return any(n in nodes and nodes[n]['lon'] >= STCLAIR_WEST for n in element.get('nodes', []))


# Spec 0085 (V15.02): 6 Parkwood Ave to Casa Loma (tools/fetch_toronto_casa_loma.py), merged under the older archives.
CASA_LOMA_SOURCE = ROOT / 'tools' / 'data' / 'toronto-casa-loma.osm-source.json.gz'
CASA_LOMA_TREES = ROOT / 'tools' / 'data' / 'toronto-casa-loma-trees.json.gz'
# North of 43.6810 (the Parkwood box of spec 0077 and St Clair Ave W) it adds nothing: a way with no node south of that
# line, and a tagged node north of it, are left out, so the approved Parkwood and St Clair W sectors keep their own
# download (a newer edit that splits a way or moves a crossing node there would double or shift it).
CASA_LOMA_NORTH = 43.6810


def casa_loma_keep(element, nodes):
    if element['type'] == 'node':
        return not element.get('tags') or element['lat'] < CASA_LOMA_NORTH
    if element['type'] != 'way':
        return True
    return any(n in nodes and nodes[n]['lat'] < CASA_LOMA_NORTH for n in element.get('nodes', []))


# Spec 0085 (revisão 1): Forest Hill Village (tools/fetch_toronto_forest_hill.py), north of the Midtown archive's Parkwood
# box (north edge 43.6885). Same rule mirrored: only what reaches north of that line is added.
FOREST_HILL_SOURCE = ROOT / 'tools' / 'data' / 'toronto-forest-hill.osm-source.json.gz'
FOREST_HILL_TREES = ROOT / 'tools' / 'data' / 'toronto-forest-hill-trees.json.gz'
FOREST_HILL_SOUTH = 43.6885


def forest_hill_keep(element, nodes):
    if element['type'] == 'node':
        return not element.get('tags') or element['lat'] >= FOREST_HILL_SOUTH
    if element['type'] != 'way':
        return True
    return any(n in nodes and nodes[n]['lat'] >= FOREST_HILL_SOUTH for n in element.get('nodes', []))
# Spec 0089: the area between Midtown (Yonge & Eglinton) and St Clair West / Forest Hill (tools/fetch_toronto_midtown_fill.py), merged
# under *all* the older archives (first in the `under` list, so any of them wins on a shared id). Only what reaches outside the
# older archives' boxes is added: a way with no node outside them, and a tagged node inside them, are left out, so the approved
# Midtown, St Clair and Forest Hill sectors keep their own download.
FILL_SOURCE = ROOT / 'tools' / 'data' / 'toronto-midtown-fill.osm-source.json.gz'
FILL_TREES = ROOT / 'tools' / 'data' / 'toronto-midtown-fill-trees.json.gz'
FILL_OLD_BOXES = ((43.7020, -79.4065, 43.7135, -79.3895), (43.7025, -79.4095, 43.7075, -79.4065),  # Eglinton, Eglinton West
                  (43.6989, -79.4010, 43.7030, -79.3935), (43.6954, -79.4005, 43.7004, -79.3925),  # Yonge at Manor Rd, at Davisville
                  (43.6810, -79.4190, 43.6885, -79.4060), (43.6838, -79.4075, 43.6918, -79.3915),  # Parkwood, St Clair Ave
                  (43.6878, -79.4190, 43.6935, -79.4060))  # Forest Hill Village


def fill_outside(node):
    return not any(s <= node['lat'] <= n and w <= node['lon'] <= e for s, w, n, e in FILL_OLD_BOXES)


def fill_keep(element, nodes):
    if element['type'] == 'node':
        return not element.get('tags') or fill_outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and fill_outside(nodes[n]) for n in element.get('nodes', []))


# Spec 0089 (revisão 1): between Casa Loma and the Bloor St corridor (tools/fetch_toronto_annex.py), merged under everything. The V4 corridor
# archive (tiles up to 43.673, and 43.676 east of -79.399) wins where it overlaps, as does the Casa Loma archive; only what reaches outside their
# boxes is added.
ANNEX_SOURCE = ROOT / 'tools' / 'data' / 'toronto-annex.osm-source.json.gz'
ANNEX_TREES = ROOT / 'tools' / 'data' / 'toronto-annex-trees.json.gz'
ANNEX_OLD_BOXES = ((43.6658, -79.4340, 43.6730, -79.3840), (43.6730, -79.3990, 43.6760, -79.3890),  # V4 corridor tiles
                   (43.6745, -79.4190, 43.6865, -79.4030), (43.6838, -79.4075, 43.6918, -79.3915))  # Casa Loma, St Clair Ave


def annex_keep(element, nodes):
    outside = lambda n: not any(s <= n['lat'] <= nn and w <= n['lon'] <= e for s, w, nn, e in ANNEX_OLD_BOXES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))


# Spec 0089 (revisão 2): west of Bathurst St, Dufferin St to the Annex archive (tools/fetch_toronto_west.py), merged under everything.
WEST_SOURCE = ROOT / 'tools' / 'data' / 'toronto-west.osm-source.json.gz'
WEST_TREES = ROOT / 'tools' / 'data' / 'toronto-west-trees.json.gz'
WEST_OLD_BOXES = (*ANNEX_OLD_BOXES, *FILL_OLD_BOXES, (43.6690, -79.4215, 43.6840, -79.3880), (43.6905, -79.4215, 43.7035, -79.3895))  # + the Annex and fill archives


def west_keep(element, nodes):
    outside = lambda n: not any(s <= n['lat'] <= nn and w <= n['lon'] <= e for s, w, nn, e in WEST_OLD_BOXES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))



# Spec 0095: north of the west and fill archives, Dufferin St to the Midtown Eglinton box (tools/fetch_toronto_north_west.py), merged under
# everything (first in the `under` list): Eglinton Ave W between Bathurst St and the Eglinton West strip ended in a lawn. Only what reaches
# outside the older archives is added.
NORTH_WEST_SOURCE = ROOT / 'tools' / 'data' / 'toronto-north-west.osm-source.json.gz'
NORTH_WEST_TREES = ROOT / 'tools' / 'data' / 'toronto-north-west-trees.json.gz'
NORTH_WEST_OLD_BOXES = (*WEST_OLD_BOXES, (43.6690, -79.4400, 43.7035, -79.4215))  # + the west archive


def north_west_keep(element, nodes):
    outside = lambda n: not any(s <= n['lat'] <= nn and w <= n['lon'] <= e for s, w, nn, e in NORTH_WEST_OLD_BOXES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))


# Spec 0109: Yonge St and Sheppard Ave (North York Centre), 4 km north of the Midtown archives (tools/fetch_toronto_yonge_sheppard.py), merged
# under all of them. Nothing overlaps; only what lies north of Highway 401 is kept.
YONGE_SHEPPARD_SOURCE = ROOT / 'tools' / 'data' / 'toronto-yonge-sheppard.osm-source.json.gz'
YONGE_SHEPPARD_TREES = ROOT / 'tools' / 'data' / 'toronto-yonge-sheppard-trees.json.gz'
YONGE_SHEPPARD_MASSING = ROOT / 'tools' / 'data' / 'toronto-yonge-sheppard-massing.json.gz'
YONGE_SHEPPARD_SOUTH = 43.7520


def yonge_sheppard_keep(element, nodes):
    if element['type'] == 'node':
        return element['lat'] >= YONGE_SHEPPARD_SOUTH
    return element['type'] != 'way' or any(n in nodes and nodes[n]['lat'] >= YONGE_SHEPPARD_SOUTH for n in element.get('nodes', []))


# Spec 0114: Riverdale Park, the Don Valley and what its lookout sees (tools/fetch_toronto_riverdale.py), merged under everything. Only what
# reaches east of the older archives (they end near 79.372 W) is kept.
RIVERDALE_SOURCE = ROOT / 'tools' / 'data' / 'toronto-riverdale.osm-source.json.gz'
RIVERDALE_TREES = ROOT / 'tools' / 'data' / 'toronto-riverdale-trees.json.gz'
RIVERDALE_MASSING = ROOT / 'tools' / 'data' / 'toronto-riverdale-massing.json.gz'
RIVERDALE_WEST = -79.3715


def riverdale_keep(element, nodes):
    if element['type'] == 'node':
        return not element.get('tags') or element['lon'] >= RIVERDALE_WEST
    return element['type'] != 'way' or any(n in nodes and nodes[n]['lon'] >= RIVERDALE_WEST for n in element.get('nodes', []))


# Spec 0119: downtown east of University Ave, Yonge St from King St to Rosedale and on east to the Don Valley (tools/fetch_toronto_downtown_east.py), merged
# under everything (first in the `under` list, so even the Riverdale archive wins on a shared id). The V4 corridor tiles and the Chinatown archive win where
# they overlap: only what reaches outside them, and west of the Riverdale archive (lon -79.3715), is added.
DOWNTOWN_EAST_SOURCE = ROOT / 'tools' / 'data' / 'toronto-downtown-east.osm-source.json.gz'
DOWNTOWN_EAST_TREES = ROOT / 'tools' / 'data' / 'toronto-downtown-east-trees.json.gz'
DOWNTOWN_EAST_MASSING = ROOT / 'tools' / 'data' / 'toronto-downtown-east-massing.json.gz'
DOWNTOWN_EAST_V4_TILES = (  # the V4 corridor's tiles (lon w, lat s, lon e, lat n) east of Queen's Park, from toronto-v4.osm-source.json.gz
    (-79.389, 43.637, -79.384, 43.6406), (-79.384, 43.637, -79.379, 43.6406), (-79.389, 43.6406, -79.384, 43.6442), (-79.384, 43.6406, -79.379, 43.6442),
    (-79.379, 43.6406, -79.374, 43.6442), (-79.389, 43.6442, -79.384, 43.6478), (-79.384, 43.6442, -79.379, 43.6478), (-79.379, 43.6442, -79.374, 43.6478),
    (-79.374, 43.6442, -79.372, 43.6478), (-79.389, 43.6478, -79.384, 43.6514), (-79.384, 43.6478, -79.379, 43.6514), (-79.379, 43.6478, -79.374, 43.6514),
    (-79.389, 43.6514, -79.384, 43.655), (-79.384, 43.6514, -79.379, 43.655), (-79.389, 43.655, -79.384, 43.6586), (-79.384, 43.655, -79.379, 43.6586),
    (-79.389, 43.6586, -79.384, 43.6622), (-79.384, 43.6586, -79.379, 43.6622), (-79.389, 43.6622, -79.384, 43.6658), (-79.389, 43.6658, -79.384, 43.6694),
    (-79.389, 43.6694, -79.384, 43.673), (-79.394, 43.637, -79.389, 43.676),  # the column west of -79.389 (University Ave)
    (-79.4040, 43.6480, -79.3875, 43.6595))  # + the Chinatown archive (spec 0083)
DOWNTOWN_EAST_EAST = -79.3715


def downtown_east_keep(element, nodes):
    outside = lambda n: n['lon'] < DOWNTOWN_EAST_EAST and not any(w <= n['lon'] <= e and s <= n['lat'] <= nn for w, s, e, nn in DOWNTOWN_EAST_V4_TILES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))


# Spec 0133: Exhibition Place, Fort York and Bathurst Quay (tools/fetch_toronto_cne.py), merged last (a (path, keep, 'last') file only adds the ids the others lack).
# Only what reaches south of the spec 0102 archive (lat 43.6370) is kept, so no approved sector changes.
CNE_SOURCE = ROOT / 'tools' / 'data' / 'toronto-cne.osm-source.json.gz'
CNE_TREES = ROOT / 'tools' / 'data' / 'toronto-cne-trees.json.gz'
CNE_MASSING = ROOT / 'tools' / 'data' / 'toronto-cne-massing.json.gz'
CNE_NORTH = 43.6372


def cne_keep(element, nodes):
    south = lambda n: n['lat'] < CNE_NORTH
    if element['type'] == 'node':
        return not element.get('tags') or south(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and south(nodes[n]) for n in element.get('nodes', []))


# Spec 0138: Spadina Ave from Richmond St to the rail corridor, a strip none of the older archives covered (tools/fetch_toronto_spadina.py), so the
# avenue and its streetcar tracks broke off there. Merged last. Only its streets, walks, tracks and what stands on them: its blocks are not built yet.
SPADINA_SOURCE = ROOT / 'tools' / 'data' / 'toronto-spadina.osm-source.json.gz'
SPADINA_BOX = (43.6406, -79.3990, 43.6480, -79.3940)  # (south, west, north, east)


def spadina_keep(element, nodes):
    tags = element.get('tags') or {}
    inside = lambda n: SPADINA_BOX[0] <= n['lat'] <= SPADINA_BOX[2] and SPADINA_BOX[1] <= n['lon'] <= SPADINA_BOX[3]
    if element['type'] == 'node':
        # The furniture and signals of the street, and every node its ways run through; no businesses, whose buildings are not here.
        return not tags or not tags.get('shop') and tags.get('amenity') not in STOREFRONT_AMENITIES
    if element['type'] != 'way':
        return False
    return ('highway' in tags or tags.get('railway') == 'tram') and any(n in nodes and inside(nodes[n]) for n in element.get('nodes', []))


# Spec 0102: south of Bloor St W, Lansdowne Ave to Spadina Ave, down to the terrain's south edge (tools/fetch_toronto_south.py), merged under
# everything (first in the `under` list). The V4 corridor tiles (runs of tiles within 750 m of Bloor St) win where they overlap; only what reaches
# outside them is added.
SOUTH_SOURCE = ROOT / 'tools' / 'data' / 'toronto-south.osm-source.json.gz'
SOUTH_TREES = ROOT / 'tools' / 'data' / 'toronto-south-trees.json.gz'
SOUTH_OLD_BOXES = ((43.6514, -79.454, 43.6550, -79.439), (43.6550, -79.454, 43.6586, -79.419), (43.6586, -79.454, 43.6622, -79.404),
                   (43.6622, -79.454, 43.6658, -79.404), (43.6658, -79.434, 43.6694, -79.404),  # V4 corridor tiles
                   (43.6480, -79.4040, 43.6595, -79.3875))  # the Chinatown archive (spec 0083)


def south_keep(element, nodes):
    outside = lambda n: not any(s <= n['lat'] <= nn and w <= n['lon'] <= e for s, w, nn, e in SOUTH_OLD_BOXES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))


# Spec 0096: east of the Midtown Eglinton box, Eglinton Ave E from Mount Pleasant Rd to Bayview Ave (tools/fetch_toronto_eglinton_east.py), merged
# under everything (first in the `under` list): the map ended a few hundred metres east of Yonge St. Only what reaches outside the older archives is added.
EGLINTON_EAST_SOURCE = ROOT / 'tools' / 'data' / 'toronto-eglinton-east.osm-source.json.gz'
EGLINTON_EAST_TREES = ROOT / 'tools' / 'data' / 'toronto-eglinton-east-trees.json.gz'
EGLINTON_EAST_OLD_BOXES = (*NORTH_WEST_OLD_BOXES, (43.7035, -79.4400, 43.7135, -79.4065))  # + the north-west archive


def eglinton_east_keep(element, nodes):
    outside = lambda n: not any(s <= n['lat'] <= nn and w <= n['lon'] <= e for s, w, nn, e in EGLINTON_EAST_OLD_BOXES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))

# Spec 0097: north of the Midtown and Eglinton East archives, Mount Pleasant Rd past Eglinton Ave, Sherwood Park and the streets around it
# (tools/fetch_toronto_sherwood.py), merged under everything (first in the `under` list). Only what reaches north of the older archives (43.7135 N) is added.
SHERWOOD_SOURCE = ROOT / 'tools' / 'data' / 'toronto-sherwood.osm-source.json.gz'
SHERWOOD_TREES = ROOT / 'tools' / 'data' / 'toronto-sherwood-trees.json.gz'
SHERWOOD_OLD_BOXES = ((43.5000, -79.6000, 43.7135, -79.2000),)  # every older archive ends at 43.7135 N


def sherwood_keep(element, nodes):
    outside = lambda n: not any(s <= n['lat'] <= nn and w <= n['lon'] <= e for s, w, nn, e in SHERWOOD_OLD_BOXES)
    if element['type'] == 'node':
        return not element.get('tags') or outside(element)
    if element['type'] != 'way':
        return True
    return any(n in nodes and outside(nodes[n]) for n in element.get('nodes', []))


TERRAIN_FILE = ROOT / 'public' / 'data' / 'toronto-terrain.json'
WATERFRONT_OUTPUT = ROOT / 'public' / 'data' / 'toronto-waterfront.json'
# The terrain crop's southern edge after the V6 extension (same 8 m lattice as before).
TERRAIN_SOUTH_V6 = 43.633761992619924
TERRAIN_SOUTH_V8 = 43.611311808118074  # spec 0074 + 0075 + 0076 (V10): 900 rows, down to Gibraltar Point (tools/extend_terrain_islands.py)
TERRAIN_EAST_V10 = -79.33396105160662   # spec 0076: 1411 columns, east to Ward's Island and the Eastern Gap
# Same origin as the High Park snapshots: one coordinate system for both scenes.
ORIGIN = {'lat': 43.65235, 'lon': -79.465}
# South: the gate's pedestrian opening, just inside the park (unchanged since 0015). West: Quebec Ave.
# Spec 0018: north and east grow from the High Park Station block (43.655156, -79.4635) to past
# Dundas West Station: Keele St, Parkside Dr, Indian Grove/Rd and Bloor/Dundas with their first
# cross streets (about 1.5 km x 530 m).
BBOX = (43.6532, -79.468, 43.6580, -79.4500)

# Street objects placed only where mapped. Value is the game type.
STREET_POINTS = {('railway', 'subway_entrance'): 'subway_entrance', ('railway', 'station'): 'station',
                 ('highway', 'traffic_signals'): 'traffic_signals', ('highway', 'crossing'): 'crossing',
                 ('highway', 'bus_stop'): 'bus_stop', ('amenity', 'bicycle_rental'): 'bicycle_rental',
                 ('highway', 'street_lamp'): 'street_lamp'}
# Planting and furniture mapped inside the scene.
STRIP_POINTS = {('natural', 'tree'): 'tree', ('amenity', 'bench'): 'bench', ('amenity', 'waste_basket'): 'bin',
                ('amenity', 'bicycle_parking'): 'bicycle_parking', ('amenity', 'post_box'): 'post_box'}
# Ground-floor businesses (spec 0017): they decide which facades get a storefront and its sign.
STOREFRONT_AMENITIES = {'cafe', 'restaurant', 'ice_cream', 'pharmacy', 'dentist', 'fast_food', 'bank', 'bar', 'pub'}
POINT_TAGS = ('name', 'crossing', 'crossing:markings', 'button_operated', 'shelter', 'bench', 'entrance', 'wheelchair',
              'operator', 'network', 'route_ref', 'ref', 'capacity', 'brand', 'species', 'genus', 'leaf_type', 'diameter_crown',
              'public_transport', 'subway', 'station', 'tactile_paving', 'traffic_signals:sound', 'shop', 'amenity',
              'lamp_type', 'support', 'bicycle_parking')


def point_kind(tags):
    kind = next((name for (k, v), name in {**STREET_POINTS, **STRIP_POINTS}.items() if tags.get(k) == v), None)
    if kind is None and (tags.get('shop') or tags.get('amenity') in STOREFRONT_AMENITIES):
        return 'storefront'
    return kind


def building_parts(raw, nodes, inside):
    """building:part ways with their storey range (spec 0017), so towers keep their real massing."""
    parts = []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if tags.get('building:part') in (None, 'no') or len(ids) < 4 or ids[0] != ids[-1] or any(n not in nodes for n in ids):
            continue
        if underground(tags) or not any(inside(nodes[n]) for n in ids):
            continue
        number = lambda key: float(tags[key]) if re.fullmatch(r'\d+(?:\.\d+)?', str(tags.get(key, ''))) else None
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids]
        parts.append({'osmId': element['id'], 'part': tags['building:part'], 'levels': number('building:levels'),
                      'minLevel': number('building:min_level') or 0, 'height': number('height'),
                      'points': [[round(x, 2), round(z, 2)] for x, z in points]})
    return parts


from toronto_corridor import MIDTOWN_BOXES, YONGE_SHEPPARD_BOX, OPEN_UNDERPASSES, V5_PAVING_BOX, PAVED_SURFACES, SPORTS_BOXES, sports_kind  # noqa: E402  (spec 0043, 0077)


def underground(tags):
    return (tags.get('tunnel') not in (None, 'no') or tags.get('indoor') == 'yes' or tags.get('location') == 'underground'
            or str(tags.get('layer', '0')).startswith('-') or str(tags.get('level', '0')).startswith('-'))


def convert(raw, source_bytes):
    south, west, north, east = BBOX
    lo, hi = project(south, west, ORIGIN, rounded=False), project(north, east, ORIGIN, rounded=False)
    bounds = [lo[0], hi[1], hi[0], lo[1]]
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    inside = lambda n: south < n['lat'] <= north and west <= n['lon'] <= east
    features, omitted = [], []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if len(ids) < 2:
            continue
        if any(n not in nodes for n in ids):
            omitted.append({'id': element['id'], 'reason': 'nós ausentes na origem'})
            continue
        closed = len(ids) >= 4 and ids[0] == ids[-1]
        kind = classify(tags, closed)
        if kind is None:
            continue
        if underground(tags) or tags.get('highway') == 'proposed':
            omitted.append({'id': element['id'], 'reason': 'subterrânea, interna ou proposta'})
            continue
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids]
        if kind == 'building':
            # Whole outline for any building that reaches the scene.
            if not any(inside(nodes[n]) for n in ids):
                continue
            features.append({'kind': kind, 'osmType': 'way', 'osmId': element['id'], 'part': 1, 'name': tags.get('name', ''),
                             'tags': tags, 'points': [[round(x, 2), round(z, 2)] for x, z in points]})
            continue
        parts = (clip_line if kind in ('path', 'rail') else clip_polygon)(points, bounds)
        for part, vertices in enumerate(parts, 1):
            rounded = [[round(x, 2), round(z, 2)] for x, z in vertices]
            if len({tuple(p) for p in rounded}) < (2 if kind in ('path', 'rail') else 3):
                continue
            features.append({'kind': kind, 'osmType': 'way', 'osmId': element['id'], 'part': part,
                             'name': tags.get('name', ''), 'tags': tags, 'points': rounded})
    outlines = [f['points'] for f in features if f['kind'] == 'building']

    def in_scene_building(node):
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        hit = False
        for ring in outlines:
            hit = False
            for i in range(len(ring)):
                (ax, az), (bx, bz) = ring[i], ring[i - 1]
                if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
                    hit = not hit
            if hit:
                return True
        return False

    points = []
    for node in sorted((e for e in raw['elements'] if e['type'] == 'node' and e.get('tags')), key=lambda e: e['id']):
        tags = node['tags']
        kind = point_kind(tags)
        # A shop counts when it sits inside a building that reaches the scene (whole outlines are kept).
        if not (inside(node) or (kind == 'storefront' and in_scene_building(node))):
            continue
        if kind is None or underground(tags):
            continue
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        points.append({'osmId': node['id'], 'type': kind, 'x': round(x, 2), 'z': round(z, 2),
                       'lat': node['lat'], 'lon': node['lon'], 'tags': {k: tags[k] for k in POINT_TAGS if k in tags}})
    return {
        'version': 2, 'mode': 'osm', 'dataset': 'toronto-city', 'origin': ORIGIN,
        'bbox': [round(v, 2) for v in bounds], 'bboxWgs84': list(BBOX),
        'extractedAt': raw['extractedAt'], 'sourceUrl': raw['sourceUrl'],
        'sourceSha256': hashlib.sha256(source_bytes).hexdigest(), 'source': '© OpenStreetMap contributors',
        'license': 'ODbL 1.0 - https://www.openstreetmap.org/copyright',
        'features': features, 'points': points, 'buildingParts': building_parts(raw, nodes, inside),
        'areas': collect_areas(raw, nodes, ORIGIN, bounds),
        'barriers': collect_barriers(raw, nodes, ORIGIN, bounds),
        'coverage': {'waysByClass': {k: len({f['osmId'] for f in features if f['kind'] == k}) for k in ('path', 'building', 'green', 'water', 'rail')},
                     'pointsByType': {t: sum(p['type'] == t for p in points) for t in sorted({p['type'] for p in points})},
                     'omittedWays': omitted},
    }


def outside_box(points, bounds):
    """Parts of a polyline outside a rectangle (complement of Liang–Barsky per segment)."""
    west, north, east, south = bounds
    parts = []

    def emit(a, b):
        if a == b:
            return
        if parts and parts[-1][-1] == a:
            parts[-1].append(b)
        else:
            parts.append([a, b])
    for a, b in zip(points, points[1:]):
        dx, dz = b[0] - a[0], b[1] - a[1]
        start, end = 0., 1.
        for p, q in [(-dx, a[0]-west), (dx, east-a[0]), (-dz, a[1]-north), (dz, south-a[1])]:
            if p < 0:
                start = max(start, q/p)
            elif p > 0:
                end = min(end, q/p)
            elif q < 0:
                end = -1
        if start >= end:
            emit(a, b)
            continue
        if start > 0:
            emit(a, [a[0]+dx*start, a[1]+dz*start])
        if end < 1:
            emit([a[0]+dx*end, a[1]+dz*end], b)
    return parts


def number(value):
    return float(value) if re.fullmatch(r'\d+(?:\.\d+)?', str(value or '')) else None


def context_layer(raw, source_bytes, trees_body, scene_bounds, scene_ids, scene_trees, region=None, heights=None):
    """Buildings, roads, walks, woods and trees around the scene (spec 0017, iteration 3).
    Spec 0019: `region` (a set of sector ids) widens it to the V4 corridor's context sectors, and
    `heights(ring)` adds the 3D Massing height of each building."""
    south, west, north, east = CONTEXT_BBOX
    lo, hi = project(south, west, ORIGIN, rounded=False), project(north, east, ORIGIN, rounded=False)
    bounds = [lo[0], hi[1], hi[0], lo[1]]
    if region:
        boxes = [sector_bounds(sid) for sid in region]
        bounds = [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)]
    in_region = (lambda x, z: sector_of(x, z) in region) if region else (lambda x, z: bounds[0] <= x <= bounds[2] and bounds[1] <= z <= bounds[3])
    sw, sn, se, ss = scene_bounds
    in_scene = lambda x, z: sw <= x <= se and sn <= z <= ss
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    r2 = lambda pts: [[round(x, 2), round(z, 2)] for x, z in pts]
    buildings, roads, walks, woods = [], [], [], []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if len(ids) < 2 or any(n not in nodes for n in ids) or underground(tags):
            continue
        # Spec 0018: a scene street crossing the box edge keeps its outside part here (it was dropped
        # whole, so Bloor St W stopped dead at the south-west edge); scene buildings stay out.
        if element['id'] in scene_ids and not tags.get('highway'):
            continue
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids]
        closed = len(ids) >= 4 and ids[0] == ids[-1]
        if tags.get('building') and tags['building'] != 'no' and closed:
            if region:
                cx, cz = sum(p[0] for p in points[:-1]) / (len(points) - 1), sum(p[1] for p in points[:-1]) / (len(points) - 1)
                if any(in_scene(x, z) for x, z in points) or not in_region(cx, cz):
                    continue
            elif any(in_scene(x, z) for x, z in points) or not any(bounds[0] <= x <= bounds[2] and bounds[1] <= z <= bounds[3] for x, z in points):
                continue
            item = {'osmId': element['id'], 'building': tags['building'], 'levels': number(tags.get('building:levels')),
                    'height': number(tags.get('height')), 'roofShape': tags.get('roof:shape'), 'name': tags.get('name', ''),
                    'shop': tags.get('shop'), 'amenity': tags.get('amenity'), 'points': r2(points)}
            massing = heights(points[:-1]) if heights else None
            if massing:
                item['massingHeight'] = massing['height']
            buildings.append(item)
            continue
        highway = tags.get('highway')
        if highway in CONTEXT_ROADS or highway in CONTEXT_WALKS:
            if tags.get('area') == 'yes' or highway == 'proposed':
                continue
            for part in clip_line(points, bounds):
                for piece in outside_box(part, scene_bounds):
                    if len(piece) >= 2:
                        item = {'osmId': element['id'], 'highway': highway, 'points': r2(piece)}
                        for key in ('lanes', 'width', 'footway', 'surface', 'name', 'service', 'sidewalk', 'sidewalk:both', 'sidewalk:left', 'sidewalk:right'):
                            if key in tags:
                                item[key] = tags[key]
                        (roads if highway in CONTEXT_ROADS else walks).append(item)
            continue
        if closed and (tags.get('natural') == 'wood' or tags.get('landuse') == 'forest'):
            for ring in clip_polygon(points, bounds):
                woods.append({'osmId': element['id'], 'points': r2(ring)})
    # Trees: OSM natural=tree outside the scene, plus the City street trees anywhere in the box.
    trees = []
    for node in sorted((e for e in raw['elements'] if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree'), key=lambda e: e['id']):
        x, z = project(node['lat'], node['lon'], ORIGIN, rounded=False)
        if in_scene(x, z) or not in_region(x, z):
            continue
        tags = node['tags']
        trees.append({'source': 'osm', 'id': node['id'], 'x': round(x, 2), 'z': round(z, 2), 'leaf': tags.get('leaf_type'),
                      'species': tags.get('species') or tags.get('genus'), 'dbh': None})
    known = [(t['x'], t['z']) for t in trees] + [(t['x'], t['z']) for t in scene_trees]
    grid = {}
    for x, z in known:
        grid.setdefault((int(x // 3), int(z // 3)), []).append((x, z))
    duplicates = 0
    for tree in trees_body['trees']:
        x, z = project(tree['lat'], tree['lon'], ORIGIN, rounded=False)
        if region and not (in_scene(x, z) or in_region(x, z)):
            continue
        near = [q for i in (-1, 0, 1) for j in (-1, 0, 1) for q in grid.get((int(x // 3) + i, int(z // 3) + j), [])]
        if any((qx - x) ** 2 + (qz - z) ** 2 < 9 for qx, qz in near):
            duplicates += 1
            continue
        trees.append({'source': 'toronto', 'id': tree['id'], 'x': round(x, 2), 'z': round(z, 2), 'leaf': None,
                      'species': tree['species'], 'dbh': number(tree['dbh']), 'inScene': in_scene(x, z)})
    return {
        'bbox': [round(v, 2) for v in bounds], 'bboxWgs84': list(CONTEXT_BBOX),
        'sources': [{'name': '© OpenStreetMap contributors', 'license': 'ODbL 1.0 - https://www.openstreetmap.org/copyright',
                     'url': raw['sourceUrl'], 'extractedAt': raw['extractedAt'], 'sha256': hashlib.sha256(source_bytes).hexdigest()},
                    {'name': trees_body['source'], 'license': trees_body['license'], 'attribution': trees_body['attribution'],
                     'url': trees_body['datasetUrl'], 'extractedAt': trees_body['extractedAt']}],
        'buildings': buildings, 'roads': roads, 'walks': walks, 'woods': woods, 'trees': trees,
        'coverage': {'buildings': len(buildings), 'houses': sum(b['building'] in HOUSES for b in buildings), 'roads': len(roads),
                     'walks': len(walks), 'woods': len(woods), 'osmTrees': sum(t['source'] == 'osm' for t in trees),
                     'cityTrees': sum(t['source'] == 'toronto' for t in trees),
                     'cityTreesInScene': sum(bool(t.get('inScene')) for t in trees), 'cityTreeDuplicatesDropped': duplicates},
    }


def shape_key(shape):
    return (round(shape['parts'][0][0][0], 6), round(shape['parts'][0][0][1], 6), len(shape['parts'][0]))


def massing_keys(massing):
    return {shape_key(x) for x in massing['shapes'] if x.get('parts') and x['parts'][0]}


def merge_sources(paths, under=()):
    """OSM responses merged by (type, id); a later file wins (it is the more recent download).
    `under` (spec 0077): files whose elements never replace those of `paths` (only add new ones)."""
    elements, urls, digest = {}, [], hashlib.sha256()
    # Spec 0119: a (path, keep, 'last') file is read after all the others and only adds the elements they lack: it never moves an
    # element in the merged order (the order sets the numbering of the crossings made later), nor replaces one.
    last = [u for u in under if isinstance(u, tuple) and len(u) > 2]
    for path in [*(u for u in under if u not in last), *paths, *last]:
        path, keep, *mode = path if isinstance(path, tuple) else (path, None)  # spec 0083: (path, keep(element, nodes))
        data = gzip.decompress(path.read_bytes())
        digest.update(data)
        raw = json.loads(data)
        urls.append({'url': raw['sourceUrl'], 'extractedAt': raw['extractedAt'], 'sha256': hashlib.sha256(data).hexdigest()})
        own = {e['id']: e for e in raw['elements'] if e['type'] == 'node'} if keep else None
        for element in raw['elements']:
            if keep and not keep(element, own):
                continue
            if mode and (element['type'], element['id']) in elements:
                continue
            elements[(element['type'], element['id'])] = element
    first = json.loads(gzip.decompress(paths[0].read_bytes()))  # `under` files come first in the loop, never as the source URL
    merged = {'elements': list(elements.values()), 'sourceUrl': first['sourceUrl'],
              'extractedAt': max(u['extractedAt'] for u in urls)}
    return merged, digest.digest(), urls


def sector_of(x, z):
    return f'toronto:{int(x // SECTOR_SIZE)}:{int(z // SECTOR_SIZE)}'


def sector_bounds(sector_id):
    _, col, row = sector_id.split(':')
    col, row = int(col), int(row)
    return [col * SECTOR_SIZE, row * SECTOR_SIZE, (col + 1) * SECTOR_SIZE, (row + 1) * SECTOR_SIZE]


def cells(bounds):
    west, north, east, south = bounds
    return [f'toronto:{c}:{r}' for c in range(int(west // SECTOR_SIZE), int(east // SECTOR_SIZE) + 1)
            for r in range(int(north // SECTOR_SIZE), int(south // SECTOR_SIZE) + 1)]


def overlaps(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def split_context(context, scene_bounds, region=None):
    """Spec 0018: the surroundings by sector; lines and woods are clipped to each sector.
    Spec 0019: with `region`, only those sectors get a file (the corridor's playable sectors have
    their own, richer files)."""
    r2 = lambda pts: [[round(x, 2), round(z, 2)] for x, z in pts]
    out = {}
    sink = {'buildings': [], 'roads': [], 'walks': [], 'woods': [], 'trees': []}
    bucket = lambda sid: out.setdefault(sid, {'buildings': [], 'roads': [], 'walks': [], 'woods': [], 'trees': []}) if region is None or sid in region \
        else {k: [] for k in sink}
    for building in context['buildings']:
        xs, zs = [p[0] for p in building['points']], [p[1] for p in building['points']]
        bucket(sector_of(sum(xs) / len(xs), sum(zs) / len(zs)))['buildings'].append(building)
    for key, clip in (('roads', clip_line), ('walks', clip_line), ('woods', clip_polygon)):
        for item in context[key]:
            xs, zs = [p[0] for p in item['points']], [p[1] for p in item['points']]
            for sid in cells([min(xs), min(zs), max(xs), max(zs)]):
                for part in clip(item['points'], sector_bounds(sid)):
                    if len(part) >= (2 if clip is clip_line else 3):
                        bucket(sid)[key].append({**item, 'points': r2(part)})
    for tree in context['trees']:
        if not tree.get('inScene'):
            bucket(sector_of(tree['x'], tree['z']))['trees'].append(tree)
    return out


def sector_manifest(scene_bounds, context_bounds, files, playable=None, region=None, reserved=None):
    """Spec 0019: the 0018 grid plus the V4 corridor: `playable` sectors (walkable, a rich file),
    context sectors and `reserved` ones (the CN Tower district, V5)."""
    ids = set(cells(context_bounds)) if region is None else set(cells(scene_bounds)) | (playable or set()) | region
    sectors = []
    for sid in sorted(ids, key=lambda i: tuple(int(v) for v in i.split(':')[1:])):
        bounds = sector_bounds(sid)
        status = 'playable' if overlaps(bounds, scene_bounds) or sid in (playable or ()) else 'reserved' if sid in (reserved or ()) else 'context'
        entry = {'id': sid, 'bounds': bounds, 'status': status,
                 'context': f'data/toronto-context/{sid.replace(":", "_")}.json' if sid in files else None}
        if playable and sid in playable:
            entry['corridor'] = True
        sectors.append(entry)
    return sectors


def project_bbox(box):
    south, west, north, east = box
    lo, hi = project(south, west, ORIGIN, rounded=False), project(north, east, ORIGIN, rounded=False)
    return [lo[0], hi[1], hi[0], lo[1]]


# Spec 0096: the avenues with moving cars (src/toronto-traffic.js `avenueTrafficPlan`).
AVENUE_TRAFFIC = ('Eglinton Avenue West', 'Eglinton Avenue East')
CROSS_TRAFFIC = ('Yonge Street', 'Sheppard Avenue West', 'Sheppard Avenue East')  # spec 0109 (revisão 2), inside YONGE_SHEPPARD_BOX
YONGE_DOWNTOWN_BOX = (6280, -1985, 7100, 615)  # spec 0127: Yonge St from Bloor St (its cars have their own plan) to Front St
BLOOR_TRAFFIC = ('Bloor Street West', 'Bloor Street East')  # spec 0115: outside the scene's own box, whose stretch is in `features`


def overview(context, corridor=None, surroundings=None):
    """Named streets of the surroundings for the global map, simplified to about 3 m.
    Spec 0019: also the V4 corridor's streets and walks (`walk: true`), for the map."""
    roads = []
    items = [(road, False) for road in context['roads']]
    if corridor:
        for _, body in sorted(corridor.items()):
            items += [(road, False) for road in body['roads']] + [(walk, True) for walk in body['walks']]
    for road, walk in items:
        if not walk and road['highway'] not in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified'):
            continue
        if walk and road['highway'] not in ('footway', 'pedestrian', 'path', 'steps'):
            continue
        points = [road['points'][0]]
        for point in road['points'][1:]:
            if (point[0] - points[-1][0]) ** 2 + (point[1] - points[-1][1]) ** 2 > 9:
                points.append(point)
        if points[-1] != road['points'][-1]:
            points.append(road['points'][-1])
        item = {'name': road.get('name', ''), 'highway': road['highway'], 'points': [[round(x), round(z)] for x, z in points]}
        if not walk:
            # Spec 0185: what the ambient cars (src/ambient-traffic.js) need: the way they may drive and the stretches that are not at ground level.
            if road.get('oneway') == '-1':
                item['points'].reverse()
            if road.get('oneway') in ('yes', 'true', '1', '-1') or road.get('junction') in ('roundabout', 'circular'):
                item['oneway'] = 1
            if road.get('bridge') not in (None, 'no') or road.get('tunnel') not in (None, 'no') or str(road.get('layer', '0')) not in ('0', '-1'):
                item['elevated'] = 1
        if walk:
            item['walk'] = True
            if str(road.get('layer', '0')) not in ('0', '-1') and road.get('bridge') not in (None, 'no'):
                item['layer'] = str(road['layer'])  # spec 0043: an elevated walk is not a ground route
        roads.append(item)
    # Spec 0096: the carriageways of the finished avenues (src/street-tidy.js), at full precision with their tags, for the cars that drive them.
    drives, cross = [], []
    bw, bn, be, bs = YONGE_SHEPPARD_BOX
    for _, body in sorted((corridor or {}).items()):
        for road in body['roads']:
            if road.get('name') in CROSS_TRAFFIC and road['highway'] in ('primary', 'secondary') and len(road['points']) >= 2 and all(bw <= x <= be and bn <= z <= bs for x, z in road['points']):
                cross.append({'osmId': road['osmId'], 'tags': {k: v for k, v in road.items() if k not in ('osmId', 'points')}, 'points': road['points']})
            if road.get('name') in AVENUE_TRAFFIC and road['highway'] in ('primary', 'secondary') and road.get('oneway') != 'yes' and len(road['points']) >= 2:
                drives.append({'osmId': road['osmId'], 'tags': {k: v for k, v in road.items() if k not in ('osmId', 'points')}, 'points': road['points']})
    # The surroundings overlap the corridor and lack its cycle lane tags: each sector gives its own clipped piece, the corridor's where it has one.
    sectors = {**(surroundings or {}), **(corridor or {})}
    bloor = [{'osmId': road['osmId'], 'tags': {k: v for k, v in road.items() if k not in ('osmId', 'points') and not k.startswith('inventory')}, 'points': road['points']}
             for _, body in sorted(sectors.items()) for road in body['roads']
             if road.get('name') in BLOOR_TRAFFIC and road['highway'] == 'primary' and road.get('oneway') != 'yes' and len(road['points']) >= 2]
    yw, yn, ye, ys = YONGE_DOWNTOWN_BOX
    yonge = [{'osmId': road['osmId'], 'tags': {k: v for k, v in road.items() if k not in ('osmId', 'points') and not k.startswith('inventory')}, 'points': road['points']}
             for _, body in sorted(sectors.items()) for road in body['roads']
             if road.get('name') == 'Yonge Street' and road['highway'] == 'primary' and len(road['points']) >= 2 and all(yw <= x <= ye and yn <= z <= ys for x, z in road['points'])]
    return {'roads': roads, **({'drives': drives} if drives else {}), **({'crossDrives': cross} if cross else {}), **({'bloorDrives': bloor} if bloor else {}), **({'yongeDrives': yonge} if yonge else {})}


def sidewalk_index(body):
    """Inventory segments in the local frame, with the sides that have a sidewalk.
    Spec 0019: a grid of them (the corridor's inventory has thousands of segments)."""
    index = []
    for segment in body['segments']:
        for part in segment['parts']:
            points = [project(lat, lon, ORIGIN, rounded=False) for lon, lat in part]
            if len(points) >= 2:
                index.append({'geoId': segment['geoId'], 'code': segment['code'], 'points': points})
    from toronto_corridor import Grid, ring_bounds
    return SegmentIndex(index, Grid(index, lambda s: ring_bounds(s['points'])))


class SegmentIndex(list):
    """The segment list, plus `near(x, z, pad)` through a grid."""

    def __init__(self, items, grid):
        super().__init__(items)
        self.grid = grid

    def near(self, x, z, pad):
        return self.grid.near(x, z, pad)


def inventory_sidewalk(points, index):
    """'both' / 'left' / 'right' / 'none' for an OSM road (left and right of its drawing direction,
    as OSM's own sidewalk=* tags), from the inventory segment along most of it; None if unmatched."""
    from collections import Counter
    votes = Counter()
    for i in range(1, len(points)):
        (ax, az), (bx, bz) = points[i - 1], points[i]
        length = math.hypot(bx - ax, bz - az)
        if length < 1:
            continue
        ux, uz = (bx - ax) / length, (bz - az) / length
        for k in range(max(1, int(length // 10))):
            t = (k + .5) / max(1, int(length // 10))
            px, pz = ax + (bx - ax) * t, az + (bz - az) * t
            best = None
            for segment in (index.near(px, pz, 12) if hasattr(index, 'near') else index):
                q = segment['points']
                for j in range(1, len(q)):
                    (cx, cz), (dx, dz) = q[j - 1], q[j]
                    seg = math.hypot(dx - cx, dz - cz)
                    if seg < .5:
                        continue
                    vx, vz = (dx - cx) / seg, (dz - cz) / seg
                    if abs(ux * vx + uz * vz) < .87:  # within 30 degrees, either way
                        continue
                    s = max(0, min(seg, (px - cx) * vx + (pz - cz) * vz))
                    gap = math.hypot(px - (cx + vx * s), pz - (cz + vz * s))
                    if gap < 12 and (best is None or gap < best[0]):
                        best = (gap, segment)
            if not best:
                continue
            code = best[1]['code']
            sides = INVENTORY_SIDES.get(code)
            if sides == 'both':
                votes[('both', best[1]['geoId'])] += 1
            elif sides:
                # The right of travel is (-uz, ux) in x-east / z-south, as city-streets.js draws kerbs.
                (cx, cz), = sides
                votes[('right' if -uz * cx + ux * cz > 0 else 'left', best[1]['geoId'])] += 1
            else:
                votes[('none', best[1]['geoId'])] += 1
    if not votes:
        return None
    (side, geo_id), _ = votes.most_common(1)[0]
    return side, geo_id


def apply_corridor_inventory(layer, body=None):
    """Spec 0019: the inventory side on the corridor's roads (`inventorySidewalk`), as in the context."""
    index = sidewalk_index(body or json.loads(gzip.decompress(SIDEWALK_SOURCE.read_bytes())))
    for body in layer.values():
        for road in body['roads'] + body['edge']:
            if road['highway'] in INVENTORY_ROADS:
                found = inventory_sidewalk(road['points'], index)
                if found:
                    road['inventorySidewalk'], road['inventoryGeoId'] = found[0], str(found[1])


def apply_sidewalk_inventory(output, context):
    """Tag scene roads (inventory:sidewalk) and context roads (inventorySidewalk) in place."""
    inventory = json.loads(gzip.decompress(SIDEWALK_SOURCE.read_bytes()))
    index = sidewalk_index(inventory)
    matched = {'scene': 0, 'context': 0, 'unmatched': 0}
    for feature in output['features']:
        if feature['kind'] == 'path' and feature['tags'].get('highway') in INVENTORY_ROADS:
            found = inventory_sidewalk(feature['points'], index)
            matched['scene' if found else 'unmatched'] += 1
            if found:
                feature['tags']['inventory:sidewalk'], feature['tags']['inventory:geo_id'] = found[0], str(found[1])
    for road in context['roads']:
        if road['highway'] in INVENTORY_ROADS:
            found = inventory_sidewalk(road['points'], index)
            matched['context' if found else 'unmatched'] += 1
            if found:
                road['inventorySidewalk'], road['inventoryGeoId'] = found[0], str(found[1])
    return {**inventory['source'], 'segments': len(inventory['segments']), 'matchedRoads': matched}


def corridor_layer(raw, playable, scene_bounds, trees_body, heights, landmark_ids, paving=None):
    """Spec 0019: the V4 playable sectors, one rich file each. Buildings (whole outline, by
    centroid) with their parts and Massing height; streets and walks clipped to the sector, plus
    the 30 m around it (`edge`) so corners and kerbs at the border see their neighbours; mapped
    points, greens, rail and the railway land the walk must not cross; City and OSM trees.
    Nothing inside the 0018 box (that stays the scene file's)."""
    from toronto_corridor import BUILDING_TAGS, CAR, MARGIN, MIDTOWN_BOXES, MIDTOWN_GROUND, MIDTOWN_OWNER, MIDTOWN_REFERENCE, ROAD_TAGS, UOFT_BOX, WALKS
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    proj = lambda n: project(n['lat'], n['lon'], ORIGIN, rounded=False)
    r2 = lambda pts: [[round(x, 2), round(z, 2)] for x, z in pts]
    sw, sn, se, ss = scene_bounds
    in_scene = lambda x, z: sw <= x <= se and sn <= z <= ss
    boxes = (V5_PAVING_BOX,) + tuple(paving or ()) + MIDTOWN_BOXES + (UOFT_BOX,)  # spec 0147: the campus's paved areas
    midtown_at = lambda x, z: any(w <= x <= e and n <= z <= s for w, n, e, s in MIDTOWN_BOXES)
    campus_at = lambda x, z: UOFT_BOX[0] <= x <= UOFT_BOX[2] and UOFT_BOX[1] <= z <= UOFT_BOX[3]  # spec 0147
    # Spec 0078 (revisão 3): in Midtown a footpath mapped to end on a driveway (a service road) a few metres from
    # the street's sidewalk (OSM joins it to the driveway, not to the sidewalk) left a loose stub in the
    # driveway mouth. It now runs on to the nearest sidewalk along a curve (quadratic, tangent to the path,
    # its control point at the path's end), so the walker can turn from the sidewalk toward the entrance.
    from toronto_corridor import driveway_link
    sidewalk_lines, driveway_lines, path_ends = [], [], {}
    for element in (e for e in raw['elements'] if e['type'] == 'way'):
        t, ns = element.get('tags', {}), element.get('nodes', [])
        if len(ns) < 2 or any(n not in nodes for n in ns):
            continue
        if t.get('highway') == 'footway' and t.get('footway') == 'sidewalk':
            sidewalk_lines.append([proj(nodes[n]) for n in ns])
        elif t.get('highway') == 'service':
            driveway_lines.append((set(ns), [proj(nodes[n]) for n in ns]))
        elif t.get('highway') in ('footway', 'path', 'pedestrian') and t.get('footway') not in ('sidewalk', 'crossing') and ns[0] != ns[-1]:
            path_ends[element['id']] = (ns, [proj(nodes[n]) for n in ns])
    shared = {}
    for ns, _ in path_ends.values():
        for n in (ns[0], ns[-1]):
            shared[n] = shared.get(n, 0) + 1
    driveway_links = {}
    for wid, (ns, pts) in path_ends.items():
        for head in (True, False):
            n, line = (ns[0], pts) if head else (ns[-1], pts[::-1])
            if shared[n] > 1 or not midtown_at(*line[0]) or not any(n in d for d, _ in driveway_lines):
                continue
            link = driveway_link(line, sidewalk_lines)
            if link:
                driveway_links[wid] = (head, link)
    print('Driveway links (spec 0078):', sorted(driveway_links))
    paved_at = lambda x, z: any(w <= x <= e and n <= z <= s for w, n, e, s in boxes)
    out = {sid: {'buildings': [], 'parts': [], 'roads': [], 'walks': [], 'edge': [], 'greens': [], 'rails': [], 'railLand': [],
                 'plazas': [], 'barriers': [], 'points': [], 'trees': []} for sid in sorted(playable)}
    centre = lambda pts: (sum(p[0] for p in pts[:-1]) / (len(pts) - 1), sum(p[1] for p in pts[:-1]) / (len(pts) - 1))
    stats = {'buildings': 0, 'massingHeights': 0, 'osmHeights': 0, 'levelsOnly': 0, 'parts': 0}
    pending_parts = []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if element['id'] in OPEN_UNDERPASSES:
            tags = {**{k: v for k, v in tags.items() if k not in ('tunnel', 'layer')}, 'covered': 'yes'}
        if element['id'] in MIDTOWN_OWNER:
            tags = dict(MIDTOWN_OWNER[element['id']])  # spec 0078 (revisão 2): what stands there today
        if len(ids) < 2 or any(n not in nodes for n in ids) or underground(tags) or element['id'] in landmark_ids:
            continue
        points = [proj(nodes[n]) for n in ids]
        if element['id'] in driveway_links:  # spec 0078 (revisão 3): the path curves onto the sidewalk
            head, link = driveway_links[element['id']]
            points = (link[::-1] + points[1:]) if head else (points[:-1] + link)
        closed = len(ids) >= 4 and ids[0] == ids[-1]
        if closed and tags.get('building') not in (None, 'no'):
            cx, cz = centre(points)
            sid = sector_of(cx, cz)
            if sid not in out or any(in_scene(x, z) for x, z in points):
                continue
            massing = heights(points[:-1])
            item = {'osmId': element['id'], 'tags': {k: tags[k] for k in BUILDING_TAGS if k in tags}, 'points': r2(points)}
            for key, value in MIDTOWN_REFERENCE.get(element['id'], {}).items():
                item['tags'].setdefault(key, value)  # spec 0077 (revisão 1): checked reference, only where OSM is silent
            if massing:
                item['massingHeight'] = massing['height']
                stats['massingHeights'] += 1
            elif number(tags.get('height')):
                stats['osmHeights'] += 1
            else:
                stats['levelsOnly'] += 1
            out[sid]['buildings'].append(item)
            stats['buildings'] += 1
            continue
        if closed and tags.get('building:part') not in (None, 'no'):
            cx, cz = centre(points)
            if not in_scene(cx, cz):
                reference = MIDTOWN_REFERENCE.get(element['id'], {})
                tags = {**reference, **tags}  # spec 0077 (revisão 1): only where OSM is silent
                num = lambda key: number(tags.get(key))
                pending_parts.append(((cx, cz), {'osmId': element['id'], 'part': tags['building:part'], 'levels': num('building:levels'),
                                                 'minLevel': num('building:min_level') or 0, 'height': num('height'), 'minHeight': num('min_height'),
                                                 **({'material': reference['building:material']} if 'building:material' in reference else {}),
                                                 'points': r2(points)}))
            continue
        highway, railway = tags.get('highway'), tags.get('railway')
        kind = classify(tags, closed)
        # Spec 0097: the pitches, play areas and pools around Sherwood Park are drawn on the ground (flat decals), from the sector's `sports`.
        sport = sports_kind(tags) if closed else None
        if sport:
            xs, zs = [p[0] for p in points], [p[1] for p in points]
            if any(w <= sum(xs) / len(xs) <= e and n <= sum(zs) / len(zs) <= s for w, n, e, s in SPORTS_BOXES):
                for sid in cells([min(xs), min(zs), max(xs), max(zs)]):
                    if sid in out:
                        for ring in clip_polygon(points, sector_bounds(sid)):
                            if len(ring) >= 3 and not all(in_scene(x, z) for x, z in ring):
                                out[sid].setdefault('sports', []).append({'osmId': element['id'], 'kind': sport, 'points': r2(ring)})
        if tags.get('barrier') in ('retaining_wall', 'wall') and tags.get('layer', '0') == '0':
            xs, zs = [p[0] for p in points], [p[1] for p in points]
            pw, pn, pe, ps = V5_PAVING_BOX
            if pw <= sum(xs) / len(xs) <= pe and pn <= sum(zs) / len(zs) <= ps:
                for sid in cells([min(xs), min(zs), max(xs), max(zs)]):
                    if sid in out:
                        for piece in clip_line(points, sector_bounds(sid)):
                            if len(piece) >= 2 and not all(in_scene(x, z) for x, z in piece):
                                out[sid]['barriers'].append({'osmId': element['id'], 'barrier': tags['barrier'],
                                                             **({'height': number(tags['height'])} if number(tags.get('height')) else {}),
                                                             'points': r2(piece)})
            continue
        land = next((MIDTOWN_GROUND[(k, tags.get(k))] for k in ('landuse',) if (k, tags.get(k)) in MIDTOWN_GROUND), None) if closed else None
        if closed and (paved_area(tags) or land) and tags.get('layer', '0') == '0' and not (campus_at(*points[0]) and tags.get('place') == 'square' and 'surface' not in tags):  # spec 0147: the campus quads are lawn
            xs, zs = [p[0] for p in points], [p[1] for p in points]
            if paved_at(sum(xs) / len(xs), sum(zs) / len(zs)) and (not land or midtown_at(sum(xs) / len(xs), sum(zs) / len(zs))):
                surface = land or ('asphalt' if tags.get('amenity') == 'parking' and 'surface' not in tags else PAVED_SURFACES.get(tags.get('surface'), 'stone'))
                for sid in cells([min(xs), min(zs), max(xs), max(zs)]):
                    if sid in out:
                        for ring in clip_polygon(points, sector_bounds(sid)):
                            if len(ring) >= 3 and not all(in_scene(x, z) for x, z in ring):
                                # Spec 0077 (revisão 1): land cover (`under`) lies below the mapped lawns; plazas over them.
                                out[sid]['plazas'].append({'osmId': element['id'], 'surface': surface, 'points': r2(ring), **({'under': True} if land else {})})
            if highway is None:
                continue
        if highway in CAR or highway in WALKS:
            if tags.get('area') == 'yes' or highway == 'proposed':
                continue
            item = {'osmId': element['id'], 'highway': highway, **{k: tags[k] for k in ROAD_TAGS if k in tags}}
            # Spec 0078 (revisão 2): in Midtown a footway with no surface is paved (park and courtyard walks: concrete/asphalt in
            # the aerial imagery); unpaved ones are tagged. Elsewhere the approved look stays.
            if highway in ('footway', 'pedestrian') and 'surface' not in tags and tags.get('footway') != 'crossing' and \
                    (lambda cx, cz: midtown_at(cx, cz) or campus_at(cx, cz))(sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)):
                item['surface'] = 'paved'
            if highway == 'steps':
                xs, zs = [p[0] for p in points], [p[1] for p in points]
                pw, pn, pe, ps = V5_PAVING_BOX
                if pw <= sum(xs) / len(xs) <= pe and pn <= sum(zs) / len(zs) <= ps:
                    # Spec 0043: escalators and indoor stairs are not drawn as outdoor flights.
                    item.update({k: tags[k] for k in ('conveying', 'indoor') if k in tags})
            xs, zs = [p[0] for p in points], [p[1] for p in points]
            for sid in cells([min(xs) - MARGIN, min(zs) - MARGIN, max(xs) + MARGIN, max(zs) + MARGIN]):
                if sid not in out:
                    continue
                b = sector_bounds(sid)
                for part in clip_line(points, b):
                    for piece in outside_box(part, scene_bounds):
                        if len(piece) >= 2:
                            out[sid]['roads' if highway in CAR else 'walks'].append({**item, 'points': r2(piece)})
                wide = [b[0] - MARGIN, b[1] - MARGIN, b[2] + MARGIN, b[3] + MARGIN]
                for part in clip_line(points, wide):
                    for ring_piece in outside_box(part, b):
                        for piece in outside_box(ring_piece, scene_bounds):
                            if len(piece) >= 2:
                                out[sid]['edge'].append({**item, 'points': r2(piece)})
            continue
        if kind in ('green', 'water') or (closed and (tags.get('landuse') == 'railway')):
            xs, zs = [p[0] for p in points], [p[1] for p in points]
            for sid in cells([min(xs), min(zs), max(xs), max(zs)]):
                if sid not in out:
                    continue
                for ring in clip_polygon(points, sector_bounds(sid)):
                    if len(ring) >= 3 and not all(in_scene(x, z) for x, z in ring):
                        key = 'railLand' if tags.get('landuse') == 'railway' else 'greens'
                        out[sid][key].append({'osmId': element['id'], 'tags': {k: tags[k] for k in ('leisure', 'landuse', 'natural', 'name', 'water') if k in tags},
                                              'points': r2(ring)})
            continue
        if railway in ('rail', 'tram', 'subway', 'light_rail') and not closed:
            xs, zs = [p[0] for p in points], [p[1] for p in points]
            for sid in cells([min(xs), min(zs), max(xs), max(zs)]):
                if sid in out:
                    for part in clip_line(points, sector_bounds(sid)):
                        for piece in outside_box(part, scene_bounds):
                            if len(piece) >= 2:
                                out[sid]['rails'].append({'osmId': element['id'], 'railway': railway, 'bridge': tags.get('bridge'),
                                                          'layer': tags.get('layer'), 'points': r2(piece)})
    # A part goes with the building it stands in (its own sector may differ: Union Station's
    # colonnade and halls span three sectors), else with the sector of its centre.
    from toronto_corridor import Grid, ring_bounds, point_in
    owners = [(sid, b) for sid, body in out.items() for b in body['buildings']]
    owner_grid = Grid(owners, lambda item: ring_bounds(item[1]['points']))
    for (cx, cz), part in pending_parts:
        home = next((sid for sid, b in owner_grid.near(cx, cz) if point_in((cx, cz), b['points'])), None) or sector_of(cx, cz)
        if home in out:
            out[home]['parts'].append(part)
            stats['parts'] += 1
    # Spec 0043 (revisão 12): the City's 3D Massing (Toronto Open Data, OGL – Toronto) in the CN
    # Tower district: a measured Massing piece (AVG and MAX height > 0) of 3 m or more whose
    # footprint is not under any OSM building, part or landmark (less than 30 % of it) is a
    # building, `source: toronto-3d-massing`, id 9e12 + k. OSM storeys keep precedence elsewhere.
    grid = getattr(heights, 'grid', None)
    if grid is not None:
        from toronto_corridor import polygon_area as _area, frange as _frange
        pw, pn, pe, ps = V5_PAVING_BOX
        mid = lambda ring: (sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))
        covered = [b['points'] for _, b in owners] + [p['points'] for _, p in pending_parts]
        for e in raw['elements']:
            if e['type'] == 'way' and e['id'] in landmark_ids and len(e.get('nodes', [])) >= 4 and all(n in nodes for n in e['nodes']):
                covered.append([proj(nodes[n]) for n in e['nodes']])
        cover_grid = Grid(covered, ring_bounds)
        def covered_share(ring):
            w, n, e, s = ring_bounds(ring)
            step = max(.5, max(e - w, s - n) / 12)
            pts = [(x + step / 2, z + step / 2) for x in _frange(w, e, step) for z in _frange(n, s, step) if point_in((x + step / 2, z + step / 2), ring)]
            if not pts:
                return 1
            near = cover_grid.near((w + e) / 2, (n + s) / 2, max(e - w, s - n) / 2 + 1)
            return sum(any(point_in(q, r) for r in near) for q in pts) / len(pts)
        pieces = [(k, shape) for k, shape in enumerate(grid.items) if pw <= mid(shape['ring'])[0] <= pe and pn <= mid(shape['ring'])[1] <= ps]
        stats['massingBuildings'] = 0
        for k, shape in pieces:
            ring = shape['ring']
            if not shape['measured'] or shape['height'] < 3 or _area(ring) < 20 or covered_share(ring) >= .3:
                continue
            sid = sector_of(*mid(ring))
            if sid not in out:
                continue
            out[sid]['buildings'].append({'osmId': 9_000_000_000_000 + k, 'source': 'toronto-3d-massing', 'tags': {'building': 'yes'},
                                          'points': r2(ring + [ring[0]]), 'massingHeight': shape['height']})
            stats['massingBuildings'] += 1
    # Spec 0043 (revisão 7): a building that lies within a building of another sector (the Oracle
    # tower inside the Convention Centre's outline) is drawn with that sector's data only; the
    # container goes along as `containers` (not drawn), so the runtime draws the volume once.
    from toronto_corridor import polygon_area, frange
    def share(inner, outer):
        w, n, e, s = ring_bounds(inner)
        step = max(.5, max(e - w, s - n) / 10)
        pts = [(x + step / 2, z + step / 2) for x in frange(w, e, step) for z in frange(n, s, step) if point_in((x + step / 2, z + step / 2), inner)]
        return sum(point_in(q, outer) for q in pts) / len(pts) if pts else 0
    for sid, b in owners:
        w, n, e, s = ring_bounds(b['points'])
        for osid, other in owner_grid.near((w + e) / 2, (n + s) / 2, max(e - w, s - n) / 2 + 1):
            if osid == sid or other is b or polygon_area(other['points']) < polygon_area(b['points']) or share(b['points'], other['points']) < .9:
                continue
            box = out[sid].setdefault('containers', [])
            if all(c['osmId'] != other['osmId'] for c in box):
                box.append({k: other[k] for k in ('osmId', 'tags', 'points', 'massingHeight') if k in other})
    for node in sorted((e for e in raw['elements'] if e['type'] == 'node' and e.get('tags')), key=lambda e: e['id']):
        tags = node['tags']
        kind = point_kind(tags)
        if kind is None or underground(tags) and kind != 'subway_entrance':
            continue
        x, z = proj(node)
        sid = sector_of(x, z)
        if sid not in out or in_scene(x, z):
            continue
        out[sid]['points'].append({'osmId': node['id'], 'type': kind, 'x': round(x, 2), 'z': round(z, 2), 'lat': node['lat'], 'lon': node['lon'],
                                   'tags': {k: tags[k] for k in POINT_TAGS if k in tags}})
    # Spec 0083 (revisão 2): on the walk from St Patrick to Baldwin St a shop node goes, as well, to the sector of the
    # building it stands in (or within 3 m of): a shop across a sector line got no storefront (Dundas St W at x 6000).
    from toronto_corridor import CHINATOWN_BOX, segment_point
    cw, cn, ce, cs = CHINATOWN_BOX
    v15 = lambda sid: sid == 'toronto:30:-2' or (lambda b: b[0] < ce and b[2] > cw and b[1] < cs and b[3] > cn)(sector_bounds(sid))
    for sid in sorted(out):
        if not v15(sid):
            continue
        for point in [q for q in out[sid]['points'] if q['type'] == 'storefront']:
            xy = (point['x'], point['z'])
            # Its one building: the one it stands in, else the nearest wall within 3 m (from any sector).
            near = [(0 if point_in(xy, b['points']) else min(segment_point(xy, u, v) for u, v in zip(b['points'], b['points'][1:])), hid, b['osmId'])
                    for hid, b in owner_grid.near(*xy, 3)]
            near = sorted(n for n in near if n[0] < 3)
            if near and near[0][1] != sid and v15(near[0][1]) and all(q['osmId'] != point['osmId'] for q in out[near[0][1]]['points']):
                out[near[0][1]]['points'].append(dict(point))
    # City street trees, minus those within 3 m of a mapped OSM tree (as in the context layer).
    for sid, body in out.items():
        mapped = [(p['x'], p['z']) for p in body['points'] if p['type'] == 'tree']
        body['mappedTrees'] = len(mapped)
    from toronto_corridor import midtown_tree_edits
    cleared, owner_trees = midtown_tree_edits(raw, ORIGIN, None)  # spec 0078 (revisão 5)
    for tree in trees_body['trees']:
        x, z = project(tree['lat'], tree['lon'], ORIGIN, rounded=False)
        sid = sector_of(x, z)
        if sid not in out or in_scene(x, z) or cleared(x, z):
            continue
        if any((p['x'] - x) ** 2 + (p['z'] - z) ** 2 < 9 for p in out[sid]['points'] if p['type'] == 'tree'):
            continue
        out[sid]['trees'].append({'source': 'toronto', 'id': tree['id'], 'x': round(x, 2), 'z': round(z, 2), 'leaf': None,
                                  'species': tree['species'], 'dbh': number(tree['dbh'])})
    # Spec 0078 (revisão 2): estimated trees in Midtown's small parks (no open dataset maps park trees).
    from toronto_corridor import estimate_park_trees, estimate_yard_trees, YARD_BOXES, OPEN_GRASS
    parks, walks, avoid, yards, park_names = [], [], [], [], {}
    for element in (e for e in raw['elements'] if e['type'] == 'way'):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if len(ids) < 2 or any(n not in nodes for n in ids) or element['id'] in MIDTOWN_OWNER:
            continue
        pts = [proj(nodes[n]) for n in ids]
        cx, cz = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        if not midtown_at(cx, cz):
            continue
        if tags.get('leisure') == 'park' and ids[0] == ids[-1]:
            parks.append((element['id'], pts))
            park_names[element['id']] = tags.get('name')
        elif element['id'] in OPEN_GRASS and ids[0] == ids[-1]:
            parks.append((element['id'], pts))  # spec 0097 (revisão 2): Keewatin Park's lawn
            park_names[element['id']] = OPEN_GRASS[element['id']]
        elif tags.get('landuse') == 'residential' and ids[0] == ids[-1] and any(w <= cx <= e and n <= cz <= s for w, n, e, s in YARD_BOXES):
            yards.append((element['id'], pts))  # spec 0097
        elif ids[0] == ids[-1] and (tags.get('natural') in ('wood', 'scrub') or tags.get('leisure') in ('swimming_pool', 'garden')):
            avoid.append(pts)  # spec 0097: the woods grow their own trees; pools and beds stay clear
        elif tags.get('highway') in ('footway', 'path', 'pedestrian', 'service', 'cycleway') or tags.get('highway') in CAR:
            walks.append(pts)
        elif ids[0] == ids[-1] and (tags.get('leisure') in ('playground', 'pitch') or tags.get('building') not in (None, 'no') or tags.get('amenity') == 'parking'):
            avoid.append(pts)
    for tree_id, x, z in owner_trees:
        sid = sector_of(x, z)
        if sid in out and not in_scene(x, z):
            out[sid]['trees'].append({'source': 'estimate', 'id': tree_id, 'x': x, 'z': z, 'leaf': None, 'species': '', 'dbh': None})
    for osm_id, k, x, z in estimate_park_trees(sorted(parks), walks, avoid, park_names):
        sid = sector_of(x, z)
        if sid in out and not in_scene(x, z):
            out[sid]['trees'].append({'source': 'estimate', 'id': f'park-{osm_id}-{k}', 'x': x, 'z': z, 'leaf': None, 'species': '', 'dbh': None})
    for osm_id, k, x, z in estimate_yard_trees(sorted(yards), walks, avoid):  # spec 0097: yards around Sherwood Park and Sake Bar Kushi
        sid = sector_of(x, z)
        if sid in out and not in_scene(x, z) and not any((t['x'] - x) ** 2 + (t['z'] - z) ** 2 < 25 for t in out[sid]['trees']):
            out[sid]['trees'].append({'source': 'estimate', 'id': f'yard-{k}', 'x': x, 'z': z, 'leaf': None, 'species': '', 'dbh': None})
    return out, stats


def skyline_layer(raw, extent_sectors, scene_bounds, heights, landmark_ids):
    """Spec 0019, decision 4: tall buildings (>= 30 m) of the whole corridor and its context as
    plain prisms for the distant skyline: outline (at most 16 vertices) and height."""
    from toronto_corridor import SKYLINE_MIN
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    out = []
    for element in sorted((e for e in raw['elements'] if e['type'] == 'way'), key=lambda e: e['id']):
        tags, ids = element.get('tags', {}), element.get('nodes', [])
        if element['id'] in landmark_ids or len(ids) < 4 or ids[0] != ids[-1] or any(n not in nodes for n in ids):
            continue
        if tags.get('building') in (None, 'no') and tags.get('building:part') in (None, 'no') or underground(tags):
            continue
        points = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in ids][:-1]
        cx, cz = sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points)
        if sector_of(cx, cz) not in extent_sectors:
            continue
        massing = heights(points)
        height = (massing or {}).get('max') or number(tags.get('height'))
        if not height and number(tags.get('building:levels')):
            height = number(tags.get('building:levels')) * 3.3
        if not height or height < SKYLINE_MIN:
            continue
        step = max(1, math.ceil(len(points) / 16))
        out.append({'osmId': element['id'], 'height': round(height, 1), 'base': round(number(tags.get('min_height')) or 0, 1),
                    'points': [[round(x, 1), round(z, 1)] for x, z in points[::step]]})
    return out


def waterfront_stage(layer, output, digest, trees_body, massing, nodes, landmark_ids, local):
    """Spec 0072: rebuild the waterfront sectors from the V4 sources plus the waterfront archives
    (which win), and write data/toronto-waterfront.json. Returns the sector ids."""
    import toronto_corridor as tc
    import toronto_waterfront as tw
    import toronto_islands as ti
    load = lambda path: json.loads(gzip.decompress(path.read_bytes()))
    paths = [SOURCE, CONTEXT_SOURCE, EAST_SOURCE, V4_SOURCE, WATERFRONT['osm']] + ([ISLANDS_SOURCE] if ISLANDS_SOURCE.exists() else [])
    raw, _, sources = merge_sources(paths)
    data = tw.layer(raw, local)
    sectors = tw.land_sectors(data['water'])
    if ISLANDS_SOURCE.exists():  # spec 0074: Centre Island, a hole in the lake with its own sectors
        island = ti.layer(raw, local)
        data['islands'], data['island'] = island['rings'], island['info']
        sectors |= ti.land_sectors(island['rings'])
        data['places'].update(ti.island_places(island['info']))  # spec 0075: the island's places for the map
        data['destinations'] = island['destinations']  # spec 0076: Hanlan's Point and Ward's Island
        data['places'].update(ti.destination_places(island['destinations'], island['rings'][1]))
    trees = dict(trees_body)
    seen = {t['id'] for t in trees_body['trees']}
    trees['trees'] = trees_body['trees'] + [t for t in load(WATERFRONT['trees'])['trees'] if t['id'] not in seen]
    south = TERRAIN_BBOX[0]
    extra = [s for s in load(WATERFRONT['massing'])['shapes'] if all(lat < south for part in s['parts'] for _, lat in part)]
    grid = tc.massing_index({'shapes': massing['shapes'] + extra}, local)
    heights = lambda ring: tc.massing_height(ring, grid)
    heights.grid = grid
    fresh, stats = corridor_layer(raw, sectors, output['bbox'], trees, heights, landmark_ids | set(tw.LANDMARK_BUILDINGS), paving=tw.BOXES + (ti.BOX,))
    inventory = load(SIDEWALK_SOURCE)
    known = {s['geoId'] for s in inventory['segments']}
    inventory['segments'] += [s for s in load(WATERFRONT['sidewalks'])['segments'] if s['geoId'] not in known]
    apply_corridor_inventory(fresh, inventory)
    for building in data['buildings']:
        massed = heights(building['points'][:-1])
        if massed:
            building['height'] = massed['height']
    water = data['water']
    holes = data.get('islands', [])
    wet = lambda p: tc.point_in(p, water) and not any(tc.point_in(p, ring) for ring in holes)  # spec 0074: the island is dry
    # Spec 0075: a ride that OSM also maps as a building (the wheel's base, the carousel pavilion, a station) is drawn by its own builder.
    ride_kinds = ('big_wheel', 'carousel', 'train', 'log_flume', 'roller_coaster', 'teacup', 'scrambler', 'jet', 'water_ride', 'drop_tower', 'car_ride', 'bumper_car')
    ride_roofs = {r['osmId'] for r in data.get('island', {}).get('rides', []) if r['kind'] in ride_kinds}
    ride_roofs |= {l['osmWay'] for d in data.get('destinations', {}).values() for l in d.get('landmarks', {}).values() if l.get('osmWay')}  # spec 0076: lighthouses are drawn by their own builder
    for body in fresh.values():
        body['buildings'] = [b for b in body.get('buildings', []) if b.get('osmId') not in ride_roofs]
        body['greens'] = [g for g in body['greens'] if g['tags'].get('natural') != 'water' and not g['tags'].get('water')]
        body['walks'] = [w for w in body['walks'] if w['osmId'] not in tw.DECK_WAYS]
        body['edge'] = [w for w in body['edge'] if w['osmId'] not in tw.DECK_WAYS]
        body['points'] = [p for p in body['points'] if not wet((p['x'], p['z']))]
        body['trees'] = [t for t in body['trees'] if not wet((t['x'], t['z']))]
    layer.update(fresh)
    data.update(version=1, dataset='toronto-waterfront', origin=ORIGIN, spec='0074', sources=sources,
                source='© OpenStreetMap contributors (ODbL)')
    import build_west_shore  # spec 0177: the lake's real west shore (the harbour shore way alone leaves Ontario Place under water)
    data = build_west_shore.apply(data)
    WATERFRONT_OUTPUT.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print('Waterfront:', len(sectors), 'sectors', stats, {k: len(v) for k, v in data.items() if isinstance(v, list)}, data['places'])
    return sectors


def paved_area(tags):
    """Spec 0043: OSM areas whose ground is paved: pedestrian areas, `area:highway` footways and
    squares, and surface parking."""
    return (tags.get('area') == 'yes' and tags.get('highway') in ('pedestrian', 'footway')) \
        or tags.get('area:highway') in ('pedestrian', 'footway') or tags.get('place') == 'square' \
        or (tags.get('amenity') == 'parking' and tags.get('parking', 'surface') == 'surface')


def landmarks_v5(raw):
    """Spec 0019, decision 8: named OSM features of the CN Tower district, for V5."""
    from toronto_corridor import V5_LANDMARKS
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    found = []
    for element in sorted(raw['elements'], key=lambda e: (e['type'], e['id'])):
        name = element.get('tags', {}).get('name', '')
        if not any(re.match(p, name) for p in V5_LANDMARKS):
            continue
        tags = element['tags']
        if element['type'] == 'node':
            pts = [project(element['lat'], element['lon'], ORIGIN, rounded=False)]
        elif element['type'] == 'way' and all(n in nodes for n in element.get('nodes', [])):
            pts = [project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in element['nodes']]
        else:
            continue
        kind = tags.get('building') and 'building' or tags.get('highway') and 'street' or tags.get('man_made') or tags.get('leisure') \
            or tags.get('tourism') or tags.get('highway') or 'feature'
        found.append({'osmType': element['type'], 'osmId': element['id'], 'name': name, 'kind': kind,
                      'tags': {k: tags[k] for k in ('man_made', 'tower:type', 'height', 'building', 'leisure', 'tourism', 'highway') if k in tags},
                      'points': [[round(x, 1), round(z, 1)] for x, z in pts]})
    return found


def point_in_ring(x, z, ring):  # spec 0133
    inside = False
    for i in range(len(ring)):
        (ax, az), (bx, bz) = ring[i], ring[i - 1]
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
            inside = not inside
    return inside


def cne_roofs():
    """Spec 0133: the outlines (local metres) of BMO Field, the Coca-Cola Coliseum and the Enercare Centre."""
    els = json.loads(gzip.decompress(CNE_SOURCE.read_bytes()))['elements']
    nodes = {e['id']: e for e in els if e['type'] == 'node'}
    k = 111_320 * math.cos(math.radians(ORIGIN['lat']))
    return [[((nodes[i]['lon'] - ORIGIN['lon']) * k, -(nodes[i]['lat'] - ORIGIN['lat']) * 111_320) for i in e['nodes'] if i in nodes]
            for e in els if e['type'] == 'way' and e['id'] in (227711309, 227711310, 663457707)]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=pathlib.Path, default=OUTPUT)
    parser.add_argument('--context-dir', type=pathlib.Path, default=CONTEXT_DIR)
    args = parser.parse_args(argv)
    # Spec 0018: the playable box reaches Dundas West, so the scene reads all three archives.
    # Spec 0019: the 0018 scene keeps exactly those three; everything outside its box (context and
    # the V4 corridor) also reads the V4 tiles, which win where they overlap (newer download).
    raw, source_digest, sources = merge_sources([SOURCE, CONTEXT_SOURCE, EAST_SOURCE])
    output = convert(raw, source_digest)
    output['sources'] = sources
    v4 = V4_SOURCE.exists()
    wide, wide_digest, wide_sources = merge_sources([SOURCE, CONTEXT_SOURCE, EAST_SOURCE, V4_SOURCE], under=[p for p in ((SPADINA_SOURCE, spadina_keep, 'last'), (CNE_SOURCE, cne_keep, 'last'), (DOWNTOWN_EAST_SOURCE, downtown_east_keep, 'last'), (RIVERDALE_SOURCE, riverdale_keep), (YONGE_SHEPPARD_SOURCE, yonge_sheppard_keep), (SHERWOOD_SOURCE, sherwood_keep), (SOUTH_SOURCE, south_keep), (EGLINTON_EAST_SOURCE, eglinton_east_keep), (NORTH_WEST_SOURCE, north_west_keep), (WEST_SOURCE, west_keep), (ANNEX_SOURCE, annex_keep), (FILL_SOURCE, fill_keep), MIDTOWN_SOURCE, (CHINATOWN_SOURCE, chinatown_keep), (STCLAIR_SOURCE, stclair_keep), (CASA_LOMA_SOURCE, casa_loma_keep), (FOREST_HILL_SOURCE, forest_hill_keep)) if (p[0] if isinstance(p, tuple) else p).exists()]) if v4 else (raw, source_digest, sources)
    if v4 and YONGE_SHEPPARD_SOURCE.exists():
        from toronto_corridor import yonge_sheppard_edits
        print('Yonge & Sheppard (spec 0109):', yonge_sheppard_edits(wide, ORIGIN))
    if v4:
        from toronto_corridor import straighten_streets
        print('Straightened streets (spec 0095 rev. 1):', straighten_streets(wide, ORIGIN))
        from toronto_corridor import finish_right_of_way
        streetcar = finish_right_of_way(wide, ORIGIN)  # spec 0099: St Clair Ave and the 512 streetcar
        if streetcar:
            (args.output.parent / STREETCAR_OUTPUT.name).write_text(json.dumps({**streetcar, 'origin': ORIGIN}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    if v4 and MIDTOWN_SOURCE.exists():
        from toronto_corridor import midtown_owner_edits
        midtown_owner_edits(wide, ORIGIN)  # spec 0078 (revisão 4)
    trees_body = json.loads(gzip.decompress(TREES_SOURCE.read_bytes()))
    if MIDTOWN_TREES.exists():  # spec 0077: wards 08 and 12, inside the Midtown boxes
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(MIDTOWN_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if CASA_LOMA_TREES.exists():  # spec 0085: wards 11 and 12, Parkwood to Casa Loma
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(CASA_LOMA_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if FOREST_HILL_TREES.exists():  # spec 0085 (revisão 1): wards 08 and 12, Forest Hill Village
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(FOREST_HILL_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if SOUTH_TREES.exists():  # spec 0102: wards 4, 9, 10 and 11, south of Bloor St W
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(SOUTH_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if WEST_TREES.exists():  # spec 0089 (revisão 2): wards 8, 9, 11 and 12, Dufferin St to Bathurst St
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(WEST_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if SHERWOOD_TREES.exists():  # spec 0097: wards 12 and 15, north of Eglinton Ave to Sherwood Park
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(SHERWOOD_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if EGLINTON_EAST_TREES.exists():  # spec 0096: wards 12 and 15, Eglinton Ave E to Bayview Ave
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(EGLINTON_EAST_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if NORTH_WEST_TREES.exists():  # spec 0095: wards 5, 8, 12 and 15, north of the west and fill archives
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(NORTH_WEST_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if YONGE_SHEPPARD_TREES.exists():  # spec 0109: ward 18, Highway 401 to Finch Ave
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(YONGE_SHEPPARD_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if RIVERDALE_TREES.exists():  # spec 0114: wards 11, 13 and 14, around the Don Valley
        from toronto_corridor import placed_trees
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in placed_trees(json.loads(gzip.decompress(RIVERDALE_TREES.read_bytes()))['trees']) if t['id'] not in seen]
    if CNE_TREES.exists():  # Spec 0133: ward 10, Exhibition Place and Bathurst Quay
        from toronto_corridor import placed_trees
        seen = {t['id'] for t in trees_body['trees']}
        under_roof = cne_roofs()  # no tree grows through the stadium, the arena or the exhibition halls
        trees_body['trees'] += [t for t in placed_trees(json.loads(gzip.decompress(CNE_TREES.read_bytes()))['trees']) if t['id'] not in seen and not any(point_in_ring((t['lon'] - ORIGIN['lon']) * 111_320 * math.cos(math.radians(ORIGIN['lat'])), -(t['lat'] - ORIGIN['lat']) * 111_320, r) for r in under_roof)]
    if DOWNTOWN_EAST_TREES.exists():  # Spec 0119: wards 10, 11 and 13, downtown east of University Ave
        from toronto_corridor import placed_trees
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in placed_trees(json.loads(gzip.decompress(DOWNTOWN_EAST_TREES.read_bytes()))['trees']) if t['id'] not in seen]
    if ANNEX_TREES.exists():  # spec 0089 (revisão 1): wards 10, 11 and 12, between Casa Loma and Bloor St
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(ANNEX_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    if FILL_TREES.exists():  # spec 0089: wards 8, 12 and 15, between Midtown and St Clair
        seen = {t['id'] for t in trees_body['trees']}
        trees_body['trees'] += [t for t in json.loads(gzip.decompress(FILL_TREES.read_bytes()))['trees'] if t['id'] not in seen]
    # Spec 0077: the terrain grid's own box (it grew north to Midtown); sectors are searched inside it.
    terrain_wgs = tuple(json.loads(TERRAIN_FILE.read_text())['bboxWgs84']) if TERRAIN_FILE.exists() else None
    scene_ids = {f['osmId'] for f in output['features']}
    scene_trees = [p for p in output['points'] if p['type'] == 'tree']
    region = playable = reserved = None
    heights = lambda ring: None
    corridor_report = {}
    if v4:
        import toronto_corridor as tc
        nodes = {e['id']: e for e in wide['elements'] if e['type'] == 'node'}
        local = lambda lat, lon: project(lat, lon, ORIGIN, rounded=False)
        massing = json.loads(gzip.decompress(MASSING_SOURCE.read_bytes())) if MASSING_SOURCE.exists() else None
        if massing and YONGE_SHEPPARD_MASSING.exists():  # spec 0109
            massing['shapes'] += json.loads(gzip.decompress(YONGE_SHEPPARD_MASSING.read_bytes()))['shapes']
        if massing and RIVERDALE_MASSING.exists():  # spec 0114: only east of the older archives, whose heights stay as they are
            massing['shapes'] += [s for s in json.loads(gzip.decompress(RIVERDALE_MASSING.read_bytes()))['shapes']
                                  if min(lon for part in s['parts'] for lon, _ in part) >= RIVERDALE_WEST]
        if massing and CNE_MASSING.exists():  # Spec 0133: only what the older Massing archives do not hold
            known = massing_keys(massing)
            massing['shapes'] += [x for x in json.loads(gzip.decompress(CNE_MASSING.read_bytes()))['shapes'] if shape_key(x) not in known]
        if massing and DOWNTOWN_EAST_MASSING.exists():  # Spec 0119: only what the older Massing archive does not hold (it keeps its heights)
            known = massing_keys(massing)
            massing['shapes'] += [x for x in json.loads(gzip.decompress(DOWNTOWN_EAST_MASSING.read_bytes()))['shapes'] if shape_key(x) not in known]
        grid = tc.massing_index(massing, local) if massing else None
        heights = lambda ring: tc.massing_height(ring, grid)
        heights.grid = grid  # spec 0043 (revisão 12): the Massing pieces themselves, for the CN district
        axes = tc.corridor_axes(wide, nodes, local)
        south, west, north, east = TERRAIN_BBOX
        if terrain_wgs:
            north = max(north, terrain_wgs[2])
        if YONGE_SHEPPARD_SOURCE.exists():
            north = max(north, ORIGIN['lat'] - tc.YONGE_SHEPPARD_CONTEXT[1] / 111_320)  # spec 0109: beyond the terrain grid, on its own patch
        if CNE_SOURCE.exists():
            south = min(south, ORIGIN['lat'] - tc.CNE_PLAY[0][3] / 111_320)  # spec 0133: the search reaches the south edge of the CNE box (z 2700)
        if RIVERDALE_SOURCE.exists():
            east = max(east, ORIGIN['lon'] + tc.RIVERDALE_CONTEXT[2] / (111_320 * math.cos(math.radians(ORIGIN['lat']))))  # spec 0114
        lo, hi = local(south, west), local(north, east)
        playable, corridor_context = tc.classify_sectors(axes, output['bbox'], [lo[0], hi[1], hi[0], lo[1]])
        old_context = set(cells(project_bbox(CONTEXT_BBOX)))
        region = (old_context | corridor_context) - playable
        landmarks = landmarks_v5(wide)
        # Spec 0043 (V5): nothing is reserved any more. The district's streets are corridor axes, and
        # the landmarks' own geometry (outline, parts, extras) goes to their generator, not to the
        # generic buildings. Sectors under a landmark with no street through them stay playable too.
        landmark_records, landmark_ids = tc.landmark_layer(wide, nodes, local)
        reserved = set()
        for l in landmark_records:
            xs, zs = [p[0] for p in l['points']], [p[1] for p in l['points']]
            playable |= set(cells([min(xs) - 40, min(zs) - 40, max(xs) + 40, max(zs) + 40]))
        region -= playable
        corridor_report = {'axes': [{'osmId': a['osmId'], 'name': a['name']} for a in axes], 'playableSectors': len(playable),
                           'massing': massing['source'] if massing else None, 'landmarksV5': landmarks}
    context = context_layer(wide, wide_digest, trees_body, output['bbox'], scene_ids, scene_trees, region=region, heights=heights)
    if v4:
        landmark_ids_all = landmark_ids
        context['buildings'] = [b for b in context['buildings'] if b['osmId'] not in landmark_ids_all]
    print('Context:', context['coverage'])
    # City street trees inside the playable box stay in the scene file (they are solid); the rest of
    # the surroundings goes to one file per sector, loaded by the scene's sector streaming.
    output['streetTrees'] = [t for t in context['trees'] if t.get('inScene')]
    # Sidewalk Inventory sides on the OSM roads (OSM's own sidewalk tags take precedence at runtime).
    output['sidewalkInventory'] = apply_sidewalk_inventory(output, context)
    print('Sidewalk Inventory:', output['sidewalkInventory']['matchedRoads'])
    split = split_context(context, output['bbox'], region)
    args.context_dir.mkdir(parents=True, exist_ok=True)
    for old in args.context_dir.glob('*.json'):
        old.unlink()
    for sid, body in sorted(split.items()):
        path = args.context_dir / (sid.replace(':', '_') + '.json')
        path.write_text(json.dumps({'version': 1, 'dataset': 'toronto-context', 'sector': sid, 'bounds': sector_bounds(sid), **body},
                                   ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    corridor_files = set()
    if v4:
        layer, stats = corridor_layer(wide, playable, output['bbox'], trees_body, heights, landmark_ids)
        apply_corridor_inventory(layer)
        waterfront_sectors = waterfront_stage(layer, output, wide_digest, trees_body, massing, nodes, landmark_ids, local) if WATERFRONT['osm'].exists() else set()
        playable |= waterfront_sectors
        for sid, body in sorted(layer.items()):
            b, (pw, pn, pe, ps) = sector_bounds(sid), V5_PAVING_BOX
            district = b[0] < pe and b[2] > pw and b[1] < ps and b[3] > pn
            midtown = any(b[0] < e and b[2] > w and b[1] < s and b[3] > n for w, n, e, s in MIDTOWN_BOXES)
            campus = b[0] < tc.UOFT_BOX[2] and b[2] > tc.UOFT_BOX[0] and b[1] < tc.UOFT_BOX[3] and b[3] > tc.UOFT_BOX[1]  # spec 0147: the campus's paved areas
            for key in ('plazas', 'barriers'):
                if not body.get(key) or not district and not (key == 'plazas' and (sid in waterfront_sectors or midtown or campus)):
                    body.pop(key, None)  # only the CN Tower district has paved areas and walls (spec 0043)
            if campus and not midtown and not district and sid not in waterfront_sectors and body.get('plazas'):
                body['plazas'] = [p for p in body['plazas'] if not p.get('under')]  # spec 0147: land cover stays a Midtown-only layer
                if not body['plazas']:
                    body.pop('plazas')
            if sid in waterfront_sectors:
                body['waterfront'] = True  # spec 0072: its paving stays even outside the district box
                for key in ('plazas',):
                    if not body.get(key):
                        body.pop(key, None)
            if midtown:
                body['midtown'] = True  # spec 0077 (revisão 1): paved forecourts around commercial buildings
            cw, cn, ce, cs = tc.CHINATOWN_BOX
            if b[0] < ce and b[2] > cw and b[1] < cs and b[3] > cn:
                body['chinatown'] = True  # spec 0083: storefront dressing of the Chinatown district (src/chinatown.js)
            kw, kn, ke, ks = tc.CASA_LOMA_BOX
            if b[0] < ke and b[2] > kw and b[1] < ks and b[3] > kn:
                body['casaLoma'] = True  # spec 0085: Parkwood to Casa Loma (src/casa-loma.js)
            if district:
                body['district'] = 'cn-tower'  # spec 0043: steps, planters and food stands drawn here
            path = args.context_dir / (sid.replace(':', '_') + '.json')
            path.write_text(json.dumps({'version': 1, 'dataset': 'toronto-corridor', 'sector': sid, 'bounds': sector_bounds(sid), 'playable': True, **body},
                                       ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
            corridor_files.add(sid)
        centreline = json.loads(gzip.decompress(CENTRELINE_SOURCE.read_bytes())) if CENTRELINE_SOURCE.exists() else None
        seen, roads = set(), []
        for body in layer.values():
            for road in body['roads']:
                if road['highway'] in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified'):
                    roads.append(road)
        corridor_report['buildings'] = stats
        corridor_report['centreline'] = tc.centreline_report(roads, centreline, local)
        if centreline:
            corridor_report['centrelineSource'] = centreline['source']
        print('Corridor:', len(layer), 'playable sectors', stats)
        print('Centreline:', {k: v for k, v in (corridor_report['centreline'] or {}).items() if k != 'nameDifferences'})
        region -= waterfront_sectors
        split = {sid: body for sid, body in split.items() if sid not in waterfront_sectors}
        extent = playable | region | set(cells(list(tc.RIVERDALE_SKYLINE)))  # spec 0114: and the towers its lookout sees
        skyline = skyline_layer(wide, extent, output['bbox'], heights, landmark_ids_all)
        # Spec 0043: the CN Tower placeholder is gone; the landmarks have their own file and models.
        (args.output.parent / SKYLINE_OUTPUT.name).write_text(json.dumps({'version': 1, 'dataset': 'toronto-skyline', 'origin': ORIGIN, 'buildings': skyline,
                                              'placeholders': [],
                                              'source': '© OpenStreetMap contributors; heights: City of Toronto 3D Massing 2025 (OGL – Toronto)'},
                                             separators=(',', ':')), encoding='utf-8')
        (args.output.parent / LANDMARKS_OUTPUT.name).write_text(json.dumps({'version': 1, 'dataset': 'toronto-landmarks', 'origin': ORIGIN, 'landmarks': landmark_records,
                                              'source': '© OpenStreetMap contributors (ODbL)', 'spec': '0043'}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        print('Landmarks:', [(l['id'], len(l['parts']), len(l['extras'])) for l in landmark_records])
        print('Skyline:', len(skyline), 'buildings,', f"{(args.output.parent / SKYLINE_OUTPUT.name).stat().st_size/1024:.0f} KB")
    output['context'] = {key: context[key] for key in ('bbox', 'bboxWgs84', 'sources', 'coverage')}
    output['sectorSize'] = SECTOR_SIZE
    output['sectors'] = sector_manifest(output['bbox'], context['bbox'], set(split) | corridor_files, playable=playable, region=region, reserved=reserved)
    if v4:
        # Spec 0019: the map's streets are their own file (the corridor made them ~850 KB).
        (args.output.parent / OVERVIEW_OUTPUT.name).write_text(json.dumps({'version': 1, 'dataset': 'toronto-overview', **overview(context, corridor=layer, surroundings=split)},
                                              ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        output['overview'] = {'file': 'data/toronto-overview.json'}
        terrain_box = terrain_wgs or (TERRAIN_SOUTH_V8, TERRAIN_BBOX[1], TERRAIN_BBOX[2], TERRAIN_EAST_V10)
        output['terrainBox'] = {'bbox': [round(v, 2) for v in project_bbox(terrain_box)], 'bboxWgs84': list(terrain_box)}
        if waterfront_sectors:
            output['waterfront'] = {'file': 'data/toronto-waterfront.json'}
        output['corridor'] = {**corridor_report, 'sources': wide_sources}
        car_roads = [[project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False) for n in e['nodes'] if n in nodes]
                     for e in wide['elements'] if e['type'] == 'way' and e.get('tags', {}).get('highway') in tc.CAR - {'service'}
                     and e.get('tags', {}).get('tunnel') in (None, 'no')]
        output['corridorStations'] = tc.station_registry(wide, nodes, local, car_roads)
        output['corridor']['unionBuilding'] = tc.UNION_BUILDING
        # Spec 0043 (revisão 8): the open underpasses, for the runtime to lower the HRDEM along them.
        def half_width(tags):
            if tags.get('highway') in ('footway', 'path', 'pedestrian'):
                return 1.5
            return 1.75 * int(str(tags.get('lanes', '2')).split(';')[0] or 2) + (2 if tags.get('cycleway:right') or tags.get('cycleway') else 0)
        output['underpasses'] = [{'osmId': e['id'], 'half': half_width(e.get('tags', {})),
                                  'points': [[round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False)] for n in e['nodes'] if n in nodes]}
                                 for e in sorted(wide['elements'], key=lambda e: e['id']) if e['type'] == 'way' and e['id'] in OPEN_UNDERPASSES]
        # Spec 0043 (revisão 10): the retaining walls of the CN Tower district, for the runtime to
        # square the HRDEM's 8 m slopes into vertical cuts (the rail corridor under the Rod Robbie Bridge).
        bx0, bz0, bx1, bz1 = V5_PAVING_BOX
        cut_walls = []
        for e in sorted(wide['elements'], key=lambda e: e['id']):
            if e['type'] != 'way' or e.get('tags', {}).get('barrier') != 'retaining_wall':
                continue
            pts = [[round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'], ORIGIN, rounded=False)] for n in e['nodes'] if n in nodes]
            if len(pts) >= 2 and any(bx0 <= x <= bx1 and bz0 <= z <= bz1 for x, z in pts):
                cut_walls.append({'osmId': e['id'], 'points': pts})
        output['cutWalls'] = cut_walls
    else:
        output['overview'] = overview(context)
    args.output.write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f"Toronto: {args.output} ({args.output.stat().st_size/1024:.0f} KB) {output['coverage']['waysByClass']} {output['coverage']['pointsByType']}")
    print('Sectors:', sum(s['status'] == 'playable' for s in output['sectors']), 'playable,', len(output['sectors']), 'total;',
          len(split) + len(corridor_files), 'files', f"{sum(f.stat().st_size for f in args.context_dir.glob('*.json'))/1024:.0f} KB")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
