"""V4 corridor of the Toronto scene (docs/specs/0019): Dundas West to Union Station.

Used by tools/import_toronto_city.py. Everything stays in the scene's one local frame (same
origin as the park, metres east/south) and on its fixed 200 m sector grid:

- playable sectors: within PLAY_REACH m of the OSM centrelines of the corridor's streets (Bloor
  St W east of the 0018 box, Queen's Park, University Ave, Front St W at Union Station);
- context sectors: within CONTEXT_REACH m, drawn as backdrop;
- reserved sectors: the CN Tower district, kept for V5 (data only, not walkable).

Heights come from the City of Toronto 3D Massing 2025 matched to the OSM outlines (the outline
stays OSM's); the Toronto Centreline is only compared with the OSM streets and reported.
"""
from __future__ import annotations

import collections
import json
import math
import pathlib
import re

PLAY_REACH = 180
CONTEXT_REACH = 500
MARGIN = 30
SKYLINE_MIN = 30
CAR = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'living_street',
       'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link'}
WALKS = {'footway', 'path', 'pedestrian', 'cycleway', 'steps'}
ROAD_TAGS = ('lanes', 'width', 'footway', 'surface', 'name', 'service', 'sidewalk', 'sidewalk:both', 'sidewalk:left', 'sidewalk:right',
             'oneway', 'crossing', 'crossing:markings', 'cycleway', 'cycleway:both', 'cycleway:left', 'cycleway:right',
             'cycleway:separation', 'access', 'foot', 'area', 'bridge', 'layer', 'tunnel', 'covered', 'parking:both',
             'parking:left', 'parking:right', 'turn:lanes', 'lanes:forward', 'lanes:backward')
BUILDING_TAGS = ('building', 'building:levels', 'height', 'min_height', 'building:min_level', 'roof:shape', 'roof:colour',
                 'building:colour', 'building:material', 'name', 'shop', 'amenity', 'layer')
# Streets that define the corridor: (name pattern, west lon, east lon).
AXES = [(r'^Bloor Street West$', -79.4500, -79.3940),
        (r"^Queen's Park( Crescent (East|West))?$", -79.3970, -79.3880),
        (r'^University Avenue$', -79.3920, -79.3830),
        (r'^Front Street West$', -79.3870, -79.3780),
        # Spec 0043 (V5): the CN Tower district's streets, south of the rail corridor.
        (r'^Bremner Boulevard$', -79.3950, -79.3800),
        (r'^Lower Simcoe Street$', -79.3880, -79.3820),
        (r'^Rees Street$', -79.3900, -79.3840),
        (r'^Navy Wharf Court$', -79.3950, -79.3880),
        (r'^John Street$', -79.3920, -79.3880),
        # Spec 0077 (V11), Midtown: (name, west lon, east lon, south lat, north lat). Eglinton Station to
        # 124 Eglinton Ave W (EC Toronto) and to Redpath Ave / Broadway Ave (The Parker, 122 Broadway Ave).
        # Spec 0080 (V13.1): on west past Oriole Pkwy to Sake Bar Kushi (257 Eglinton Ave W).
        (r'^Eglinton Avenue West$', -79.4072, -79.3980, 43.7040, 43.7080),
        (r'^Eglinton Avenue East$', -79.3990, -79.3935, 43.7040, 43.7090),
        (r'^Yonge Street$', -79.4000, -79.3955, 43.6962, 43.7120),
        (r'^Manor Road (East|West)$', -79.4008, -79.3945, 43.7016, 43.7035),
        (r'^Davisville Avenue$', -79.3970, -79.3945, 43.6967, 43.6990),
        (r'^Redpath Avenue$', -79.3950, -79.3910, 43.7060, 43.7122),
        (r'^Broadway Avenue$', -79.3992, -79.3910, 43.7095, 43.7120),
        # St Clair West Station to 6 Parkwood Ave.
        # Spec 0087: and east along the streetcar right of way to St Clair Station (Yonge St); the first matching pattern wins.
        (r'^St\. Clair Avenue (West|East)$', -79.4170, -79.3915, 43.6820, 43.6915),
        (r'^Parkwood Avenue$', -79.4110, -79.4090, 43.6840, 43.6885),
        # Spec 0083 (V15): Chinatown. Spadina Ave from Queen St W to College St, Dundas St W from Kensington Ave east
        # to University Ave (St Patrick Station: the walk from the V4 corridor), Baldwin St from Kensington Market to
        # McCaul St (Baldwin Village, Street Grill Bar at 20 Baldwin St) and McCaul St between Dundas and Baldwin.
        (r'^Spadina Avenue$', -79.4010, -79.3950, 43.6485, 43.6585),
        (r'^Dundas Street West$', -79.4020, -79.3885, 43.6500, 43.6560),
        (r'^Baldwin Street$', -79.4000, -79.3920, 43.6540, 43.6580),
        (r'^McCaul Street$', -79.3935, -79.3905, 43.6535, 43.6570),
        # Spec 0085 (V15.02): 6 Parkwood Ave to Casa Loma. Route A: St Clair Ave W to Spadina Rd, south to Austin
        # Terrace. Route B: Spadina Rd, Russell Hill Dr west, Walmer Rd south to Austin Terrace. Route C (scenic, from
        # Austin Terrace): Walmer Rd down the escarpment, Davenport Rd east, back up the Baldwin Steps to Spadina Rd.
        # Castle View Ave links Spadina Rd and Walmer Rd north of the castle.
        (r'^Spadina Road$', -79.4120, -79.4070, 43.6770, 43.6852),
        (r'^Austin Terrace$', -79.4125, -79.4080, 43.6780, 43.6795),
        (r'^Walmer Road$', -79.4125, -79.4090, 43.6768, 43.6825),
        (r'^Russell Hill Drive$', -79.4125, -79.4095, 43.6810, 43.6820),
        (r'^Castle View Avenue$', -79.4115, -79.4085, 43.6793, 43.6802),
        (r'^Davenport Road$', -79.4108, -79.4078, 43.6766, 43.6780)]
# Spec 0089: the streets that make the area between Midtown (Yonge & Eglinton) and St Clair West / Forest Hill playable:
# (name, west lon, east lon, south lat, north lat). Kept apart from AXES, whose first name match wins: these are checked
# for every way, so a street already in AXES (Spadina Rd, Yonge St, Eglinton Ave W) can run on without touching its entry.
FILL_AXES = [(r'^Spadina Road$', -79.4200, -79.4045, 43.6690, 43.7065),
             (r'^Russell Hill Road$', -79.4160, -79.4025, 43.6800, 43.7040),
             (r'^Warren Road$', -79.4150, -79.4075, 43.6895, 43.7040),
             (r'^Avenue Road$', -79.4090, -79.3935, 43.6685, 43.7045),
             (r'^Oriole Parkway$', -79.4065, -79.4005, 43.6905, 43.7050),
             (r'^Yonge Street$', -79.3985, -79.3875, 43.6730, 43.6965),
             (r'^Chaplin Crescent$', -79.4245, -79.3960, 43.6975, 43.7060),
             (r'^Forest Hill Road$', -79.4175, -79.4045, 43.6900, 43.7005),
             (r'^Old Forest Hill Road$', -79.4235, -79.4080, 43.6940, 43.7020),
             (r'^Kilbarry Road$', -79.4145, -79.3995, 43.6925, 43.6962),
             (r'^Lonsdale Road$', -79.4050, -79.3955, 43.6900, 43.6925),
             (r'^Heath Street (East|West)$', -79.4215, -79.3885, 43.6895, 43.6915),
             (r'^Eglinton Avenue West$', -79.4220, -79.4065, 43.7015, 43.7040),
             (r'^Davisville Avenue$', -79.3975, -79.3875, 43.6975, 43.7005),
             (r'^Merton Street$', -79.3965, -79.3880, 43.6955, 43.6980),
             # Spec 0089 (revisão 1): Casa Loma to the Bloor St corridor (the Annex, Yorkville, Dupont).
             (r'^Bathurst Street$', -79.4200, -79.4120, 43.6680, 43.6850),
             (r'^Walmer Road$', -79.4125, -79.4060, 43.6690, 43.6765),
             (r'^Kendal Avenue$', -79.4110, -79.4050, 43.6695, 43.6770),
             (r'^Madison Avenue$', -79.4075, -79.4020, 43.6665, 43.6780),
             (r'^Dupont Street$', -79.4220, -79.3970, 43.6710, 43.6775),
             (r'^Davenport Road$', -79.4230, -79.3875, 43.6725, 43.6785),
             (r'^(MacPherson|Bernard|Lowther|Cottingham) Avenue$|^Cottingham Street$', -79.4100, -79.3940, 43.6685, 43.6805),
             (r'^Roxborough Street (West|East)$', -79.3980, -79.3815, 43.6765, 43.6800),
             (r'^(Crescent Road|Belmont Street|Pears Avenue)$', -79.4000, -79.3845, 43.6745, 43.6780)]
# Spec 0085 (V15.02): the Casa Loma district (local metres: west, north, east, south): St Clair Ave W at Spadina Rd down
# to Davenport Rd, Walmer Rd to the Baldwin Steps. Inside the Midtown ground rules (MIDTOWN_BOXES).
CASA_LOMA_BOX = (4250, -3620, 4700, -2690)
# Spec 0083 (V15): the Chinatown district (local metres: west, north, east, south): Spadina Ave and Dundas St W,
# Kensington Ave to Beverley St, Cecil St / Baldwin St to Grange Ave / St Patrick St, plus Baldwin Village to McCaul
# St. Its corridor sectors are marked `chinatown` (storefront dressing, src/chinatown.js); nothing else changes there.
CHINATOWN_BOX = (5150, -560, 5900, 160)
# Spec 0043: landmarks built by their own generator (tools/landmarks/), not by the generic
# building pipeline. Each: outline way, extra ways that belong to it, entrance nodes. Parts
# (building:part) whose centre falls inside the outline go with it.
# Spec 0043: Lower Simcoe St and its two sidewalks pass under the rail corridor's bridges. OSM
# maps them `tunnel=yes`, `layer=-1`, but they are open-air at street level (the ground the HRDEM
# keeps under the rail bridges), and they are the route from Front St to Bremner Blvd. Only these
# four ways: the York St and Bay St underpasses of the approved V4 sectors are left as they were.
OPEN_UNDERPASSES = {37838053, 39162399, 39162535, 45476265}
# Spec 0043: paved ground (pedestrian areas, `area:highway` footways, squares, surface parking) is
# drawn only in the CN Tower district, south of the rail corridor (local metres: w, n, e, s). The
# approved V4 sectors keep their ground as it was.
V5_PAVING_BOX = (5800, 950, 7000, 1600)
PAVED_SURFACES = {'asphalt': 'asphalt', 'concrete': 'concrete', 'paving_stones': 'stone', 'sett': 'stone', 'wood': 'wood'}

# Spec 0077 (revisão 1): the Midtown areas (local x west, z north, x east, z south; the boxes of
# tools/fetch_toronto_midtown.py). There the OSM paved areas count, commercial and retail land is paved
# and construction land is bare earth.
# Spec 0089: the box of tools/fetch_toronto_midtown_fill.py (local metres: west, north, east, south).
FILL_BOX = (3504, -5694, 6081, -4247)
# Spec 0089 (revisão 1): the box of tools/fetch_toronto_annex.py north of the V4 corridor's tiles (so the approved Bloor sectors keep their ground rules).
ANNEX_BOX = (3504, -3523, 6202, -2400)
# Spec 0089 (revisão 2): west of Bathurst St (tools/fetch_toronto_west.py), north of the V4 corridor's tiles. Every sector that touches PLAY_BOXES is
# playable (the archive covers it whole), so the area needs no axes of its own.
WEST_BOX = (2013, -5694, 3504, -2400)
# Spec 0095: north of it, Dufferin St to the Midtown Eglinton box, up to the terrain's north edge (tools/fetch_toronto_north_west.py).
NORTH_WEST_BOX = (2013, -6807, 4712, -5694)
# Spec 0095 (revisão 2): the column north of Eglinton Ave W between Avenue Rd and Oriole Pkwy (x 4800-5000) was scenery only, a blank strip
# on the map; its archive (Midtown Eglinton) covers it whole.
EGLINTON_NORTH_BOX = (4712, -7000, 5000, -6000)
# Spec 0096: east of the Midtown Eglinton box, Eglinton Ave E from Mount Pleasant Rd to Bayview Ave (tools/fetch_toronto_eglinton_east.py).
EGLINTON_EAST_BOX = (6081, -6807, 7328, -5527)
# Spec 0097: north of the Midtown and Eglinton East boxes, Mount Pleasant Rd and Sherwood Park (tools/fetch_toronto_sherwood.py).
SHERWOOD_BOX = (5371, -7703, 7328, -6807)
# Spec 0102: south of Bloor St W, Lansdowne Ave to Spadina Ave, down to the terrain's south edge (tools/fetch_toronto_south.py). The ground rules
# (MIDTOWN_BOXES) start on the sector line just south of the approved Bloor sectors' 180 m band, which slopes up to the north-east, so two boxes; every sector that
# touches SOUTH_PLAY_BOX is playable (the archive and the V4 tiles cover it whole).
SOUTH_BOXES = ((1369, -400, 2013, 1709), (2013, -600, 5155, 1709))
SOUTH_PLAY_BOX = (1369, -1800, 5700, 1709)
# Spec 0109: North York Centre, Yonge St from Highway 401 to north of Mel Lastman Square, Beecroft Rd to Willowdale Ave. A detached area: its
# ground is a patch of the terrain file.
YONGE_SHEPPARD_BOX = (3600, -13600, 5400, -11600)
YONGE_SHEPPARD_CONTEXT = (3200, -13800, 5600, -11000)  # the scenery around it, to the edge of the archive (Highway 401 on the south)
# Spec 0114: Riverdale Park and its view: Broadview Station to just north of Gerrard St E, the east side of Broadview Ave to the west rim of the Don
# Valley. A detached area on the main terrain grid (tools/fetch_toronto_riverdale.py), inset from the sector lines so only whole sectors play.
RIVERDALE_BOX = (8210, -2990, 9190, -1610)
RIVERDALE_CONTEXT = (7810, -3390, 9590, -1210)  # the scenery around it
RIVERDALE_SKYLINE = (6200, -3400, 9600, 480)    # the towers between the valley and the older archives, for the distant skyline
# Spec 0119: downtown east of University Ave: Yonge St from King St to Rosedale, Dundas, Bloor St E, Sherbourne, Cabbagetown and the Don Valley, so the
# walk from University Ave to Riverdale Park is continuous (tools/fetch_toronto_downtown_east.py; the Riverdale archive covers the valley's east side).
# The play boxes are cut on sector lines the archives cover whole; the ground rules (MIDTOWN_BOXES) start at x 6600 so the approved V4 sectors keep theirs.
DOWNTOWN_EAST_PLAY = ((5800, -2995, 7654, 790), (7600, -2995, 8210, 400))
DOWNTOWN_EAST_BOXES = ((6600, -3000, 7654, 100), (6000, -2400, 6600, -1700), (6940, 100, 7654, 520), (7600, -2995, 8210, 400))  # the 2nd: Bloor–Yonge and east Yorkville (paved forecourts, not lawn)
# Spec 0133: Exhibition Place (Coca-Cola Coliseum, BMO Field, Enercare Centre), Fort York and Bathurst Quay, south of the spec 0102 box (tools/fetch_toronto_cne.py).
# The islands' own boxes start at z 2450 (x >= 4900), so the second box stops at z 2300: Billy Bishop's island and the Western Gap stay as spec 0076 left them.
CNE_PLAY = ((2800, 1600, 4900, 2700), (4900, 1600, 5640, 2300))
CNE_BOXES = ((2800, 1710, 4900, 2700), (4900, 1710, 5640, 2300))
PLAY_BOXES = (*CNE_PLAY, *DOWNTOWN_EAST_PLAY, YONGE_SHEPPARD_BOX, RIVERDALE_BOX, (2013, -5694, 3800, -1400), NORTH_WEST_BOX, EGLINTON_NORTH_BOX, EGLINTON_EAST_BOX, SOUTH_PLAY_BOX, SHERWOOD_BOX)  # also the context strips beside it: x to 3800, down to the Bloor W sectors (Dufferin to Christie)
MIDTOWN_BOXES = (*CNE_BOXES, *DOWNTOWN_EAST_BOXES, YONGE_SHEPPARD_BOX, RIVERDALE_BOX, (4712, -6807, 6081, -5527), (3705, -4024, 4752, -3189),
                 (4470, -5960, 4712, -5700), (5150, -5550, 5745, -4800),  # spec 0080 (V13.1): the Eglinton West strip to Avenue Rd
                 (3900, -3189, 4800, -2690),  # spec 0085 (V15.02): south of the Parkwood box, down to Davenport Rd (Casa Loma)
                 FILL_BOX, ANNEX_BOX, WEST_BOX, NORTH_WEST_BOX, EGLINTON_EAST_BOX, *SOUTH_BOXES, SHERWOOD_BOX,  # spec 0102: south of Bloor St W; spec 0096: Eglinton Ave E to Bayview Ave; spec 0095: north-west of the fill; spec 0089 rev. 1: the Annex and Yorkville; and spec 0089: between Midtown and St Clair West (Forest Hill, Lawrence Park South, Yonge St)
                 (4700, -4150, 5800, -3790))  # spec 0087: St Clair east, to St Clair Station (keep it last: crossings number apart there)
MIDTOWN_GROUND = {('landuse', 'commercial'): 'concrete', ('landuse', 'retail'): 'concrete',
                  ('landuse', 'construction'): 'dirt', ('landuse', 'brownfield'): 'dirt'}
# Spec 0077 (revisão 1): facade material (and storeys where OSM has none) of Midtown buildings, checked
# against satellite and Street View reference (2024 imagery). Fills only keys OSM does not have.
# Spec 0078 (revisão 2): what stands today where OSM maps something else, as observed by the owner (December 2026):
# the north-east corner of Redpath and Broadway is built (OSM maps the City's planned Dawn Redwood Park there). Drawn as
# the 4-storey glass base of 223 Redpath Ave (the height of its OSM podium part 1556452445); footprint = the OSM park's.
MIDTOWN_OWNER = {1555870758: {'building': 'apartments', 'building:levels': '4', 'building:material': 'glass', 'note': 'owner-observed 2026-12'}}
# Spec 0078 (revisão 2): Midtown's small parks (300–10 000 m²) are drawn with trees. Neither OSM nor the City's
# street-tree inventory holds park trees, so they are an estimate: a jittered 7 m grid inside the park, kept 2.8 m off
# the mapped walks, 2 m off playgrounds/pitches and buildings and out of the open lawns seen in the aerial imagery;
# `density` is the share of grid points that get a tree (the parkette's canopy is dense).
PARK_TREES = {'min_area': 300, 'max_area': 10000, 'step': 7.0, 'density': .55,
              'dense': {115224384: .95}, 'lawns': {115224384: ((5702, -6684, 9), (5703, -6662, 5.5)),
                        # Spec 0114: the open slope of Riverdale Park East, below the lookout: nothing stands between it and the skyline.
                        14345393: ((8905, -2050, 75), (8850, -1985, 85), (8790, -1915, 95), (8720, -1840, 95), (8930, -1950, 60), (8800, -2050, 60))}}
# Spec 0097: the big lawns of Sherwood Park (any size, by name) get a sparse scatter of mature trees: the open meadow stays open, the trees
# gather in loose groups (a second, coarser grid decides which groups are planted). The mapped woods keep their own trees (corridor-woods.js).
OPEN_PARKS = {'Sherwood Park': {'step': 15.0, 'density': .34}, 'Blythwood Ravine Park': {'step': 15.0, 'density': .3},
              'Keewatin Park lawn': {'step': 9.0, 'density': .5},
              'Allan Gardens': {'step': 12.0, 'density': .42}, 'Riverdale Park East': {'step': 16.0, 'density': .3}, 'Riverdale Park West': {'step': 13.0, 'density': .42}}
# The lawn of Keewatin Park (landuse=grass, no park tag): it takes the OPEN_PARKS rule under this name.
OPEN_GRASS = {122480059: 'Keewatin Park lawn'}
# Spec 0097: where the pitches, play areas and pools are drawn on the ground (their `sports` list in the sector): Sherwood Park and its streets.
SPORTS_BOXES = (YONGE_SHEPPARD_BOX, (5371, -7703, 7328, -6807),)
# spec 0147: the St. George campus of the University of Toronto (Queen's Park to Spadina Ave, Bloor St W to College St). It is not a Midtown box (no boulevard
# paving along its streets): only its mapped paved areas (the Circle, the quads, the plazas) are drawn, and its footways with no surface are paved.
UOFT_BOX = (5130, -1960, 5860, -780)


def sports_kind(tags):
    """Spec 0097: how a mapped leisure area is drawn: baseball, soccer, tennis, basketball, bowls, pitch, playground, splash or pool."""
    leisure = tags.get('leisure')
    if leisure == 'pitch':
        return {'baseball': 'baseball', 'softball': 'baseball', 'soccer': 'soccer', 'football': 'soccer', 'tennis': 'tennis', 'basketball': 'basketball',
                'bowls': 'bowls', 'croquet': 'bowls'}.get(tags.get('sport'), 'pitch')
    if leisure == 'playground':
        return 'splash' if tags.get('playground') == 'splash_pad' else 'playground'
    if leisure == 'swimming_pool':
        return 'pool'
    return None


# Spec 0097: back and front yards. The City inventory only lists street trees, so the lots of the houses around Sherwood Park and Sake Bar Kushi
# were bare lawn between rows of roofs. ESTIMATED yard trees: a jittered grid inside the residential blocks, off the streets, the walls and the pools.
YARD_BOXES = (YONGE_SHEPPARD_BOX, RIVERDALE_BOX, (6600, -3000, 8210, -1900), (5371, -7703, 7328, -6120), (4430, -6120, 5010, -5700))
YARD_TREES = {'step': 13.0, 'density': .42, 'road': 6.0, 'building': 3.6}


def placed_trees(trees):
    """Spec 0114: the City's inventory puts the trees it has no position for on one point of their address; three or more on the same spot are
    those, not trees that stand there (one such pile stood in front of the Riverdale lookout)."""
    spots = collections.Counter((t['lat'], t['lon']) for t in trees)
    return [t for t in trees if spots[(t['lat'], t['lon'])] < 3]


def estimate_yard_trees(blocks, walks, avoid):
    """Spec 0097: deterministic estimated trees in the yards of residential blocks. blocks: [(osmId, ring)], walks: [line] (streets and paths),
    avoid: [ring] (buildings, pools, courts). Returns [(osmId, k, x, z)]."""
    def seg(p, a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
        return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)
    near_line = lambda p, line, d: any(seg(p, a, b) < d for a, b in zip(line, line[1:]))
    rnd = lambda i: (math.sin(i * 127.1 + 11.7) * 43758.5453) % 1
    step = YARD_TREES['step']
    out = []
    for osm_id, ring in blocks:
        ring = ring[:-1] if ring[0] == ring[-1] else ring
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        close = [w for w in walks if any(min(xs) - 8 <= q[0] <= max(xs) + 8 and min(zs) - 8 <= q[1] <= max(zs) + 8 for q in w)]
        homes = [a for a in avoid if any(min(xs) - 8 <= q[0] <= max(xs) + 8 and min(zs) - 8 <= q[1] <= max(zs) + 8 for q in a)]
        k = 0
        i = math.floor(min(xs) / step)
        while i * step < max(xs):
            j = math.floor(min(zs) / step)
            while j * step < max(zs):
                k += 1  # a grid aligned to the world, so two blocks never plant the same spot twice
                seed = i * 7919 + j * 104729
                p = ((i + .15 + rnd(seed) * .7) * step, (j + .15 + rnd(seed + 91) * .7) * step)
                if rnd(seed + 7) < YARD_TREES['density'] and point_in(p, ring + [ring[0]]) \
                        and not any(near_line(p, w, YARD_TREES['road']) for w in close) \
                        and not any(point_in(p, a) or near_line(p, a + [a[0]], YARD_TREES['building']) for a in homes):
                    out.append((osm_id, f'{i}:{j}', round(p[0], 2), round(p[1], 2)))
                j += 1
            i += 1
    return out


def estimate_park_trees(parks, walks, avoid, names=None):
    """Spec 0078 (revisão 2): deterministic estimated trees for small parks. parks: [(osmId, ring)], walks: [line],
    avoid: [ring]; names: {osmId: name} (spec 0097: the open parks of OPEN_PARKS, of any size). Returns [(osmId, k, x, z)]."""
    names = names or {}
    def seg(p, a, b):
        dx, dz = b[0] - a[0], b[1] - a[1]
        t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
        return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)
    near_line = lambda p, line, d: any(seg(p, a, b) < d for a, b in zip(line, line[1:]))
    rnd = lambda i: (math.sin(i * 127.1 + 11.7) * 43758.5453) % 1
    out = []
    for osm_id, ring in parks:
        ring = ring[:-1] if ring[0] == ring[-1] else ring
        area = abs(sum(ring[i][0] * ring[(i + 1) % len(ring)][1] - ring[(i + 1) % len(ring)][0] * ring[i][1] for i in range(len(ring)))) / 2
        open_park = OPEN_PARKS.get(names.get(osm_id))  # spec 0097
        if not open_park and not PARK_TREES['min_area'] <= area <= PARK_TREES['max_area']:
            continue
        density = open_park['density'] if open_park else PARK_TREES['dense'].get(osm_id, PARK_TREES['density'])
        xs, zs = [p[0] for p in ring], [p[1] for p in ring]
        # Only what comes near this park can matter (same result, minutes faster).
        near_walks, near_avoid = ([l for l in lines if max(q[0] for q in l) > min(xs) - 5 and min(q[0] for q in l) < max(xs) + 5
                                   and max(q[1] for q in l) > min(zs) - 5 and min(q[1] for q in l) < max(zs) + 5] for lines in (walks, avoid))
        k, step = 0, open_park['step'] if open_park else PARK_TREES['step']
        x = min(xs) + step / 2
        while x < max(xs):
            z = min(zs) + step / 2
            while z < max(zs):
                k += 1
                seed = osm_id % 100003 + k * 31
                p = (x + (rnd(seed) - .5) * 3.4, z + (rnd(seed + 91) - .5) * 3.4)
                if rnd(seed + 7) < density and point_in(p, ring + [ring[0]]) and not near_line(p, ring + [ring[0]], 1.2) \
                        and not any(near_line(p, w, 2.8) for w in near_walks) \
                        and not any(point_in(p, a) or near_line(p, a, 2.0) for a in near_avoid) \
                        and not any(math.hypot(p[0] - cx, p[1] - cz) < r for cx, cz, r in PARK_TREES['lawns'].get(osm_id, ())):
                    out.append((osm_id, k, round(p[0], 2), round(p[1], 2)))
                z += step
            x += step
    return out


# Spec 0078 (revisão 4): what the owner reports at Redpath & Roehampton, checked against the aerial imagery
# (looked at, not copied) where it shows it. Local metres; applied to the merged OSM before anything is read.
#   drop: the second driveway to the Minto Roehampton garage (122453292, a 2011 Bing trace beside 1571502618:
#         one ramp in reality);
#   extend/tags: the lane west of 150 Redpath (208293365) runs on, one narrow lane, to the parking behind the tower;
#   add: that parking (the lawn between the lane, the Radley and the shops: cars in the imagery);
#   tags: 150 Redpath's two 7-storey east wings stand over an open plaza (columns, recessed ground floor).
# Spec 0134: a bridge building (OSM layer 2) that crosses a street, with no height in OSM: Elizabeth St at the
# hospitals (1364392677). The street runs under it, so it starts above the traffic. The brick connector over Mount
# Pleasant Rd (1002170070) is dropped instead (owner: street clear, no floating building) (way id → tags added before anything is read; tests/bridge-buildings.test.js).
BRIDGE_BUILDINGS = {1364392677: {'height': '11', 'min_height': '6'}}
MIDTOWN_EDITS = {
    # Revisão 5: 1422572229 (landuse=construction around The Corner on Broadway) is finished: Untitled Toronto.
    # Revisão 6: 167925771 is a Bing-traced loop through the lawn north of Roehampton (satellite: grass and trees).
    # 798778855: the footpath from the Eglinton lot along 60185759 to Eglinton (the buildings stand side by side).
    'drop': {122453292, 1422572229, 167925771, 798778855, 1002170070},
    # Revisão 6: the aisle 208295496 stops at the court behind 150 Redpath (way id → nodes kept).
    'truncate': {208295496: 4},
    'extend': {208293365: [(5719.4, -6252.0), (5722.6, -6241.0), (5724.0, -6236.0)]},
    'tags': {208293365: {'width': '3.2', 'lanes': '1'}, 1024100993: {'min_height': '7'}, 1024100994: {'min_height': '7'}},
    'add': [
        # Revisão 5: the paved court behind 150 Redpath down to the buildings on Eglinton and the Eglinton lot
        # (satellite); the lawn with big trees south of The Radley stays green.
        {'id': -78001, 'tags': {'amenity': 'parking', 'parking': 'surface', 'access': 'private', 'note': 'owner-reported'},
         'ring': [(5712, -6246), (5718, -6249), (5725, -6247), (5739, -6251), (5741, -6244), (5758, -6249), (5766, -6251),
                  (5769, -6243), (5762, -6239.5), (5754, -6237), (5732, -6231), (5721, -6228), (5712, -6226.5)]},
        # Revisão 5: Untitled Toronto (two towers, 37 and 26 storeys, on a shared 7-storey podium; UrbanToronto,
        # Aug 2025). Footprints are estimates inside the old construction outline, clear of The Corner on Broadway.
        {'id': -78002, 'tags': {'building': 'apartments', 'building:levels': '7', 'building:material': 'glass',
                                'name': 'Untitled Toronto', 'note': 'owner-reported; footprint estimated'},
         'ring': [(5772.9, -6511.6), (5825.7, -6526.9), (5802.6, -6606.6), (5747.3, -6592.6), (5742.3, -6609.9),
                  (5712.6, -6601.3), (5723.1, -6564.8), (5754.8, -6574.0)]},
        {'id': -78003, 'tags': {'building:part': 'yes', 'building:levels': '37'},
         'ring': [(5784.9, -6520.3), (5815.6, -6529.2), (5808.4, -6554.2), (5777.7, -6545.3)]},
        {'id': -78004, 'tags': {'building:part': 'yes', 'building:levels': '26'},
         'ring': [(5773.2, -6567.9), (5802.0, -6576.2), (5794.8, -6601.2), (5766.0, -6592.9)]},
    ],
    # Revisão 5: street trees of the city inventory standing on the hoarding line went with the works.
    'clear_trees': [(1422571402, 2.5)],
    # Revisão 5: estimated trees: 177 Redpath's corner (Street View) and the lawn south of The Radley (satellite).
    'trees': [(5793.9, -6330.5), (5781.9, -6337.4), (5689.0, -6229.0), (5697.5, -6238.5), (5706.0, -6230.0), (5690.0, -6241.5)],
}


# Spec 0095 (revisão 1): streets that are straight in reality but whose OSM nodes wander up to 1.6 m off the line (Eglinton Ave W between
# Bathurst St and Yonge St), which made the kerbs, the centre line and the lane paint wave. (name, x from, x to) in local metres; the nodes of
# the street and everything along it (sidewalks, cycle tracks, crossings, signals) within BAND m are moved onto the fitted line, fading out
# over FADE m past both ends and from BAND to BAND_OUT m across, so cross streets bend smoothly into it. Building outlines do not move.
STRAIGHT_STREETS = (('Eglinton Avenue West', 3000, 5371), ('Eglinton Avenue East', 5371, 7300))  # spec 0096: and east to Bayview Ave
STRAIGHT_BAND, STRAIGHT_BAND_OUT, STRAIGHT_FADE = 22.0, 40.0, 150.0


def straighten_streets(raw, origin, streets=STRAIGHT_STREETS):
    """Moves the nodes along each street of `streets` onto its least-squares line, in place. Returns {name: (largest shift, nodes moved)}."""
    lat0, lon0 = origin['lat'], origin['lon']
    k = 111_320 * math.cos(math.radians(lat0))
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    local = lambda n: ((n['lon'] - lon0) * k, -(n['lat'] - lat0) * 111_320)
    ways = [e for e in raw['elements'] if e['type'] == 'way']
    building, other = set(), set()
    for w in ways:
        t = w.get('tags', {})
        if any(key in t for key in ('building', 'building:part', 'leisure', 'amenity', 'landuse')) and 'highway' not in t:
            building.update(w.get('nodes', []))  # buildings, pools, parks, landuse: outlines stay as mapped
        else:
            other.update(w.get('nodes', []))  # streets, paths, rail, bridges and untagged relation members (the street's own areas)
    other -= building  # a node shared with an outline stays put
    report = {}
    for name, x0, x1 in streets:
        road = {n for w in ways if w.get('tags', {}).get('name') == name and w['tags'].get('highway') in CAR and w['tags'].get('oneway') != 'yes'
                for n in w['nodes'] if n in nodes}
        pts = [local(nodes[n]) for n in road]
        pts = [p for p in pts if x0 <= p[0] <= x1]
        if len(pts) < 3:
            continue
        mx, mz = sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)
        sxx = sum((p[0] - mx) ** 2 for p in pts); sxz = sum((p[0] - mx) * (p[1] - mz) for p in pts)
        slope = sxz / sxx
        d = (1 / math.hypot(1, slope), slope / math.hypot(1, slope)); nrm = (-d[1], d[0])
        along = lambda p: (p[0] - mx) * d[0] + (p[1] - mz) * d[1]
        across = lambda p: (p[0] - mx) * nrm[0] + (p[1] - mz) * nrm[1]
        # The street's offset from the line, piecewise linear along it (sorted by position).
        profile = sorted((along(p), across(p)) for p in pts)
        s0, s1 = profile[0][0], profile[-1][0]

        def offset(s):
            if s <= s0:
                return profile[0][1]
            if s >= s1:
                return profile[-1][1]
            lo, hi = 0, len(profile) - 1
            while hi - lo > 1:
                mid = (lo + hi) // 2
                lo, hi = (mid, hi) if profile[mid][0] <= s else (lo, mid)
            (sa, ra), (sb, rb) = profile[lo], profile[hi]
            return ra + (rb - ra) * ((s - sa) / ((sb - sa) or 1))
        smooth = lambda t: t * t * (3 - 2 * t)
        moved, largest = 0, 0.0
        for nid, n in nodes.items():
            street_point = any(key in n.get('tags', {}) for key in ('highway', 'railway', 'crossing', 'public_transport'))
            if nid not in other and not street_point:
                continue  # outlines and the shops, entrances and trees mapped inside or at them stay put
            p = local(n)
            s, r = along(p), across(p)
            if s < s0 - STRAIGHT_FADE or s > s1 + STRAIGHT_FADE:
                continue
            off = offset(s)
            gap = abs(r - off)
            if gap >= STRAIGHT_BAND_OUT:
                continue
            w_end = smooth(max(0.0, min(1.0, min(s - (s0 - STRAIGHT_FADE), (s1 + STRAIGHT_FADE) - s) / STRAIGHT_FADE)))
            w_band = 1.0 if gap <= STRAIGHT_BAND else smooth((STRAIGHT_BAND_OUT - gap) / (STRAIGHT_BAND_OUT - STRAIGHT_BAND))
            shift = -off * w_end * w_band
            if abs(shift) < 0.01:
                continue
            x, z = p[0] + nrm[0] * shift, p[1] + nrm[1] * shift
            n['lat'], n['lon'] = lat0 - z / 111_320, lon0 + x / k
            moved += 1; largest = max(largest, abs(shift))
        report[name] = (round(largest, 2), moved)
    return report


# Spec 0099: St Clair Ave, Dufferin St to Yonge St, as the finished right-of-way avenue. OSM draws each block of its two one-way carriageways and its
# two streetcar tracks by hand (offsets wander 1 to 3 m, a turn lane moves the centre line), so the kerbs waved. Everything along the avenue is
# laid on one cross-section round the streetcar tracks' own axis (their middle line, with its real bends but without the wobble), in metres
# from the axis: track centre, carriageway centre and width, sidewalk centre. Between track and carriageway stay 2.2 m for the platforms.
ROW_STREETS = ('St. Clair Avenue West', 'St. Clair Avenue East')
ROW_WEST = (530112432, 552152957, 781163005, 781163006, 530303000, 551680885)  # the westbound track, west to east
ROW_EAST = (32597028, 19931908, 810626771, 781163007, 251833480, 20344006, 551680887)
ROW_LOOP = (781163071, (1593905995, -1), 781163070, 16264465)  # round St Clair Station, after the eastbound track (-1: against the way)
ROW_SECTION = {'track': 1.75, 'road': 8.2, 'width': 5.6, 'walk': 12.6}
ROW_X = (2040, 5700)       # where the section holds, local x
ROW_FADE = (60, 35)        # metres to the mapped geometry before and after it
ROW_WOBBLE = 1.1           # the axis may leave the mapped tracks by this much
ROW_PLATFORMS = {1420258262: 'Tweedsmuir Ave', 1420258263: 'Tweedsmuir Ave', 1420258264: 'Spadina Rd', 1420258265: 'Spadina Rd', 1420258266: 'Russell Hill Rd',
                 1420258267: 'Russell Hill Rd', 1420258268: 'Dunvegan Rd', 1420258269: 'Dunvegan Rd', 1102760697: 'Avenue Rd', 1102760698: 'Avenue Rd',
                 1593905572: 'Deer Park Cres', 1593905573: 'Deer Park Cres', 781163013: 'Yonge St', 1386314509: 'St Clair Station'}


class RowAxis:
    """The avenue's axis: a polyline with `project(p) -> (s, r)` (r to the right of eastbound travel, south) and `at(s, r)`."""

    def __init__(self, points):
        self.points = points
        self.s = [0.0]
        for a, b in zip(points, points[1:]):
            self.s.append(self.s[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))

    def _segment(self, value, key):
        lo, hi = 0, len(self.points) - 1
        while hi - lo > 1:
            mid = (lo + hi) // 2
            lo, hi = (mid, hi) if key(mid) <= value else (lo, mid)
        return lo

    def project(self, p):
        i = self._segment(p[0], lambda k: self.points[k][0])
        best = None
        for j in range(max(0, i - 6), min(len(self.points) - 1, i + 7)):
            a, b = self.points[j], self.points[j + 1]
            l = self.s[j + 1] - self.s[j]
            u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
            t = max(0.0, min(l, (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]))
            q = (a[0] + u[0] * t, a[1] + u[1] * t)
            d = math.hypot(p[0] - q[0], p[1] - q[1])
            if best is None or d < best[0]:
                best = (d, self.s[j] + t, -(p[0] - q[0]) * u[1] + (p[1] - q[1]) * u[0])
        return best[1], math.copysign(best[0], best[2])

    def at(self, s, r=0.0):
        i = self._segment(s, lambda k: self.s[k])
        a, b = self.points[i], self.points[i + 1]
        l = self.s[i + 1] - self.s[i]
        u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
        t = s - self.s[i]
        return a[0] + u[0] * t - u[1] * r, a[1] + u[1] * t + u[0] * r


def row_axis(west, east, x0, x1):
    """The axis from the two tracks (sorted by x): their middle line, reduced to the few straights that stay within ROW_WOBBLE, its bends eased."""
    def z(line, x):
        i = max(1, min(len(line) - 1, next((k for k, p in enumerate(line) if p[0] >= x), len(line) - 1)))
        a, b = line[i - 1], line[i]
        return a[1] + (b[1] - a[1]) * (x - a[0]) / ((b[0] - a[0]) or 1)
    middle = [(float(x), (z(west, x) + z(east, x)) / 2) for x in range(int(x0), int(x1) + 1, 5)]

    def simplify(points):
        a, b = points[0], points[-1]
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        far = max(range(len(points)), key=lambda k: abs((points[k][0] - a[0]) * (b[1] - a[1]) - (points[k][1] - a[1]) * (b[0] - a[0])))
        off = abs((points[far][0] - a[0]) * (b[1] - a[1]) - (points[far][1] - a[1]) * (b[0] - a[0])) / l
        return [a, b] if off <= ROW_WOBBLE else simplify(points[:far + 1])[:-1] + simplify(points[far:])
    bends = simplify(middle)
    straight = [z(bends, p[0]) for p in middle]
    reach = 8  # 40 m each way
    eased = [sum(straight[max(0, i - r)] + straight[min(len(straight) - 1, i + r)] for r in range(reach + 1)) / (2 * reach + 2) for i in range(len(straight))]
    eased[0], eased[-1] = straight[0], straight[-1]
    return RowAxis([(p[0], v) for p, v in zip(middle, eased)])


def finish_right_of_way(raw, origin):
    """Spec 0099: lays St Clair Ave on ROW_SECTION, in place, and returns the streetcar line (tracks, platforms, carriageways) for its own file."""
    lat0, lon0 = origin['lat'], origin['lon']
    k = 111_320 * math.cos(math.radians(lat0))
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    if any(w not in ways for w in (*ROW_WEST, *ROW_EAST)):
        return None
    local = lambda n: ((nodes[n]['lon'] - lon0) * k, -(nodes[n]['lat'] - lat0) * 111_320)
    line = lambda ids: sorted({local(n) for w in ids for n in ways[w]['nodes'] if n in nodes})
    west, east = line(ROW_WEST), line(ROW_EAST)
    axis = row_axis(west, east, ROW_X[0] - 200, 5760)
    tracks = RowAxis([(x, (_z(west, x) + _z(east, x)) / 2) for x in (p[0] for p in axis.points)])
    outline, member = set(), collections.defaultdict(set)
    for w in ways.values():
        t = w.get('tags', {})
        if any(key in t for key in ('building', 'building:part', 'leisure', 'amenity', 'landuse')) and 'highway' not in t:
            outline.update(w['nodes'])
        elif t.get('railway') == 'tram' and w['id'] in (*ROW_WEST, *ROW_EAST):
            for n in w['nodes']:
                member[n].add('west' if w['id'] in ROW_WEST else 'east')
        elif t.get('name') in ROW_STREETS and t.get('highway') in CAR and t.get('oneway') == 'yes':
            for n in w['nodes']:
                member[n].add('road')
        elif t.get('footway') == 'sidewalk':
            for n in w['nodes']:
                member[n].add('walk')
        else:
            for n in w['nodes']:
                member[n].add('other')
    smooth = lambda t: t * t * (3 - 2 * t)
    S = ROW_SECTION
    stops = ((0, 0), (S['track'], S['track']), (7.4, S['road']), (12.5, S['walk']), (22, 22))
    first, last = axis.project((ROW_X[0], tracks.at(tracks.project((ROW_X[0], _z(west, ROW_X[0])))[0])[1]))[0], axis.project((ROW_X[1], _z(west, ROW_X[1])))[0]
    moved, largest = 0, 0.0
    for nid, n in nodes.items():
        kinds = member.get(nid, set())
        point = any(key in n.get('tags', {}) for key in ('highway', 'railway', 'crossing', 'public_transport'))
        if nid in outline or not (kinds or point):
            continue
        p = local(nid)
        if not ROW_X[0] - 150 < p[0] < ROW_X[1] + 100 or abs(p[1] - _z(west, p[0])) > 60:
            continue
        s, r = axis.project(p)
        off = tracks.project(p)[1]  # from the mapped tracks' middle line
        size, sign = abs(off), 1 if off >= 0 else -1
        if size >= 40:
            continue
        ends = smooth(max(0.0, min(1.0, (s - first + ROW_FADE[0]) / ROW_FADE[0], (last + ROW_FADE[1] - s) / ROW_FADE[1])))
        if 'west' in kinds or 'east' in kinds:
            goal = -S['track'] if 'west' in kinds else S['track']
        elif 'road' in kinds and 4 < size < 12:
            goal = sign * S['road']
        elif 'walk' in kinds and 10.4 < size < 17:
            goal = sign * S['walk']
        elif size < 22:
            i = next(j for j in range(1, len(stops)) if size <= stops[j][0])
            (a, fa), (b, fb) = stops[i - 1], stops[i]
            goal = sign * (fa + (fb - fa) * (size - a) / (b - a))
        else:
            goal = r + (off - r) * smooth((40 - size) / 18)
        shift = (goal - r) * ends
        if abs(shift) < .01:
            continue
        x, z = axis.at(s, r + shift)
        n['lat'], n['lon'] = lat0 - z / 111_320, lon0 + x / k
        moved += 1; largest = max(largest, abs(shift))
    for w in ways.values():
        t = w.get('tags', {})
        if t.get('name') in ROW_STREETS and t.get('highway') in CAR and t.get('oneway') == 'yes':
            x = sum(local(n)[0] for n in w['nodes']) / len(w['nodes'])
            if ROW_X[0] <= x <= ROW_X[1] + 10:
                w['tags'] = {**{key: v for key, v in t.items() if not key.startswith('turn:lanes')}, 'lanes': '2', 'width': str(S['width'])}
    print('Right of way (spec 0099): largest shift', round(largest, 2), 'm,', moved, 'nodes')
    return row_line(axis, ways, nodes, local)


def _z(line, x):
    i = max(1, min(len(line) - 1, next((k for k, p in enumerate(line) if p[0] >= x), len(line) - 1)))
    a, b = line[i - 1], line[i]
    return a[1] + (b[1] - a[1]) * (x - a[0]) / ((b[0] - a[0]) or 1)


def row_line(axis, ways, nodes, local):
    """The 512 streetcar between St Clair West and St Clair stations: `route` out and back round St Clair Station's loop, `platforms` (OSM), `carriageways`."""
    ordered = lambda w: [local(n) for n in (ways[w]['nodes'] if not isinstance(w, tuple) else ways[w[0]]['nodes'][::-1])]
    east = [p for w in ROW_EAST for p in ordered(w)]
    west = [p for w in ROW_WEST for p in ordered(w)]
    # The straight part follows the section from the tunnel (x 3985) to where it ends, then the mapped track.
    edge = axis.project(axis.at(axis.project((ROW_X[1] - 40, _z(sorted(west), ROW_X[1] - 40)))[0]))[0]
    start = axis.project((3985, _z(sorted(west), 3985)))[0]
    steps = lambda r: [axis.at(start + i * 5, r) for i in range(int((edge - start) / 5) + 1)]
    out_, back = steps(ROW_SECTION['track']), steps(-ROW_SECTION['track'])
    route = out_ + sorted(p for p in east if p[0] > out_[-1][0] + 1)
    for w in ROW_LOOP:
        route += ordered(w)
    route += sorted((p for p in west if p[0] > back[-1][0] + 1), reverse=True) + back[::-1]
    clean = [route[0]]
    for p in route[1:]:
        if math.hypot(p[0] - clean[-1][0], p[1] - clean[-1][1]) > .3:
            clean.append(p)
    platforms = []
    for wid, name in ROW_PLATFORMS.items():
        w = ways[wid]
        ring = [local(n) for n in w['nodes']]
        item = {'osmId': wid, 'name': name, 'ref': w['tags'].get('ref'), 'shelter': w['tags'].get('shelter') == 'yes'}
        if name == 'St Clair Station':
            item.update(direction='loop', ring=[[round(v, 2) for v in p] for p in ring])
        else:
            at = [axis.project(p) for p in ring]
            item.update(direction='east' if sum(r for _, r in at) > 0 else 'west', s=[round(min(s for s, _ in at), 2), round(max(s for s, _ in at), 2)])
        platforms.append(item)
    # Where cross streets, driveways and crosswalks cut the strips between the tracks and the carriageways: [s from, s to] on each side.
    gaps = {'east': [], 'west': []}
    for w in ways.values():
        t = w.get('tags', {})
        street = t.get('highway') in CAR or t.get('highway') == 'service'
        if not (street or t.get('footway') == 'crossing') or t.get('name') in ROW_STREETS or not all(n in nodes for n in w['nodes']):
            continue
        pts = [local(n) for n in w['nodes']]
        if max(p[0] for p in pts) < axis.points[0][0] or min(p[0] for p in pts) > axis.points[-1][0] or not any(abs(p[1] - _z(axis.points, p[0])) < 90 for p in pts):
            continue
        spots = [axis.project((a[0] + (b[0] - a[0]) * k / 40, a[1] + (b[1] - a[1]) * k / 40)) for a, b in zip(pts, pts[1:]) for k in range(41)]
        if all(abs(r) < 3.5 for _, r in spots):
            continue  # a private way drawn on the tracks (spec 0086)
        reach = 2.2 if not street else 7.5 if t['highway'] in ('primary', 'secondary', 'tertiary') else 5.5 if t['highway'] != 'service' else 4.5
        for side, sign in (('east', 1), ('west', -1)):
            hit = [s for s, r in spots if 1 < r * sign < 5.6]
            if hit:
                gaps[side].append([round(min(hit) - reach, 1), round(max(hit) + reach, 1)])
    for side, items in gaps.items():
        merged = []
        for a, b in sorted(items):
            if merged and a <= merged[-1][1] + 3:
                merged[-1][1] = max(merged[-1][1], b)
            else:
                merged.append([a, b])
        gaps[side] = merged
    cars = {}
    for side, keep in (('east', 1), ('west', -1)):
        lines = sorted({(round(p[0], 2), round(p[1], 2)) for w in ways.values() if w.get('tags', {}).get('name') in ROW_STREETS and w['tags'].get('highway') in CAR and w['tags'].get('oneway') == 'yes'
                        and (local(w['nodes'][-1])[0] > local(w['nodes'][0])[0]) == (keep > 0) for p in map(local, w['nodes'])})
        cars[side] = [list(p) for p in lines if p[0] >= ROW_X[0] - 30]
    two = [list(map(lambda v: round(v, 2), p)) for p in sorted({local(n) for w in ways.values() if w.get('tags', {}).get('name') in ROW_STREETS and w['tags'].get('highway') in CAR and w['tags'].get('oneway') != 'yes' for n in w['nodes']})]
    r2 = lambda pts: [[round(x, 2), round(z, 2)] for x, z in pts]
    tunnels = [{'name': 'east', 's': round(axis.project(local(ways[20344006]['nodes'][0]))[0], 2), 'into': -1}, {'name': 'west', 's': round(axis.project(local(ways[810626771]['nodes'][-1]))[0], 2), 'into': 1}]
    return {'version': 1, 'dataset': 'toronto-streetcar', 'spec': '0099', 'section': ROW_SECTION, 'axis': r2(axis.points), 'route': r2(clean), 'platforms': platforms,
            'tunnels': tunnels, 'gaps': gaps, 'carriageways': {**cars, 'eastEnd': two}, 'source': '© OpenStreetMap contributors (ODbL)'}


# Spec 0109: retail streets where an untagged small building stays a shop; elsewhere in the box it is a house.
YONGE_SHEPPARD_STREETS = {'Yonge Street', 'Sheppard Avenue East', 'Sheppard Avenue West'}

# The complexes: a podium with shopfronts under towers. OSM way: (storeys of the podium, its walls, what the towers are, total storeys when
# OSM maps no tower part). The podium is a landmark (tools/landmarks/village-shops.mjs, `podium`); its towers stay ordinary buildings that
# start on its roof. Walls and podium storeys are estimates from general knowledge.
YONGE_SHEPPARD_PODIUMS = {
    111776347: (3, 'glass', 'office', 0),       # Yonge Sheppard Centre
    30826663: (4, 'glass', 'apartments', 0),    # Hullmark Centre
    79418485: (3, 'glass', 'apartments', 0),    # Emerald Park
    34976916: (3, 'stone', 'apartments', 0),    # Empress Walk
    31443988: (3, 'stone', 'office', 0),        # North York Centre
    97180145: (3, 'stone', 'office', 0),        # 5140 Yonge St
    661193603: (3, 'stone', 'office', 0),       # Madison Centre
    595221801: (3, 'glass', 'apartments', 0),   # Ultima
    61843026: (2, 'glass', 'office', 0),        # 5000 Yonge St
    660624564: (3, 'stone', 'office', 0),       # 5001 Yonge St
    1293574177: (3, 'glass', 'apartments', 0),  # Pearl Place
    256389315: (3, 'glass', 'apartments', 0),   # Gibson Square
    661193667: (3, 'glass', 'apartments', 0),   # Gibson Square, west
    584926219: (3, 'glass', 'apartments', 0),   # Beacon
    661345988: (2, 'stone', 'office', 0),       # 5255 Yonge St
    661345981: (2, 'glass', 'apartments', 0),   # 5221 Yonge St
    587012151: (2, 'stone', 'office', 0),       # 5075 Yonge St
    43125683: (3, 'glass', 'office', 0),        # Nestle Canada Building
    661193594: (2, 'stone', 'apartments', 0),   # Spring Garden Ave
    61842990: (3, 'glass', 'apartments', 0),    # 23-33 Sheppard Ave E
    61843024: (2, 'stone', 'office', 9),        # 45 Sheppard Ave E
    61982577: (2, 'stone', 'office', 14),       # 100 Sheppard Ave E
    32333513: (2, 'glass', 'office', 0),        # 4711 Yonge St
    32326427: (2, 'stone', 'apartments', 22),   # Yonge St at Avondale Ave
    32326429: (2, 'stone', 'apartments', 28),   # Residences of Avondale
    1502245958: (3, 'glass', 'office', 6),      # the south-west corner of Yonge and Sheppard
    1127419134: (3, 'glass', 'apartments', 0),
    256389473: (2, 'stone', 'apartments', 0),   # Food Basics and Metro, 20 Church Ave
}
# The old outline of 4860-4866 Yonge St, which OSM keeps under the lots mapped one by one, and the glass roofs drawn on top of two podiums.
YONGE_SHEPPARD_DROP = {61842999, 946976386, 947312163, 1207440019,  # the last: a one-storey part drawn across the shops of Yonge Sheppard Centre
                        610916821, 610916822}  # Emerald Park's towers, each mapped twice
PODIUM_GROUND, PODIUM_STOREY = 4.6, 3.6         # src/village-shops.js PODIUM


def inset_ring(ring, gap):
    """A closed ring moved `gap` metres inward (mitred), so a tower on its podium's outline does not share the podium's walls."""
    pts = ring[:-1]
    turn = 1 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) > 0 else -1
    out = []
    for i, p in enumerate(pts):
        a, b = pts[i - 1], pts[(i + 1) % len(pts)]
        u, v = (p[0] - a[0], p[1] - a[1]), (b[0] - p[0], b[1] - p[1])
        lu, lv = math.hypot(*u) or 1, math.hypot(*v) or 1
        m, n = (-u[1] / lu * turn, u[0] / lu * turn), (-v[1] / lv * turn, v[0] / lv * turn)
        k = gap / max(.35, 1 + m[0] * n[0] + m[1] * n[1])
        out.append((p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k))
    return out


def yonge_sheppard_towers(raw, nodes, to_local, to_node):
    """Spec 0109: the tall parts of the podium complexes become buildings that start on the podium's roof."""
    ways = [e for e in raw['elements'] if e['type'] == 'way']
    outline = {e['id']: [to_local(nodes[i]) for i in e['nodes']] for e in ways if e['id'] in YONGE_SHEPPARD_PODIUMS and e.get('tags', {}).get('building')}
    number = lambda v: float(v) if re.fullmatch(r'\d+(\.\d+)?', str(v or '')) else 0
    made, serial = 0, -111000

    def tower(way, ring, podium, use, levels):
        base = PODIUM_GROUND + (podium - 1) * PODIUM_STOREY - 1.2
        way['nodes'] = [to_node(p) for p in inset_ring(ring, .35)]
        way['nodes'].append(way['nodes'][0])
        way['tags'] = {'building': use, 'building:levels': str(int(levels)), 'min_height': f'{base:.1f}', **({'building:material': 'glass'} if (use == 'apartments' or levels < 7) and YONGE_SHEPPARD_PODIUMS[way['podium']][1] == 'glass' else {})}
        del way['podium']
    for e in ways:
        t = e.get('tags', {})
        if t.get('building:part') in (None, 'no') or any(i not in nodes for i in e['nodes']):
            continue
        levels = number(t.get('building:levels')) or round(number(t.get('height')) / 3.6)
        if levels < 6:
            continue
        ring = [to_local(nodes[i]) for i in e['nodes']]
        c = (sum(p[0] for p in ring[:-1]) / (len(ring) - 1), sum(p[1] for p in ring[:-1]) / (len(ring) - 1))
        home = next((k for k, r in outline.items() if point_in(c, r)), None)
        if home:
            podium, _, use, _ = YONGE_SHEPPARD_PODIUMS[home]
            e['podium'] = home
            tower(e, ring, podium, use, levels)
            made += 1
    for home, (podium, _, use, total) in YONGE_SHEPPARD_PODIUMS.items():
        if total and home in outline:
            way = {'type': 'way', 'id': serial, 'podium': home}
            raw['elements'].append(way)
            tower(way, outline[home], podium, use, total)
            serial -= 1
            made += 1
    return made


def yonge_sheppard_edits(raw, origin):
    """Spec 0109: today's restaurants (tools/data/yonge-sheppard-places.json) replace the closed ones OSM still maps, each inside its
    building, and the houses OSM leaves as `building=yes` around the avenue are tagged as houses. Edits `raw` in place."""
    raw['elements'] = [e for e in raw['elements'] if not (e['type'] == 'way' and e['id'] in YONGE_SHEPPARD_DROP)]
    path = pathlib.Path(__file__).resolve().parent / 'data' / 'yonge-sheppard-places.json'
    places = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'remove': [], 'add': []}
    lat0, lon0 = origin['lat'], origin['lon']
    k = 111_320 * math.cos(math.radians(lat0))
    to_local = lambda n: ((n['lon'] - lon0) * k, -(n['lat'] - lat0) * 111_320)
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    if 927183316 in nodes:
        nodes[927183316]['tags']['name'] = 'Yonge / Anndale Entrance'  # a typo in OSM
    for nid in places['remove']:
        if nid in nodes:
            nodes[nid]['tags'] = {}
    w, n, e, s = YONGE_SHEPPARD_BOX
    buildings, streets = [], []
    for way in raw['elements']:
        tags = way.get('tags', {})
        if way['type'] != 'way' or not (tags.get('building') or tags.get('highway')) or any(i not in nodes for i in way['nodes']):
            continue
        ring = [to_local(nodes[i]) for i in way['nodes']]
        if not any(w - 100 <= p[0] <= e + 100 and n - 100 <= p[1] <= s + 100 for p in ring):
            continue
        if tags.get('building') and len(ring) > 3:
            buildings.append((way, ring))
        elif tags.get('name') and tags.get('highway') in CAR - {'service'}:
            streets.append((tags['name'], ring))
    wall = lambda p, ring: min(segment_point(p, a, b) for a, b in zip(ring, ring[1:]))
    centre = lambda ring: (sum(p[0] for p in ring[:-1]) / (len(ring) - 1), sum(p[1] for p in ring[:-1]) / (len(ring) - 1))
    shared, moved = collections.Counter(), 0
    for item in places['add']:
        p = to_local(item)
        number = item['tags'].get('addr:housenumber', '').split('-')[0].rstrip('AB')
        street = item['tags'].get('addr:street', '').split(' ')[0]
        home = next((b for b in buildings if point_in(p, b[1])), None)
        if not home:  # the address point stands on the sidewalk or the lot: the building with that number, else the nearest one
            near = [b for b in buildings if wall(p, b[1]) < 60 and b[0]['tags'].get('addr:housenumber', '').split('-')[0] == number and b[0]['tags'].get('addr:street', '').startswith(street)]
            home = near[0] if near else min((b for b in buildings), key=lambda b: wall(p, b[1]), default=None)
            if home and wall(p, home[1]) < 60:
                c = centre(home[1])
                step = next((t / 40 for t in range(1, 41) if point_in((p[0] + (c[0] - p[0]) * t / 40, p[1] + (c[1] - p[1]) * t / 40), home[1])), None)
                if step:
                    step = min(1, step + .02)
                    p = (p[0] + (c[0] - p[0]) * step, p[1] + (c[1] - p[1]) * step)
                    moved += 1
        # Units at one address share its point: 20 cm apart keeps their order along the front.
        turn = shared[(round(p[0], 1), round(p[1], 1))]
        shared[(round(p[0], 1), round(p[1], 1))] += 1
        p = (p[0], p[1] + turn * .2)
        raw['elements'].append({'type': 'node', 'id': item['id'], 'lat': lat0 - p[1] / 111_320, 'lon': lon0 + p[0] / k, 'tags': dict(item['tags'])})
    serial = [-112000]

    def to_node(p):
        serial[0] -= 1
        nodes[serial[0]] = {'type': 'node', 'id': serial[0], 'lat': lat0 - p[1] / 111_320, 'lon': lon0 + p[0] / k}
        raw['elements'].append(nodes[serial[0]])
        return serial[0]
    towers = yonge_sheppard_towers(raw, nodes, to_local, to_node)
    named = [to_local(x) for x in raw['elements'] if x['type'] == 'node' and x.get('tags', {}).get('name') and any(x['tags'].get(t) for t in ('shop', 'amenity', 'office', 'healthcare', 'craft'))]
    houses = 0
    for way, ring in buildings:
        tags, c = way['tags'], centre(ring)
        if tags['building'] != 'yes' or tags.get('name') or tags.get('shop') or tags.get('amenity') or tags.get('addr:unit') or not (w <= c[0] <= e and n <= c[1] <= s):
            continue
        size = polygon_area(ring)
        levels = tags.get('building:levels', '2')
        if not 45 <= size <= 420 or not levels.isdigit() or int(levels) > 3 or any(point_in(p, ring) for p in named):
            continue
        street = min(streets, key=lambda st: wall(c, st[1]))[0] if streets else ''
        if street == 'Yonge Street':
            continue
        way['tags'] = {**tags, 'building': 'house'}
        houses += 1
    return {'added': len(places['add']), 'closed': len(places['remove']), 'movedInside': moved, 'houses': houses, 'towers': towers}


def midtown_owner_edits(raw, origin):
    """Spec 0078 (revisão 4): applies MIDTOWN_EDITS to a merged OSM body in place."""
    lat0, lon0 = origin['lat'], origin['lon']
    k = 111_320 * math.cos(math.radians(lat0))
    serial = [-78100]

    def node(x, z):
        serial[0] -= 1
        raw['elements'].append({'type': 'node', 'id': serial[0], 'lat': lat0 - z / 111_320, 'lon': lon0 + x / k})
        return serial[0]
    raw['elements'] = [e for e in raw['elements'] if not (e['type'] == 'way' and e['id'] in MIDTOWN_EDITS['drop'])]
    for e in raw['elements']:
        if e['type'] != 'way':
            continue
        if e['id'] in MIDTOWN_EDITS['extend']:
            e['nodes'] = [node(*p) for p in reversed(MIDTOWN_EDITS['extend'][e['id']])] + e['nodes']  # its first node is the south end
        if e['id'] in MIDTOWN_EDITS['truncate']:
            e['nodes'] = e['nodes'][:MIDTOWN_EDITS['truncate'][e['id']]]
        if e['id'] in MIDTOWN_EDITS['tags']:
            e['tags'] = {**e.get('tags', {}), **MIDTOWN_EDITS['tags'][e['id']]}
        if e['id'] in BRIDGE_BUILDINGS:
            e['tags'] = {**e.get('tags', {}), **BRIDGE_BUILDINGS[e['id']]}
    for item in MIDTOWN_EDITS['add']:  # revisão 5: buildings and parts too
        ids = [node(*p) for p in item['ring']]
        raw['elements'].append({'type': 'way', 'id': item['id'], 'nodes': ids if item.get('closed') is False else ids + [ids[0]], 'tags': dict(item['tags'])})
    midtown_crossings(raw, origin, node)
    return raw


CROSS_WIDTH = {'primary': 12, 'secondary': 10, 'tertiary': 9, 'residential': 7, 'unclassified': 4.5, 'living_street': 5, 'service': 4}


def midtown_crossings(raw, origin, new_node):
    """Spec 0078 (revisão 6): where a footway or sidewalk crosses a car road in Midtown with no mapped crossing
    within 7 m, the stretch over the carriageway becomes a marked (ladder) crossing and the walk stops at the
    kerb on either side. Returns the number of crossings made."""
    lat0, lon0 = origin['lat'], origin['lon']
    k = 111_320 * math.cos(math.radians(lat0))
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    P = lambda n: ((nodes[n]['lon'] - lon0) * k, -(nodes[n]['lat'] - lat0) * 111_320)
    in_midtown = lambda p: any(w <= p[0] <= e and n <= p[1] <= s for w, n, e, s in MIDTOWN_BOXES)
    ways = [e for e in raw['elements'] if e['type'] == 'way' and all(n in nodes for n in e.get('nodes', []))]
    roads = [(w, [P(n) for n in w['nodes']]) for w in ways if w.get('tags', {}).get('highway') in CROSS_WIDTH and 'tunnel' not in w['tags'] and w['tags'].get('layer', '0') in ('0', '1')]
    crossings = [[P(n) for n in w['nodes']] for w in ways if w.get('tags', {}).get('footway') == 'crossing']
    walks = [w for w in ways if w.get('tags', {}).get('highway') in ('footway', 'path', 'pedestrian') and w['tags'].get('footway') != 'crossing' and len(w['nodes']) >= 2
             and w['tags'].get('layer', '0') == '0' and not w['tags'].get('tunnel') and not w['tags'].get('indoor')]

    def hit(a, b, c, d):
        r = (b[0] - a[0], b[1] - a[1]); q = (d[0] - c[0], d[1] - c[1]); den = r[0] * q[1] - r[1] * q[0]
        if abs(den) < 1e-9:
            return None
        t = ((c[0] - a[0]) * q[1] - (c[1] - a[1]) * q[0]) / den; u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den
        return (t, u) if 0.02 < t < 0.98 and 0.0 < u < 1.0 else None
    # Spec 0109: only the roads whose box meets the walk's segment are tested (same result, minutes less).
    boxed = [(road, line, min(p[0] for p in line), min(p[1] for p in line), max(p[0] for p in line), max(p[1] for p in line)) for road, line in roads]
    made = []
    serial = [-79000]
    # Spec 0085: the box south of Parkwood (the last Midtown box) numbers its crossings apart, so the ids of the
    # approved Midtown crossings do not shift.
    casa, serial_casa, serial_midtown = MIDTOWN_BOXES[-1], [-84000], serial
    # Spec 0089: the fill box numbers its crossings apart too (-88000), but only outside the older boxes, so no approved id shifts.
    fill, serial_fill = FILL_BOX, [-88000]
    older = [b for b in MIDTOWN_BOXES if b is not FILL_BOX and b is not ANNEX_BOX and b is not WEST_BOX and b is not NORTH_WEST_BOX and b is not EGLINTON_EAST_BOX and b not in SOUTH_BOXES and b is not SHERWOOD_BOX and b is not YONGE_SHEPPARD_BOX and b is not RIVERDALE_BOX and b not in DOWNTOWN_EAST_BOXES and b not in CNE_BOXES]
    annex, serial_annex = ANNEX_BOX, [-89000]
    west, serial_west = WEST_BOX, [-90000]
    north_west, serial_north_west = NORTH_WEST_BOX, [-91000]  # spec 0095
    east, serial_east = EGLINTON_EAST_BOX, [-92000]  # spec 0096
    south, serial_south = SOUTH_BOXES, [-93000]  # spec 0102
    sherwood, serial_sherwood = SHERWOOD_BOX, [-94000]  # spec 0097
    inside = lambda b, p: b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3]
    yonge_sheppard, serial_yonge_sheppard = YONGE_SHEPPARD_BOX, [-95000]  # spec 0109: touches no other box
    riverdale, serial_riverdale = RIVERDALE_BOX, [-96000]  # spec 0114: touches no other box
    downtown = DOWNTOWN_EAST_BOXES  # Spec 0119: its own numbering (-97000)
    serial_downtown = [-97000]
    serial_cne = [-98000]  # Spec 0133
    pick = lambda p: serial_riverdale if inside(riverdale, p) else serial_cne if any(inside(b, p) for b in CNE_BOXES) and not any(inside(b, p) for b in older) else serial_downtown if any(inside(b, p) for b in downtown) and not any(inside(b, p) for b in older) else serial_yonge_sheppard if inside(yonge_sheppard, p) else serial_sherwood if inside(sherwood, p) and not any(inside(b, p) for b in older + [fill, annex, west, north_west, east]) and not any(inside(b, p) for b in south) else serial_south if any(inside(b, p) for b in south) and not any(inside(b, p) for b in older + [fill, annex, west, north_west, east]) else serial_east if inside(east, p) and not any(inside(b, p) for b in older + [fill, annex, west, north_west]) else serial_north_west if inside(north_west, p) and not any(inside(b, p) for b in older + [fill, annex, west]) else serial_west if inside(west, p) and not any(inside(b, p) for b in older + [fill, annex]) else serial_annex if inside(annex, p) and not any(inside(b, p) for b in older + [fill]) else serial_fill if inside(fill, p) and not any(inside(b, p) for b in older) else serial_casa if inside(casa, p) else serial_midtown
    for walk in walks:
        pts = [P(n) for n in walk['nodes']]
        if not in_midtown(pts[0]):
            continue
        serial = pick(pts[0])
        pieces, current, cut_after = [], [walk['nodes'][0]], None
        i = 0
        out_ways = []
        keep = [walk['nodes'][0]]
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            seg = math.hypot(b[0] - a[0], b[1] - a[1])
            found = []
            left, right, top, bottom = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])
            for road, line, west_, north_, east_, south_ in boxed:
                if west_ > right or east_ < left or north_ > bottom or south_ < top or set(road['nodes']) & set(walk['nodes'][i:i + 2]):
                    continue
                for j in range(len(line) - 1):
                    h = hit(a, b, line[j], line[j + 1])
                    if h:
                        found.append((h[0], CROSS_WIDTH[road['tags']['highway']] if not road['tags'].get('width', '').replace('.', '').isdigit() else float(road['tags']['width'])))
            if not found or seg < 1:
                keep.append(walk['nodes'][i + 1])
                continue
            t, width = min(found)
            x = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            if any(math.hypot(x[0] - q[0], x[1] - q[1]) < 7 for c in crossings for q in c):
                keep.append(walk['nodes'][i + 1])
                continue
            reach = width / 2 + 0.5
            ta, tb = max(0.0, t - reach / seg), min(1.0, t + reach / seg)
            pa = (a[0] + (b[0] - a[0]) * ta, a[1] + (b[1] - a[1]) * ta); pb = (a[0] + (b[0] - a[0]) * tb, a[1] + (b[1] - a[1]) * tb)
            na, nb = new_node(*pa), new_node(*pb)
            out_ways.append(keep + [na])
            made.append({'type': 'way', 'id': serial[0], 'nodes': [na, nb], 'tags': {'highway': 'footway', 'footway': 'crossing', 'crossing': 'uncontrolled', 'crossing:markings': 'ladder', 'surface': 'asphalt'}})
            serial[0] -= 1
            keep = [nb, walk['nodes'][i + 1]]
        out_ways.append(keep)
        if len(out_ways) > 1:
            walk['nodes'] = out_ways[0]
            for extra in out_ways[1:]:
                if len(extra) >= 2:
                    made.append({'type': 'way', 'id': serial[0], 'nodes': extra, 'tags': dict(walk['tags'])})
                    serial[0] -= 1
    # A footway that ends on the middle of a street (OSM joins it to the street's own node: a crossing drawn
    # as a half-way stub) is carried across to the far kerb as a marked crossing.
    through = {}
    for road, line in roads:
        if road['tags']['highway'] in ('residential', 'tertiary', 'secondary', 'primary', 'unclassified'):
            for n in road['nodes'][1:-1]:
                through[n] = road
    for walk in walks:
        for head in (True, False):
            ns = walk['nodes'] if head else walk['nodes'][::-1]
            end = ns[-1]
            if end not in through or not in_midtown(P(end)) or len(ns) < 2:
                continue
            road = through[end]; e = P(end); b = P(ns[-2]); serial = pick(e)
            if any(math.hypot(e[0] - q[0], e[1] - q[1]) < 7 for c in crossings for q in c):
                continue
            width = float(road['tags']['width']) if road['tags'].get('width', '').replace('.', '').isdigit() else CROSS_WIDTH[road['tags']['highway']]
            L = math.hypot(e[0] - b[0], e[1] - b[1])
            if L < width / 2 + 1:
                continue
            d = ((e[0] - b[0]) / L, (e[1] - b[1]) / L); reach = width / 2 + 0.5
            na = new_node(e[0] - d[0] * reach, e[1] - d[1] * reach); nf = new_node(e[0] + d[0] * reach, e[1] + d[1] * reach)
            ns[-1:] = [na]
            walk['nodes'] = ns if head else ns[::-1]
            made.append({'type': 'way', 'id': serial[0], 'nodes': [na, end, nf], 'tags': {'highway': 'footway', 'footway': 'crossing', 'crossing': 'uncontrolled', 'crossing:markings': 'ladder', 'surface': 'asphalt'}})
            serial[0] -= 1
    raw['elements'].extend(made)
    print('Midtown crossings (spec 0078 rev. 6):', sum(1 for m in made if m['tags'].get('footway') == 'crossing'))
    return made


def midtown_tree_edits(raw, origin, x_z):
    """Spec 0078 (revisão 5): (drop, extra) for the tree layer. drop(x, z) is True for a tree inside or within
    the margin of a cleared outline; extra lists the estimated trees as (id, x, z)."""
    lat0, lon0 = origin['lat'], origin['lon']
    k = 111_320 * math.cos(math.radians(lat0))
    nodes = {e['id']: e for e in raw['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    rings = []
    for way_id, margin in MIDTOWN_EDITS['clear_trees']:
        if way_id in ways:
            rings.append(([((nodes[n]['lon'] - lon0) * k, -(nodes[n]['lat'] - lat0) * 111_320) for n in ways[way_id]['nodes'] if n in nodes], margin))

    def inside(p, r):
        c = False
        for a, b in zip(r, r[1:] + r[:1]):
            if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < a[0] + (p[1] - a[1]) * (b[0] - a[0]) / (b[1] - a[1]):
                c = not c
        return c

    def near(p, r, m):
        for a, b in zip(r, r[1:]):
            dx, dz = b[0] - a[0], b[1] - a[1]
            t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
            if math.hypot(a[0] + dx * t - p[0], a[1] + dz * t - p[1]) < m:
                return True
        return False
    drop = lambda x, z: any(inside((x, z), r) or near((x, z), r, m) for r, m in rings)
    return drop, [(f'owner-{i}', x, z) for i, (x, z) in enumerate(MIDTOWN_EDITS['trees'])]


def driveway_link(line, sidewalks, reach=9.0, back=3.5):
    """Spec 0078 (revisão 3): line[0] is a path's loose end on a driveway. The curve from that end to the
    nearest sidewalk point within `reach` m: [end, ..., sidewalk point], or None. The curve is tangent to the
    path (it starts along the path's last `back` m) and meets the sidewalk square."""
    def nearest(p, l):
        best = None
        for a, b in zip(l, l[1:]):
            dx, dz = b[0] - a[0], b[1] - a[1]
            t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / ((dx * dx + dz * dz) or 1)))
            q = (a[0] + dx * t, a[1] + dz * t)
            d = math.hypot(p[0] - q[0], p[1] - q[1])
            if best is None or d < best[0]:
                best = (d, q)
        return best
    end = line[0]
    hits = [h for h in (nearest(end, s) for s in sidewalks) if h and .8 < h[0] <= reach]
    if not hits:
        return None
    _, target = min(hits)
    # The path's direction at its end (pointing out of the path) and a control point ahead of it.
    run, prev = 0.0, end
    for q in line[1:]:
        run += math.hypot(q[0] - prev[0], q[1] - prev[1])
        prev = q
        if run >= back:
            break
    d = (end[0] - prev[0], end[1] - prev[1])
    L = math.hypot(*d) or 1
    gap = math.hypot(target[0] - end[0], target[1] - end[1])
    ctrl = (end[0] + d[0] / L * gap * .5, end[1] + d[1] / L * gap * .5)
    steps = max(3, int(gap / .8))
    curve = []
    for k in range(steps + 1):
        t = k / steps
        curve.append(((1 - t) ** 2 * end[0] + 2 * (1 - t) * t * ctrl[0] + t * t * target[0],
                      (1 - t) ** 2 * end[1] + 2 * (1 - t) * t * ctrl[1] + t * t * target[1]))
    return curve


MIDTOWN_REFERENCE = {
    804493285: {'building:material': 'glass'},    # eCondos, 8 Eglinton Ave E
    169013305: {'building:material': 'glass'},    # E2, 41 Roehampton Ave
    881673601: {'building:material': 'glass'},    # eCentral, 15 Roehampton Ave
    813275079: {'building:material': 'glass'},    # 2221 Yonge St
    34227667: {'building:material': 'glass'},     # Minto Midtown - Quantum
    34227668: {'building:material': 'glass'},     # Quantum 2
    466948368: {'building:material': 'glass'},    # CityLights on Broadway
    1024709999: {'building:material': 'glass'},   # The Parker, Redpath Ave & Broadway Ave
    1555870757: {'building:material': 'glass'},   # 223 Redpath Ave
    210544441: {'building:material': 'glass'},    # 150 Redpath Ave
    662965214: {'building:material': 'glass'},    # 101 Erskine
    114719303: {'building:material': 'concrete', 'building:levels': '5'},  # Canada Square, 2190 Yonge St: the concrete block with the station entrance
    # Spec 0080 (revisão 2, the owner's street-level reference of 124 Eglinton Ave W): the office behind EC Toronto
    # reads as blue-tinted glass, the apartment block west of it as a light one.
    236106304: {'building:material': 'glass'},
    42474461: {'building:material': 'concrete', 'building:colour': '#e3dfd5'},
    # spec 0147: the St. George campus, buildings that stay generic (OSM is silent on their walls): what each is built of.
    7948423: {'building:material': 'concrete', 'building:colour': '#a9a79f'},      # Sidney Smith Hall (1973, precast concrete)
    204323029: {'building:material': 'stone', 'building:colour': '#b3a58b'},       # Victoria College, Old Vic (Romanesque Revival, buff stone)
    12873850: {'building:material': 'stone', 'building:colour': '#a89d88'},        # Burwash Hall (Collegiate Gothic)
    23436623: {'building:material': 'brick', 'building:colour': '#8c4a3a'},        # Annesley Hall (red brick)
    204323317: {'building:material': 'stone', 'building:colour': '#b0a48e'},       # Emmanuel College
    12000629: {'building:material': 'brick', 'building:colour': '#a04e3c'},        # Flavelle House
    12000657: {'building:material': 'brick', 'building:colour': '#a04e3c'},        # Falconer Hall
    12874564: {'building:material': 'concrete', 'building:colour': '#b5b2aa'},     # Gerstein Science Information Centre
    141691917: {'building:material': 'brick', 'building:colour': '#8d4f3c'},       # Bahen Centre
    403302492: {'building:material': 'glass'},                                     # Myhal Centre
    12000960: {'building:material': 'glass'},                                      # Rotman School of Management
    20252184: {'building:material': 'stone', 'building:colour': '#d2c3a4'},        # Lillian Massey Building
    8099753: {'building:material': 'concrete', 'building:colour': '#a8a6a0'},      # Earth Sciences Centre
    10336058: {'building:material': 'brick', 'building:colour': '#b9683f'},        # Wilson Hall (New College)
    7685383: {'building:material': 'brick', 'building:colour': '#b9683f'},         # Wetmore Hall (New College)
    22372215: {'building:material': 'brick', 'building:colour': '#9a4b3a'},        # Innis College
    9916090: {'building:material': 'concrete', 'building:colour': '#a8a69e'},      # Thomas Fisher Rare Book Library
}

# Spec 0085 (revisão 1): Sir Winston Churchill Park's mapped nodes: the 18 tennis floodlight masts (`man_made=mast`,
# `tower:type=lighting`) and the playground's swing and two play structures.
CHURCHILL_NODES = [2545526093, 2545526095, 2545526097, 2545526101, 2545526104, 2545526106, 2545526107, 2545526108, 2545526110, 2545526112,
                   11230526133, 11230526134, 11230526135, 11230526136, 11230538237, 11230538238, 11230538239, 11230538240,
                   11232608199, 11232608200, 11232608201]

LANDMARKS = [
    {'id': 'cn-tower', 'name': 'CN Tower', 'outline': 32742038, 'relation': 14629176, 'extra': [237587647, 237587646, 931239825],
     'entrances': [768961090], 'address': '290 Bremner Blvd'},
    {'id': 'rogers-centre', 'name': 'Rogers Centre', 'outline': 7969701, 'extra': [],
     'entrances': [10103506161, 13414456280, 13414456279, 13414456281, 59577849, 3592134288]},
    # The aquarium's front steps are mapped as parts just outside its outline: they go with it.
    {'id': 'ripleys-aquarium', 'name': "Ripley's Aquarium of Canada", 'outline': 197447638, 'extra': [], 'entrances': [], 'address': '288 Bremner Blvd', 'near': 15},
    # Roundhouse Park: the roundhouse, its turntable, the preserved rails inside the park (radial
    # stalls included), the Sand & Coaling Tower, the Steam Whistle water tower, Don Station and
    # the mapped historic locomotives and cars (positions only; OSM does not say which engine).
    {'id': 'roundhouse', 'name': 'John Street Roundhouse', 'outline': 24008403,
     'extra': [179490240, 888530159, 1086987729, 1326085345, 183625683, 183625682, 1364420914, 1364420922],
     'entrances': [3061260243, 12426225356, 12426225358, 12426225361],
     'railsNear': (179490240, 110), 'nodes': [9395860894, 9395860898, 9395860897, 9395860899, 12414420657]},
    # The SkyWalk's own building outline (951773295, `building=bridge`) and the PATH bridge over
    # Lower Simcoe St (951773297, min level 2) are overhead: drawn by the landmark, never solid.
    {'id': 'skywalk', 'name': 'SkyWalk', 'outline': 32023075, 'extra': [951773295, 951773297], 'entrances': [], 'line': True},
    # `overhead`: the walks on the deck (layer 1). The deck is drawn overhead and not walked, so they
    # do not open the railway beneath (spec 0043: the route crosses through Lower Simcoe St).
    {'id': 'rod-robbie-bridge', 'name': 'Rod Robbie Bridge', 'outline': 1385897212, 'extra': [], 'entrances': [], 'altName': 'John Street Bridge',
     'overhead': [22689361, 34773419]},
    # Spec 0078 (V12): The Parker, 200 Redpath Ave (outline and its three parts: podium, tower, crown), and the
    # City's park at 100 Broadway Ave across the intersection. The park's outline is ground (`walkable`), not a wall.
    {'id': 'the-parker', 'name': 'The Parker', 'outline': 1024709999, 'extra': [], 'entrances': [], 'address': '200 Redpath Ave'},
    # Revisão 2: the park The Parker's residents use is Redpath Avenue Parkette (130 Erskine Ave), at the north end of
    # Redpath Ave; its lawn and mapped paths stay in the sectors (`keepGround`), the model adds trees, the playground
    # (way 105782064, structure node 9102642276) and the furniture (bench, drinking water, bins).
    {'id': 'redpath-parkette', 'name': 'Redpath Avenue Parkette', 'outline': 115224384, 'extra': [105782064], 'entrances': [], 'address': '130 Erskine Ave',
     'nodes': [9102642276, 8441855496, 3049652628, 3049652626, 3049652627], 'walkable': True, 'keepGround': True},
    # Revisão 4: the building site at the north-west corner of Redpath & Roehampton (landuse=construction 1422571402; a
    # tower under construction for years, owner) as a fenced site with a tower crane and the frame going up; its model
    # also carries the street furniture of two neighbouring corners, placed from reference ways that stay in the sectors
    # (`refs`): the plaza under 150 Redpath's east wings (Street View 2026, looked at: paving, planters, a mural wall,
    # two sculptures; drawn as original stand-ins) and the paved corner of 177 Redpath (seat steps, a planting bed).
    {'id': 'redpath-roehampton', 'name': 'Construction site', 'outline': 1422571402, 'extra': [], 'entrances': [],
     'address': 'Redpath Ave & Roehampton Ave', 'keepGround': True,
     'refs': [1024100992, 1024100993, 1024100994, 1464993564, 1464993560, 1179807418, 56495110]},
    # Spec 0079 (V13): Line 5 Condos, 117 and 127 Broadway Ave (the owner's "122 Broadway Ave": two completed towers, 114 m
    # and 106 m, by IBI Group for Reserve and Westdale). The outline is the 117 Broadway tower (north), the extra the 127
    # Broadway tower (south); both are solid. The footprints were mapped by OSM contributors; heights and facade come from
    # UrbanToronto (see the spec).
    {'id': 'line-5-condos', 'name': 'Line 5 Condos', 'outline': 1475933552, 'extra': [1475933553], 'entrances': [], 'address': '117 Broadway Ave'},
    # Spec 0081 (V14): 6 Parkwood Ave, a 9-storey apartment building (OSM 106100836; its stepped parts are building:part ways inside
    # the outline). Exterior only. The neighbouring houses stay in the sectors.
    {'id': 'parkwood-6', 'name': '6 Parkwood Ave', 'outline': 106100836, 'extra': [], 'entrances': [], 'address': '6 Parkwood Ave',
     # The neighbouring houses of Parkwood Ave stay in the sectors; the model dresses their fronts (porch, steps, hedge, lawn).
     'refs': [797156392, 797156393, 663869182, 1524951199, 663869202, 663869203, 663869205]},
    # Spec 0080 (V13.1): the Eglinton West corridor. EC Toronto is on the 2nd floor of 124 Eglinton Ave W (a four-storey
    # office block of 1987, OSM 78288184); exterior only. Toronto Public Library Northern District (40 Orchard View Blvd)
    # is the two-storey podium (56476847) under the Stanley Knowles Co-op tower (part 167925820, levels 2–17); its main
    # entrance is OSM node 1300861036. Sake Bar Kushi (257 Eglinton Ave W) is a unit of the one-storey retail row 104938638.
    {'id': 'ec-toronto', 'name': 'EC Toronto', 'outline': 78288184, 'extra': [], 'entrances': [], 'address': '124 Eglinton Ave W'},
    {'id': 'northern-district-library', 'name': 'Northern District Library', 'outline': 56476847, 'extra': [], 'entrances': [1300861036],
     'address': '40 Orchard View Blvd'},
    {'id': 'sake-bar-kushi', 'name': 'Sake Bar Kushi', 'outline': 104938638, 'extra': [], 'entrances': [], 'address': '257 Eglinton Ave W'},
    # Revisão 1 (owner): the gym of the area, North Toronto Memorial Community Centre (200 Eglinton Ave W), with its rooftop
    # pool (121510308, `location=roof`) and its mapped entrance (node 2065748023).
    {'id': 'north-toronto-community-centre', 'name': 'North Toronto Memorial Community Centre', 'outline': 42474462, 'extra': [121510308],
     'entrances': [2065748023], 'address': '200 Eglinton Ave W'},
    # Spec 0083 (V15): Street Grill Bar, 20 Baldwin St (OSM node 11800708015: name, address and cuisine), inside the
    # Bing-traced outline 122168593 (City address point 13890103718, no. 20). Exterior only. The neighbouring row
    # (nos. 16, 18, 22, 24 and 26) stays in the sectors; the model reads it to keep its patio clear.
    {'id': 'street-grill-bar', 'name': 'Street Grill Bar', 'outline': 122168593, 'extra': [], 'entrances': [], 'address': '20 Baldwin St',
     'refs': [122168612, 122168577, 122168585, 122168596]},
    # Revisão 1 (owner): across the street, 23 Baldwin St. OSM maps two points in the Bing outline 109200491: node
    # 11800668431 `name=Japanese Yakitori Izakaya` (addr 23 Baldwin Street) and node 5755339813 `name=Light café`; the
    # owner's photo shows both names on its front. The landmark carries the OSM name of no. 23. Exterior only.
    {'id': 'japanese-yakitori-izakaya', 'name': 'Japanese Yakitori Izakaya', 'outline': 109200491, 'extra': [], 'entrances': [], 'address': '23 Baldwin St',
     'refs': [109200490, 109200488]},
    # Spec 0085 (V15.02): Casa Loma, 1 Austin Terrace (OSM 198471666, `building:material=stone`, wikidata Q1046446). Its ~100
    # building:part ways (heights, min heights, pyramidal and skillion roofs, the porte-cochère columns) go with it and drive
    # the generated exterior. The stables across Austin Terrace (198471670) and the houses stay in the sectors. Exterior only.
    {'id': 'casa-loma', 'name': 'Casa Loma', 'outline': 198471666, 'extra': [1385224863, 1451252113, 1451252114, 1451252115, 1451252116, 198471705, 1385224877, 1385224864, 1385224865, 1385224867, 1385224870, 1383603753, 198471699, 198471701, 198471700, 198471695, 1011949148, 1011949149, 198471696], 'entrances': [], 'address': '1 Austin Terrace',
     'dressing': (4370, -2950, 4580, -2795)},
    # Revisão 1 (owner's review): the castle's garden front (beds, the forecourt and east fountains, the hedge and the stone walls
    # above; `extra` above), Sir Winston Churchill Park (301 St Clair Ave W) over the St. Clair Reservoir with its ten lit tennis
    # courts, chain-link fences, playground, off-leash area, scrub and planted beds, and Spadina House (Spadina Museum, 285
    # Spadina Rd), exterior only. The park's lawns, paths, woods and buildings stay in the sectors (`keepGround`); `refs` are
    # the lawns where its trees are estimated (none are mapped).
    {'id': 'churchill-park', 'name': 'Sir Winston Churchill Park', 'outline': 22485784, 'extra': [1212388611, 1212388612, 1212388613, 1212388614, 1212388615, 1212388616, 1212388617, 1212388618, 1212388619, 1212388620, 1212388621, 1212388622, 171257295, 1209203857, 1212388649, 1212388651, 1212388628, 1212388629, 1212388630, 1212388631, 1212176759, 1212176760, 1212176761, 1212388646, 1212388637, 1212388638], 'entrances': [],
     'address': '301 St Clair Ave W', 'walkable': True, 'keepGround': True, 'refs': [1212388627, 1212388632, 1212388623],
     'dressing': (4350, -3640, 4725, -3115),
     'nodes': CHURCHILL_NODES},
    # Revisão 1: Montclair Avenue Parkette (48 Montclair Ave, Forest Hill Village at Spadina Rd): its two beds as raised
    # stone planters with the village's name; lawn, path, benches and trees stay in the sectors.
    {'id': 'montclair-parkette', 'name': 'Montclair Avenue Parkette', 'outline': 901401398, 'extra': [901401403, 901401404], 'entrances': [],
     'address': '48 Montclair Ave', 'walkable': True, 'keepGround': True},
    {'id': 'spadina-house', 'name': 'Spadina House', 'altName': 'Spadina Museum', 'outline': 22480718, 'extra': [1212405465], 'entrances': [], 'dressing': (4540, -3040, 4660, -2860),
     'address': '285 Spadina Rd'},
    # Revisão 2 (owner): Second Cup, 415 Spadina Rd, on the corner of Lonsdale Rd. Its building (OSM 1316550314) holds the
    # café (node 1138448667) and Apotheca Compounding Pharmacy (node 12098014921); the model draws both shopfronts. A way in
    # comes later: the door is kept in src/second-cup.js.
    {'id': 'second-cup', 'name': 'Second Cup', 'outline': 1316550314, 'extra': [], 'entrances': [], 'address': '415 Spadina Rd',
     'nodes': [1138448667, 12098014921]},
    # Revisão 2 (owner): Loblaws, 396 St Clair Ave W, over St Clair West Station (OSM 20344182, `building:levels=2`,
    # `layer=1`). Its front on St Clair: white panels, a two-storey band of glass, the raised entrance bay, the glass canopy,
    # the bus driveway through the building (249217447, `tunnel=building_passage`, as a reference). Extras: the two retaining
    # walls of the streetcar ramp east of the station (781163035, 781163036), drawn as concrete parapets with a rail.
    {'id': 'loblaws-st-clair', 'name': 'Loblaws', 'outline': 20344182, 'extra': [781163035, 781163036], 'entrances': [],
     'address': '396 St Clair Ave W', 'refs': [249217447], 'nodes': [12566554506, 209248121]},
    # Spec 0096: No Frills, 755 Mount Pleasant Rd, south of Eglinton Ave E (OSM 110480787, `building=retail`). Its front on
    # Mount Pleasant Rd with the `entrance=main` node (11961682097); the shop node 754637562.
    {'id': 'no-frills-mount-pleasant', 'name': 'No Frills', 'outline': 110480787, 'extra': [], 'entrances': [11961682097],
     'address': '755 Mount Pleasant Rd', 'nodes': [754637562]},
]

# Spec 0088: the shops of Forest Hill Village on Spadina Rd, one landmark per building (outline, OSM shop nodes): the same
# list, with the faces each shopfront looks to, is `VILLAGE_SHOPS` in src/village-shops.js (tests keep them in step).
VILLAGE_SHOPS = [
    (1316550312, [1138450911]), (1316550313, [1138451426, 12332810169, 12081878574, 1231698315, 1231698009]),
    (1316550315, [12021255630]), (113804496, [12219457910, 1286589501, 12185219807]), (113804493, [1138453116]),
    (113804490, [538159522]), (113804494, [12081810336, 12219457909]), (113804495, []), (113804491, [1138447708]),
    (1316550308, [1138448894, 12185229349]), (1316550309, [3818765674]), (1316550310, [7383486878]), (1316550311, []),
    (113804338, [538159523, 1286596195, 8843597558]), (113804335, [7383486879, 12236543558, 12236543557, 12737982067]),
    (113804339, []), (113804337, [538159521, 12081878516]), (113804336, [12717309161, 12717309162]), (113804334, []),
    (113806283, [1138449976]),
    # Spec 0090: St Clair Ave W near St Clair West station and Bathurst St.
    (43804666, [158714275]), (106972669, [7580751034]), (106972670, [7580751033]), (106972674, [5335713721]),
    (106972596, [2532689983, 7580751039, 7580751038, 12271169803, 3687539220]),  # spec 0091: the Bathurst St strip
    (514923983, [1286668963, 6550513538]), (1321968396, [5029781056]), (663869099, [5029781058, 6550513539, 6550513540]),  # spec 0091: Vaughan Rd
    (106972671, [2814052302, 2813977204, 2813977203, 4454621305, 10086078868]),
]
# Spec 0088: the lawn in front of the Tower Hill towers, between St Clair Ave W and the service drive (not mapped as an area in OSM).
LANDMARKS.append({'id': 'tower-hill-plaza', 'name': 'Tower Hill Plaza', 'address': 'St Clair Ave W at Walmer Rd', 'outline': 0, 'extra': [], 'entrances': [],
                  'polygon': [(4160, -3566), (4222, -3573), (4234, -3577), (4232, -3612), (4200, -3624), (4166, -3620), (4156, -3590)]})
# Spec 0091: Toronto Public Library - Wychwood, 1431 Bathurst St.
LANDMARKS.append({'id': 'wychwood-library', 'name': 'Toronto Public Library - Wychwood', 'address': '1431 Bathurst St', 'outline': 106976143, 'extra': [], 'entrances': []})
# Spec 0208: Toronto Reference Library, 789 Yonge St. Its parts (10, 15 and 30 m) join the outline by themselves; the nodes are Coffee Balzac's Roasters and the TCAF Shop on its Yonge front.
LANDMARKS.append({'id': 'toronto-reference-library', 'name': 'Toronto Reference Library', 'address': '789 Yonge St', 'outline': 28156063, 'extra': [], 'entrances': [], 'nodes': [1854454417, 3277873161]})
# Spec 0100: Broadway's existing school, athletics ground and church, from the Midtown OSM archive.
BROADWAY_CAMPUS = [
    {'id': 'north-toronto-collegiate', 'name': 'North Toronto Collegiate Institute', 'address': '17 Broadway Ave',
     'outline': 167925705, 'extra': [], 'entrances': [], 'refs': [34227662, 141532976]},
    {'id': 'ntci-athletics', 'name': 'North Toronto Collegiate Field', 'address': 'Broadway Ave at North Toronto CI',
     'outline': 141532976, 'extra': [], 'entrances': [], 'walkable': True, 'keepGround': True,
     'dressing': [5410, -6420, 5540, -6230]},
    {'id': 'st-monicas-church', 'name': "St. Monica's Catholic Church", 'address': '44 Broadway Ave',
     'outline': 43804453, 'extra': [], 'entrances': []},
]
LANDMARKS += BROADWAY_CAMPUS
# Spec 0104: The Bishop Strachan School, 298 Lonsdale Rd. OSM maps the building as a multipolygon (relation 312479) whose tags are on
# the relation, so the generic pipeline (closed ways only) never drew it. Outer way 43886053; inner ways 43805372 and 1119099420 are the
# courtyards; the north wing is two building parts outside the outline. The rest is the forecourt, the field and the courts.
LANDMARKS.append({'id': 'bishop-strachan', 'name': 'The Bishop Strachan School', 'address': '298 Lonsdale Rd', 'outline': 43886053,
                  'entrances': [10235038286],
                  'extra': [43805372, 1119099420, 1119099476, 1119099477, 1118986262, 1118986263, 1119099467, 1119099471,
                            1118986265, 1119099432, 1119099465, 1119099466, 1118986273, 1119099433, 1119099437, 1119099439, 1118986274,
                            1118986275, 87481961, 1118986241, 1118986242, 1119099473],
                  'refs': [280033097, 1118986264, 1119099472], 'dressing': [4395, -4435, 4600, -4135]})
# Spec 0133: Exhibition Place and the mainland terminal of Billy Bishop Toronto City Airport. Each is a closed OSM way (BMO Field carries no building tag).
LANDMARKS += [
    {'id': 'bmo-field', 'name': 'BMO Field', 'address': '170 Princes\' Blvd', 'outline': 663457707, 'extra': [304029932, 971275703, 971275705, 971275707, 971664909, 1550075048], 'entrances': []},
    {'id': 'coca-cola-coliseum', 'name': 'Coca-Cola Coliseum', 'address': '45 Manitoba Dr', 'outline': 227711310, 'extra': [227711309], 'entrances': []},
    {'id': 'princes-gates', 'name': "Princes' Gates", 'address': "Princes' Blvd at Strachan Ave", 'outline': 22952678, 'extra': [], 'entrances': []},
    {'id': 'billy-bishop-terminal', 'name': 'Billy Bishop Toronto City Airport', 'address': '2 Eireann Quay', 'outline': 160135295, 'extra': [], 'entrances': []},
]
# spec 0147: the University of Toronto's St. George campus. Buildings drawn from their OSM outline and building:part ways (heights, roofs); `holes` are the
# courtyards (inner ways of the multipolygon relations), `chain` the outer ways of Hart House's relation, joined end to end.
LANDMARKS += [
    {'id': 'university-college', 'name': 'University College', 'address': "15 King's College Circle", 'outline': 8032167, 'extra': [], 'entrances': [], 'nodes': [784790083]},
    {'id': 'hart-house', 'name': 'Hart House', 'address': '7 Hart House Circle', 'outline': 7948422, 'chain': [7948422, 1236717408, 1236717407, 1236717405, 1236717403],
     'holes': [8166915], 'extra': [], 'entrances': [703098885]},
    {'id': 'soldiers-tower', 'name': "Soldiers' Tower", 'address': '7 Hart House Circle', 'outline': 28822997, 'extra': [], 'entrances': []},
    {'id': 'trinity-college', 'name': 'Trinity College', 'address': '6 Hoskin Ave', 'outline': 10334992, 'holes': [10334993, 920166370], 'extra': [], 'entrances': [333554744]},
    {'id': 'knox-college', 'name': 'Knox College', 'address': '59 St George St', 'outline': 8033824, 'holes': [8169055], 'extra': [], 'entrances': [2143493381]},
    {'id': 'convocation-hall', 'name': 'Convocation Hall', 'address': "31 King's College Circle", 'outline': 330718925, 'extra': [], 'entrances': []},
    {'id': 'simcoe-hall', 'name': 'Simcoe Hall', 'address': "27 King's College Circle", 'outline': 10336055, 'extra': [], 'entrances': []},
    {'id': 'robarts-library', 'name': 'Robarts Library', 'address': '130 St George St', 'outline': 7991747, 'extra': [], 'entrances': []},
    {'id': 'massey-college', 'name': 'Massey College', 'address': '4 Devonshire Pl', 'outline': 20898047, 'holes': [20898049], 'extra': [], 'entrances': []},
    {'id': 'wycliffe-college', 'name': 'Wycliffe College', 'address': '5 Hoskin Ave', 'outline': 12001167, 'holes': [27991229], 'extra': [], 'entrances': []},
    {'id': 'sanford-fleming', 'name': 'Sanford Fleming Building', 'address': "10 King's College Rd", 'outline': 13403180, 'extra': [], 'entrances': []},
    # Varsity Stadium (stadium way 6147259): the grandstand, the soccer pitch and the Canadian-football pitch inside the running track (relation 3173952).
    {'id': 'varsity-stadium', 'name': 'Varsity Stadium', 'address': '299 Bloor St W', 'outline': 6147259, 'extra': [58741954, 306463941, 235859937, 235859935, 235859934],
     'entrances': [], 'walkable': True, 'keepGround': True, 'dressing': [5380, -1740, 5560, -1530]},
    # Back Campus Fields: the two artificial-turf pitches between University College and Hoskin Ave.
    {'id': 'back-campus-fields', 'name': 'Back Campus Fields', 'address': '20 Tower Rd', 'outline': 890560465, 'extra': [], 'entrances': [], 'walkable': True, 'keepGround': True,
     'dressing': [5440, -1360, 5620, -1200]},
]
# Spec 0089: the same shopfronts for the commercial strips of the new areas (tools/select_street_shops.py writes the list).
_STREET_SHOPS = json.loads((pathlib.Path(__file__).resolve().parent / 'data' / 'street-shops.json').read_text()) if (pathlib.Path(__file__).resolve().parent / 'data' / 'street-shops.json').exists() else []
LANDMARKS += [{'id': f'shop-{s["osmId"]}', 'name': f'Shopfronts, {s["street"]}', 'outline': s['osmId'], 'extra': [], 'entrances': [], 'nodes': s['nodes']} for s in _STREET_SHOPS]
LANDMARKS += [{'id': f'fhv-{outline}', 'name': 'Forest Hill Village shopfronts', 'outline': outline, 'extra': [], 'entrances': [], 'nodes': nodes}
              for outline, nodes in VILLAGE_SHOPS]


def landmark_layer(raw, nodes, project):
    """Spec 0043: the landmarks' OSM geometry for the landmark generator, and the way ids the
    generic pipeline must leave out (outlines, their parts and extras)."""
    ways = {e['id']: e for e in raw['elements'] if e['type'] == 'way'}
    relations = {e['id']: e for e in raw['elements'] if e['type'] == 'relation'}
    pts = lambda w: [[round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])] for n in w['nodes'] if n in nodes]
    num = lambda v: float(re.sub(r'[^0-9.]', '', str(v))) if v not in (None, '') and re.sub(r'[^0-9.]', '', str(v)) else None
    parts = [w for w in ways.values() if w.get('tags', {}).get('building:part') not in (None, 'no') and len(w.get('nodes', [])) >= 4]
    centred = []  # spec 0109: each part with its points and centre, worked out once
    for w in parts:
        p = pts(w)
        centred.append((w, p, (sum(q[0] for q in p[:-1]) / max(len(p) - 1, 1), sum(q[1] for q in p[:-1]) / max(len(p) - 1, 1))))
    out, excluded = [], set()
    for spec in LANDMARKS:
        if spec.get('polygon'):
            # Spec 0088: a place with no mapped outline (the lawn in front of the Tower Hill towers): a drawn polygon, walkable
            # ground that keeps the sectors' land cover; nothing is excluded from the generic pipeline.
            ring = [list(q) for q in spec['polygon']]
            out.append({'id': spec['id'], 'name': spec['name'], 'address': spec.get('address', ''), 'osmId': 0, 'tags': {'leisure': 'park'},
                        'points': ring + [ring[0]], 'parts': [], 'extras': [], 'entrances': [], 'features': [], 'paths': [], 'walkable': True})
            continue
        outline = ways.get(spec['outline'])
        if not outline or any(n not in nodes for n in outline['nodes']):
            continue
        ring = pts(outline)
        if spec.get('chain'):  # spec 0147: a multipolygon's outer ways, joined end to end into one ring
            links = [ways.get(i) for i in spec['chain']]
            if any(w is None or any(n not in nodes for n in w['nodes']) for w in links):
                continue
            ring = []
            for w in links:
                ring += pts(w) if not ring else pts(w)[1:]
            excluded.update(w['id'] for w in links)
        holes = [pts(ways[h]) for h in spec.get('holes', []) if h in ways and all(n in nodes for n in ways[h]['nodes'])]
        excluded.update(h for h in spec.get('holes', []) if h in ways)
        if not spec.get('keepGround'):
            excluded.add(outline['id'])
        member_parts = {m['ref'] for m in relations.get(spec.get('relation'), {}).get('members', []) if m['type'] == 'way' and m['role'] == 'part'}
        mine = []
        reach = spec.get('near', 0)
        rw, rn, re_, rs = min(q[0] for q in ring) - reach, min(q[1] for q in ring) - reach, max(q[0] for q in ring) + reach, max(q[1] for q in ring) + reach
        for w, p, c in (centred if not spec.get('walkable') else []):
            if not (rw <= c[0] <= re_ and rn <= c[1] <= rs) and w['id'] not in member_parts:
                continue
            near = spec.get('near', 0) and min(segment_point(c, a, b) for a, b in zip(ring, ring[1:])) <= spec['near']
            if w['id'] in member_parts or not spec.get('line') and (point_in(c, ring) or near):
                t = w['tags']
                mine.append({'osmId': w['id'], 'part': t['building:part'], 'height': num(t.get('height')), 'minHeight': num(t.get('min_height')),
                             'levels': num(t.get('building:levels')), 'roof': t.get('roof:shape'), 'points': p,
                             **({'roofHeight': num(t['roof:height'])} if spec['id'] == 'casa-loma' and t.get('roof:height') else {})})  # spec 0085
                excluded.add(w['id'])
        extras = []
        for wid in spec['extra']:
            w = ways.get(wid)
            if w and all(n in nodes for n in w['nodes']):
                t = w.get('tags', {})
                extras.append({'osmId': wid, 'tags': {k: t[k] for k in ('building', 'building:part', 'railway', 'man_made', 'name', 'height', 'leisure', 'building:levels', 'layer',
                                                                         'roof:shape', 'building:colour', 'roof:colour', 'building:material', 'building:min_level',
                                                                         'barrier', 'sport', 'natural', 'landuse', 'amenity') if k in t}, 'points': pts(w)})
                excluded.add(wid)
        if spec.get('railsNear') and spec['railsNear'][0] in ways:
            hub = pts(ways[spec['railsNear'][0]])[:-1]
            hc = (sum(q[0] for q in hub) / len(hub), sum(q[1] for q in hub) / len(hub))
            for w in sorted(ways.values(), key=lambda w: w['id']):
                t = w.get('tags', {})
                if t.get('railway') == 'rail' and t.get('railway:preserved') == 'yes' and all(n in nodes for n in w['nodes']):
                    line = pts(w)
                    if all(math.hypot(q[0] - hc[0], q[1] - hc[1]) <= spec['railsNear'][1] for q in line):
                        extras.append({'osmId': w['id'], 'tags': {'railway': 'rail', 'preserved': 'yes'}, 'points': line})
                        excluded.add(w['id'])
        entrances = [{'osmId': n, 'name': nodes[n].get('tags', {}).get('name') or nodes[n].get('tags', {}).get('ref'),
                      'point': [round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])]}
                     for n in spec['entrances'] if n in nodes]
        features = [{'osmId': n, 'tags': {k: v for k, v in nodes[n].get('tags', {}).items() if k in ('historic', 'name', 'ref', 'amenity', 'playground', 'leisure', 'man_made', 'barrier', 'shop', 'brand')},
                     'point': [round(v, 2) for v in project(nodes[n]['lat'], nodes[n]['lon'])]} for n in spec.get('nodes', []) if n in nodes]
        # Spec 0085 (revisão 3): the path's kind and surface, so the model draws the unpaved trails the streets do not.
        def path_tags(w):
            t = {k: v for k, v in w.get('tags', {}).items() if k in ('highway', 'surface', 'footway', 'width')}
            return {'tags': t} if t else {}
        # Spec 0078 (revisão 2): a walkable landmark keeps the mapped paths that cross it (the model plants around them).
        paths = [{'osmId': w['id'], 'points': pts(w), **path_tags(w)} for w in sorted(ways.values(), key=lambda w: w['id'])
                 if spec.get('walkable') and w.get('tags', {}).get('highway') in ('footway', 'path', 'pedestrian') and all(n in nodes for n in w['nodes'])
                 and any(point_in(q, ring) for q in pts(w))]
        # Spec 0085 (revisão 1): a dressed landmark (gardens, fences, walls) keeps every path and driveway through its grounds
        # (`dressing`: the box [west, north, east, south] they are taken from), so its barriers open where one crosses them.
        if spec.get('dressing'):
            w0, n0, e0, s0 = spec['dressing']
            paths = [{'osmId': w['id'], 'points': pts(w), **path_tags(w)} for w in sorted(ways.values(), key=lambda w: w['id'])
                     if w.get('tags', {}).get('highway') in ('footway', 'path', 'pedestrian', 'steps', 'service', 'track') and all(n in nodes for n in w['nodes'])
                     and any(w0 <= q[0] <= e0 and n0 <= q[1] <= s0 for q in pts(w))]
        refs = [{'osmId': w['id'], 'tags': {k: v for k, v in w.get('tags', {}).items() if k in ('building', 'building:part', 'building:levels', 'highway', 'footway')},
                 'points': pts(w)} for w in (ways.get(r) for r in spec.get('refs', [])) if w and all(n in nodes for n in w['nodes'])]
        t = outline.get('tags', {})
        out.append({'id': spec['id'], 'name': spec['name'], **({'altName': spec['altName']} if 'altName' in spec else {}),
                    **({'address': spec['address']} if 'address' in spec else {}), 'osmId': outline['id'],
                    'tags': {k: t[k] for k in ('building', 'height', 'building:levels', 'man_made', 'leisure', 'tourism', 'railway', 'bridge', 'layer', 'level', 'indoor', 'highway') if k in t},
                    'points': ring, 'parts': sorted(mine, key=lambda m: m['osmId']), 'extras': extras, 'entrances': entrances, 'features': features,
                    **({'holes': holes} if holes else {}),
                    **({'overhead': spec['overhead']} if spec.get('overhead') else {}), **({'walkable': True, 'paths': paths} if spec.get('walkable') else {'paths': paths} if spec.get('dressing') else {}), **({'refs': refs} if refs else {})})
    return out, excluded

# CN Tower district (spec 0019, decision 8): named OSM features kept as data for V5.
V5_LANDMARKS = [r'^CN Tower$', r'^Rogers Centre$', r"^Ripley's Aquarium of Canada$", r'^Metro Toronto Convention Centre',
                r'^Roundhouse Park$', r'^Bremner Boulevard$', r'^SkyWalk$']


def sector_of(x, z, size=200):
    return f'toronto:{int(x // size)}:{int(z // size)}'


def sector_bounds(sector_id, size=200):
    _, col, row = sector_id.split(':')
    col, row = int(col), int(row)
    return [col * size, row * size, (col + 1) * size, (row + 1) * size]


def rect_distance(bounds, a, b):
    """Distance between a segment and a rectangle (0 when they touch)."""
    w, n, e, s = bounds
    if w <= a[0] <= e and n <= a[1] <= s or w <= b[0] <= e and n <= b[1] <= s:
        return 0
    corners = [(w, n), (e, n), (e, s), (w, s)]
    best = min(segment_point(c, a, b) for c in corners)
    for p in (a, b):
        best = min(best, math.hypot(max(w - p[0], 0, p[0] - e), max(n - p[1], 0, p[1] - s)))
    # Crossing without an endpoint inside: sample along the segment.
    for k in range(1, 20):
        t = k / 20
        p = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        if w <= p[0] <= e and n <= p[1] <= s:
            return 0
    return best


def segment_point(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    n = dx * dx + dz * dz or 1
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / n))
    return math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t)


def corridor_axes(raw, nodes, project):
    """Projected polylines of the corridor streets (car carriageways only)."""
    axes = []
    for element in raw['elements']:
        if element['type'] != 'way':
            continue
        tags = element.get('tags', {})
        if tags.get('highway') not in CAR or tags.get('tunnel') not in (None, 'no'):
            continue
        name = tags.get('name', '')
        for pattern, west, east, *lat in AXES:
            if re.match(pattern, name):
                south, north = lat or (-90, 90)  # spec 0077: north–south streets need a latitude range too
                inside = lambda n, pad=0: west - pad <= nodes[n]['lon'] <= east + pad and south - pad <= nodes[n]['lat'] <= north + pad
                ids = [n for n in element.get('nodes', []) if n in nodes]
                if any(inside(n) for n in ids):
                    axes.append({'osmId': element['id'], 'name': name, 'points': [project(nodes[n]['lat'], nodes[n]['lon']) for n in ids
                                                                                  if inside(n, .0005)]})
                break
        for pattern, west, east, south, north in FILL_AXES:  # spec 0089
            if re.match(pattern, name):
                inside = lambda n, pad=0: west - pad <= nodes[n]['lon'] <= east + pad and south - pad <= nodes[n]['lat'] <= north + pad
                ids = [n for n in element.get('nodes', []) if n in nodes]
                if any(inside(n) for n in ids):
                    axes.append({'osmId': element['id'], 'name': name, 'points': [project(nodes[n]['lat'], nodes[n]['lon']) for n in ids
                                                                                  if inside(n, .0005)]})
                break
    return [a for a in axes if len(a['points']) >= 2]


def classify_sectors(axes, scene_bounds, extent):
    """playable / context sector ids from the axes; `extent` bounds the grid search."""
    w, n, e, s = extent
    playable, context = set(), set()
    segments = [(a, b) for axis in axes for a, b in zip(axis['points'], axis['points'][1:])]
    for col in range(int(w // 200), int(e // 200) + 1):
        for row in range(int(n // 200), int(s // 200) + 1):
            sid = f'toronto:{col}:{row}'
            bounds = sector_bounds(sid)
            far = CONTEXT_REACH + 1  # spec 0109: a segment whose own box is further than that cannot count
            near = min((rect_distance(bounds, a, b) for a, b in segments if max(a[0], b[0]) > bounds[0] - far and min(a[0], b[0]) < bounds[2] + far
                        and max(a[1], b[1]) > bounds[1] - far and min(a[1], b[1]) < bounds[3] + far), default=math.inf)
            inside_scene = scene_bounds[0] <= bounds[0] and bounds[2] <= scene_bounds[2] and scene_bounds[1] <= bounds[1] and bounds[3] <= scene_bounds[3]
            if inside_scene:
                continue
            # Spec 0089: the rule that kept the partial row beyond the Davisville extract (cols 25-29, rows -24 to -22) as scenery
            # is gone: Yonge St between St Clair and Davisville is archived now and plays like the rest.
            if any(bounds[0] < e and bounds[2] > w and bounds[1] < s and bounds[3] > n for w, n, e, s in PLAY_BOXES):
                playable.add(sid)  # spec 0089 (revisão 2): the west archive covers these whole
            elif any(bounds[0] < e and bounds[2] > w and bounds[1] < s and bounds[3] > n for w, n, e, s in (YONGE_SHEPPARD_CONTEXT, RIVERDALE_CONTEXT)):
                context.add(sid)  # spec 0109: no corridor street near it, so its surroundings are a box too
            elif near <= PLAY_REACH:
                playable.add(sid)
            elif near <= CONTEXT_REACH:
                context.add(sid)
    return playable, context


def polygon_area(ring):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1]))) / 2


def point_in(p, ring):
    hit = False
    for i in range(len(ring)):
        (ax, az), (bx, bz) = ring[i], ring[i - 1]
        if (az > p[1]) != (bz > p[1]) and p[0] < (bx - ax) * (p[1] - az) / (bz - az) + ax:
            hit = not hit
    return hit


class Grid:
    """Bounding-box grid of items for local lookups."""

    def __init__(self, items, bounds_of, cell=50):
        self.cell, self.cells, self.items = cell, {}, items
        for i, item in enumerate(items):
            w, n, e, s = bounds_of(item)
            for c in range(int(w // cell), int(e // cell) + 1):
                for r in range(int(n // cell), int(s // cell) + 1):
                    self.cells.setdefault((c, r), []).append(i)

    def near(self, x, z, pad=0):
        out = set()
        for c in range(int((x - pad) // self.cell), int((x + pad) // self.cell) + 1):
            for r in range(int((z - pad) // self.cell), int((z + pad) // self.cell) + 1):
                out.update(self.cells.get((c, r), ()))
        return [self.items[i] for i in sorted(out)]


def ring_bounds(ring):
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    return [min(xs), min(zs), max(xs), max(zs)]


def massing_index(body, project):
    """Massing polygons in the local frame with their height (metres above ground)."""
    shapes = []
    for shape in body['shapes']:
        height = shape.get('AVG_HEIGHT') or shape.get('MAX_HEIGHT') or shape.get('HEIGHT_MSL')
        if not height or height <= 0:
            continue
        for part in shape['parts']:
            ring = [project(lat, lon) for lon, lat in part]
            if len(ring) >= 4:
                shapes.append({'ring': ring[:-1] if ring[0] == ring[-1] else ring, 'height': round(float(height), 1),
                               'max': round(float(shape.get('MAX_HEIGHT') or height), 1),
                               'measured': float(shape.get('AVG_HEIGHT') or 0) > 0 and float(shape.get('MAX_HEIGHT') or 0) > 0})
    return Grid(shapes, lambda s: ring_bounds(s['ring']))


def massing_height(ring, grid):
    """Height of the Massing polygon covering most of an OSM outline (>= 50 % of samples)."""
    if grid is None:
        return None
    w, n, e, s = ring_bounds(ring)
    step = max(1.5, math.sqrt(max(polygon_area(ring), 1)) / 6)
    samples = [(x + step / 2, z + step / 2) for x in frange(w, e, step) for z in frange(n, s, step) if point_in((x + step / 2, z + step / 2), ring)]
    if not samples:
        samples = [(sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring))]
    candidates = grid.near((w + e) / 2, (n + s) / 2, max(e - w, s - n) / 2 + 1)
    votes = {}
    for x, z in samples:
        for i, shape in enumerate(candidates):
            if point_in((x, z), shape['ring']):
                votes[i] = votes.get(i, 0) + 1
                break
    if not votes:
        return None
    best, count = max(votes.items(), key=lambda kv: kv[1])
    if count < len(samples) * .5:
        return None
    return {'height': candidates[best]['height'], 'max': max(candidates[i]['max'] for i in votes)}


def frange(a, b, step):
    v = a
    while v < b:
        yield v
        v += step


def centreline_report(roads, body, project):
    """OSM car roads of the playable corridor compared with the Toronto Centreline: matched
    length (a centreline segment within 12 m and 30 degrees) and name differences."""
    if body is None:
        return None
    lines = []
    for segment in body['segments']:
        for line in segment['lines']:
            pts = [project(lat, lon) for lon, lat in line]
            if len(pts) >= 2:
                lines.append({'name': segment['name'], 'feature': segment['feature'], 'points': pts})
    grid = Grid(lines, lambda l: ring_bounds(l['points']))
    total = matched = 0.0
    names = {}
    # Spec 0077: only roads inside the Centreline extract's own box are compared (Midtown is outside it).
    s, w, n, e = body['source'].get('bbox', (-90, -180, 90, 180))
    (x0, z1), (x1, z0) = project(s, w), project(n, e)
    for road in roads:
        pts = road['points']
        if not all(x0 <= x <= x1 and z0 <= z <= z1 for x, z in pts):
            continue
        for a, b in zip(pts, pts[1:]):
            length = math.hypot(b[0] - a[0], b[1] - a[1])
            if length < .5:
                continue
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            u = ((b[0] - a[0]) / length, (b[1] - a[1]) / length)
            total += length
            best = None
            for line in grid.near(*mid, 12):
                q = line['points']
                for c, d in zip(q, q[1:]):
                    ql = math.hypot(d[0] - c[0], d[1] - c[1])
                    if ql < .5 or abs(u[0] * (d[0] - c[0]) / ql + u[1] * (d[1] - c[1]) / ql) < .87:
                        continue
                    gap = segment_point(mid, c, d)
                    if gap < 12 and (best is None or gap < best[0]):
                        best = (gap, line)
            if best:
                matched += length
                osm, city = normalise(road.get('name', '')), normalise(best[1]['name'])
                if osm and city and osm != city:
                    names[(road.get('name'), best[1]['name'])] = names.get((road.get('name'), best[1]['name']), 0) + 1
    return {'osmCarRoadMeters': round(total), 'matchedMeters': round(matched),
            'matchedShare': round(matched / total, 3) if total else None,
            'nameDifferences': [{'osm': k[0], 'centreline': k[1], 'segments': v} for k, v in sorted(names.items(), key=lambda kv: (-kv[1], kv[0]))][:25],
            'centrelineSegments': len(body['segments'])}


ABBREVIATIONS = {'street': 'st', 'avenue': 'ave', 'road': 'rd', 'west': 'w', 'east': 'e', 'crescent': 'cres', 'boulevard': 'blvd',
                 'drive': 'dr', 'place': 'pl', 'lane': 'lane', 'square': 'sq', 'court': 'crt', 'gardens': 'gdns', 'terrace': 'ter',
                 'circle': 'crcl', 'north': 'n', 'south': 's', 'park': 'pk'}


def normalise(name):
    words = re.sub(r"[^a-z0-9' ]", ' ', (name or '').lower()).split()
    return ' '.join(ABBREVIATIONS.get(w, w) for w in words)


# Spec 0019, decision 5: the V4 stations, in line order, with their OSM entrance nodes (checked
# against the TTC station pages, 2026-12-10). `main` is the entrance the portal and the arrival use:
# the TTC's accessible street entrance, or the one named after the station. At Union the portal is
# a TTC subway stair on Front St W, not a door of the railway terminal.
STATIONS = [
    {'id': 'lansdowne-station', 'name': 'Lansdowne', 'line': 2, 'main': 2792724745, 'entrances': [2792724745, 5242102351, 9175716343]},
    {'id': 'dufferin-station', 'name': 'Dufferin', 'line': 2, 'main': 3295320942,
     'entrances': [3295320942, 67972267, 2532992381, 2532992384]},
    {'id': 'ossington-station', 'name': 'Ossington', 'line': 2, 'main': 9951289154, 'entrances': [9951289154, 3393641222]},
    {'id': 'christie-station', 'name': 'Christie', 'line': 2, 'main': 3958732967, 'entrances': [3958732967]},
    {'id': 'bathurst-station', 'name': 'Bathurst', 'line': 2, 'main': 2125892321, 'entrances': [2125892321, 424028550]},
    {'id': 'spadina-station', 'name': 'Spadina', 'line': 2, 'main': 11223388485, 'entrances': [11223388485, 60715211, 58365863]},
    {'id': 'st-george-station', 'name': 'St George', 'line': 'interchange', 'main': 4454371823,
     'entrances': [4454371823, 5262723000, 5262723001]},
    {'id': 'museum-station', 'name': 'Museum', 'line': 1, 'main': 2143277574,
     'entrances': [2143277574, 2143277998, 2143277573, 2143277999]},
    # Spec 0222: the kiosk door's nearest road ran along its wall, so the portal opened inside the kiosk; it opens along the wall's normal.
    {'id': 'queens-park-station', 'name': "Queen's Park", 'line': 1, 'main': 89447064, 'indoor': 'strict', 'wall_out': True, 'snap': [89447064],
     'entrances': [89447064, 89447066, 89447068, 89447072, 3081114130]},
    {'id': 'st-patrick-station', 'name': 'St Patrick', 'line': 1, 'main': 3712907651,
     'entrances': [3712907651, 3712907644, 1385339540, 606308644]},
    # Spec 0222: the Four Seasons door sits in a notch of the theatre's wall; its portal opens along the wall's normal, not toward Queen St
    # (that ran parallel to the wall and drove the portal into it). Only that door is snapped; the three street stairs stay as mapped.
    {'id': 'osgoode-station', 'name': 'Osgoode', 'line': 1, 'main': 281660485, 'indoor': 'strict', 'wall_out': True, 'snap': [281660485],
     'entrances': [281660485, 281660487, 281660489, 4061861175]},
    {'id': 'st-andrew-station', 'name': 'St Andrew', 'line': 1, 'main': 354971997,
     'entrances': [354971997, 1974448567, 3590417325, 2401060259, 1974448570]},
    {'id': 'union-station', 'name': 'Union', 'line': 1, 'main': 3694497652, 'entrances': [3694497652, 11289050665, 505825062]},
    # Spec 0077 (V11): OSM railway=subway_entrance nodes. Main: the accessible (wheelchair=yes) street entrance named
    # after its street. Eglinton: the Yonge St entrance; the corner entrances of the Line 5 works are listed too.
    {'id': 'eglinton-station', 'name': 'Eglinton', 'line': 1, 'main': 392509130,
     'entrances': [392509130, 392509132, 6710383793, 8639114977, 13003549645, 13003549646]},
    # Spec 0248: the two additional public doors need the same exterior clearance as Osgoode.
    {'id': 'st-clair-west-station', 'name': 'St Clair West', 'line': 1, 'main': 209248121, 'indoor': 'strict', 'wall_out': True, 'snap': [209248120, 243633329],
     'entrances': [209248121, 209248120, 243633329]},
    # Spec 0109: North York Centre, an accessible street entrance first (OSM, wheelchair=yes). `indoor`: OSM maps these doors inside the
    # complexes, so each is brought out to the wall it opens through.
    # Specs 0222/0240: the kiosk and Sheppard Centre main door open outward from their walls, with a walkable aura.
    {'id': 'sheppard-yonge-station', 'name': 'Sheppard–Yonge', 'line': 1, 'main': 4316214947, 'indoor': 'strict', 'wall_out': True, 'snap': [4316214947, 5802396020, 3501591758, 927183316, 927183343, 11285040601],
     'entrances': [4316214947, 3501591758, 272329435, 927183316, 927183343, 5802396020, 11285040601]},
    {'id': 'north-york-centre-station', 'name': 'North York Centre', 'line': 1, 'main': 540270520, 'indoor': True,
     'entrances': [540270520, 859545361, 6230972945]},
    # Spec 0119: Line 1 and Line 2 east of University Ave (OSM subway_entrance nodes, checked in December 2026). An accessible street entrance first; the doors of
    # the PATH tunnels and of shopping centres are left out. `indoor`: OSM maps some of these doors on the building's corner, so each is brought out to the wall.
    {'id': 'king-station', 'name': 'King', 'line': 1, 'main': 3697981902, 'indoor': 'strict',
     'entrances': [3697981902, 3418891293, 3705565840, 3698860822]},
    {'id': 'queen-station', 'name': 'Queen', 'line': 1, 'main': 13299991702, 'indoor': 'strict', 'nosnap': True, 'place': [6905.24, -39.57],
     'entrances': [13299991702]},
    {'id': 'dundas-station', 'name': 'Dundas', 'line': 1, 'main': 3708490354, 'indoor': 'strict',
     'entrances': [3708490354, 13298086132]},
    {'id': 'college-station', 'name': 'College', 'line': 1, 'main': 278094017, 'indoor': 'strict',
     'entrances': [278094017, 616551749, 371812129]},
    {'id': 'wellesley-station', 'name': 'Wellesley', 'line': 1, 'main': 11267842959, 'indoor': 'strict',
     'entrances': [11267842959, 8805498993]},
    {'id': 'bloor-yonge-station', 'name': 'Bloor–Yonge', 'line': 'interchange', 'main': 11275920885, 'indoor': 'strict',
     'entrances': [11275920885, 11275920884, 11275920888, 207652186, 11275920886]},
    {'id': 'rosedale-station', 'name': 'Rosedale', 'line': 1, 'main': 1136371619, 'indoor': 'strict', 'standoff': 3.6, 'entrances': [1136371619]},
    {'id': 'bay-station', 'name': 'Bay', 'line': 2, 'main': 332338921, 'indoor': 'strict',
     'entrances': [332338921]},
    {'id': 'sherbourne-station', 'name': 'Sherbourne', 'line': 2, 'main': 380027350, 'indoor': 'strict', 'entrances': [380027350]},
    {'id': 'castle-frank-station', 'name': 'Castle Frank', 'line': 2, 'main': 8285658693, 'entrances': [8285658693, 281360387]},
    # Spec 0114: the street entrance on Broadview Ave (OSM, wheelchair=yes).
    {'id': 'broadview-station', 'name': 'Broadview', 'line': 2, 'main': 4315857202, 'entrances': [4315857202]},
]
UNION_BUILDING = 14744491


def footprints(raw, nodes, project):
    """The outlines of the buildings that stand on the ground, in local metres."""
    return [[project(nodes[n]['lat'], nodes[n]['lon']) for n in e['nodes']] for e in raw['elements']
            if e['type'] == 'way' and e.get('tags', {}).get('building') and not e['tags'].get('min_height') and e['tags']['building'] != 'roof' and all(n in nodes for n in e['nodes'])]


def station_registry(raw, nodes, project, roads):
    """Entrances in the local frame and an arrival point 2.4 m from the main entrance toward its
    nearest car road (outside, on the walk), facing the entrance."""
    out = []
    for station in STATIONS:
        entrances = []
        for osm_id in station['entrances']:
            node = nodes.get(osm_id)
            if not node:
                continue
            x, z = project(node['lat'], node['lon'])
            tags = node.get('tags', {})
            entrances.append({'osmId': osm_id, 'name': tags.get('name', ''), 'position': [round(x, 2), round(z, 2)],
                              'wheelchair': tags.get('wheelchair'), 'main': osm_id == station['main']})
        main = next((e for e in entrances if e['main']), None)
        if not main:
            continue

        def to_road(position):
            best = None
            for road in roads:
                for a, b in zip(road, road[1:]):
                    d = segment_point(position, a, b)
                    if best is None or d < best[0]:
                        dx, dz = b[0] - a[0], b[1] - a[1]
                        n = dx * dx + dz * dz or 1
                        t = max(0, min(1, ((position[0] - a[0]) * dx + (position[1] - a[1]) * dz) / n))
                        best = (d, (a[0] + dx * t, a[1] + dz * t))
            qx, qz = best[1]
            length = math.hypot(qx - position[0], qz - position[1]) or 1
            return (qx - position[0]) / length, (qz - position[1]) / length

        if station.get('indoor'):  # spec 0109
            near = [ring for ring in footprints(raw, nodes, project) if math.dist(ring[0], main['position']) < 400]
            for e in entrances:
                if station.get('snap') and e['osmId'] not in station['snap']:
                    continue
                (x, z), (ux, uz) = e['position'], to_road(e['position'])
                if station['indoor'] == 'strict' and not station.get('nosnap'):
                    # Spec 0119: an entrance mapped on or inside a building's outline gets a door on the nearest wall (the game draws the
                    # door there, src/ttc-entrances.js) and its portal opens outward from it, so no portal floats beside a blank wall.
                    best = None
                    for ring in near:
                        inside = point_in((x, z), ring)
                        for a, b in zip(ring, ring[1:]):
                            ex_, ez_ = b[0] - a[0], b[1] - a[1]
                            ln = ex_ * ex_ + ez_ * ez_ or 1
                            tt = max(0, min(1, ((x - a[0]) * ex_ + (z - a[1]) * ez_) / ln))
                            q = (a[0] + ex_ * tt, a[1] + ez_ * tt)
                            d = math.dist((x, z), q)
                            if (inside or d < 1.6) and (best is None or d < best[0]):
                                nl = math.hypot(ex_, ez_) or 1
                                nrm = (ez_ / nl, -ex_ / nl)
                                if point_in((q[0] + nrm[0] * 0.5, q[1] + nrm[1] * 0.5), ring):
                                    nrm = (-nrm[0], -nrm[1])
                                best = (d, q, nrm)
                    if best:
                        (x, z), (ux, uz) = best[1], best[2]
                        e['door'] = [round(x, 2), round(z, 2)]
                        if station.get('wall_out'):
                            e['out'] = [ux, uz]  # the portal opens along the wall's outward normal, not toward the nearest road
                clear = lambda t: not any(point_in((x + ux * t, z + uz * t), ring) or min(segment_point((x + ux * t, z + uz * t), a, b) for a, b in zip(ring, ring[1:])) < 1.9 for ring in near)
                # Spec 0119 ('strict'): the portal's aura (centre 1.1 m out) and the arrival (2.4 m out) both stand clear of every wall by more than the facade
                # setback (src/facade-setback.js: 1.95 m), so the aura can be walked into whatever sits beside the door.
                far = lambda t: not any(point_in((x + ux * t, z + uz * t), ring) or min(segment_point((x + ux * t, z + uz * t), a, b) for a, b in zip(ring, ring[1:])) < 2.15 for ring in near)
                t = next((k / 4 for k in range(int(station.get('standoff', 0) * 4), 200) if (far(k / 4 + 1.1) and far(k / 4 + 2.4) if station['indoor'] == 'strict' else clear(k / 4 + 2.4))), 0)
                e['position'] = [round(x + ux * t, 2), round(z + uz * t, 2)]

        # Spec 0119: Queen's door opens on a 4 m pedestrian lane between the bank and the Manulife tower; the portal stands on the Yonge
        # sidewalk at the mouth of the lane (a mapped footway node) instead of inside the lane, where the bank's corner hid it.
        if station.get('place'):
            main['position'] = list(station['place'])
        # Spec 0083 (revisão 2): every entrance knows its way to the street, so a station can show a metro
        # portal at each of its entrances (src/metro.js, PORTAL_AT_EVERY_ENTRANCE).
        for e in entrances:
            e['toRoad'] = [round(v, 4) for v in (e['out'] if 'out' in e else to_road(e['position']))]
        ex, ez = main['position']
        ux, uz = main['out'] if 'out' in main else to_road(main['position'])
        destination = [round(ex + ux * 2.4, 2), round(ez + uz * 2.4, 2)]
        for e in entrances:
            e.pop('out', None)
        out.append({'id': station['id'], 'name': station['name'], 'line': station['line'], 'entrances': entrances,
                    'main': station['main'], 'destination': destination, 'toRoad': [round(ux, 4), round(uz, 4)],
                    # Facing the entrance: forward is -toRoad, and heading = atan2(-dx, -dz) (movement.js).
                    'heading': round(math.atan2(ux, uz), 4)})
    return out
