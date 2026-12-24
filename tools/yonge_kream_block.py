"""Spec 0127: the west side of Yonge St between Breadalbane St and Grosvenor St (Kream's block), used by tools/select_street_shops.py.

Every building of the row is a storefront with a look of its own (src/shop-looks.js), so the shops are placed one by one instead of by the
generic rules of the downtown window. `units`: OSM shop nodes from south to north (`None`: a shop with no known name, or empty); `cuts`: metres
from the south end of the front where a shop begins and ends (what is left over is a wall with a doorway). `side`: the building stands on a
corner and shows its flank to the cross street.
"""
import math

NORMAL = (.958, -.287)  # toward Yonge St
BLOCK = {
    156529595: {'units': [3778077741, 9602281429], 'cuts': [.4, 4.75, 9.0], 'levels': 2, 'side': (-.284, -.959)},  # Kream, The Fry; Breadalbane St
    156529565: {'units': [7685034193, None], 'cuts': [.4, 4.5, 7.7], 'levels': 2},  # Bone Soup Malatang, for lease
    156529589: {'units': [13191728470], 'cuts': [.4, 7.0], 'levels': 3},  # Effi Bike
    156529592: {'units': [3778077744, None], 'cuts': [.4, 4.5, 8.5], 'levels': 2},  # Taning Lemon Tea
    156529587: {'units': [3786150785, 3786150786], 'cuts': [.4, 4.7, 9.0], 'levels': 1},  # Mars Village Eatery, Diyijia
    156529597: {'units': [None, 7685069099], 'cuts': [.4, 4.5, 8.5], 'levels': 3},  # empty, Darvish
    156529570: {'units': [None, 3786150784], 'cuts': [.4, 4.6, 8.75], 'levels': 3},  # empty, Milano
    156529582: {'units': [13191728474, 13191728473], 'cuts': [.4, 4.3, 8.75], 'levels': 3},  # White Cross Drugs, Love Shop
    156529579: {'units': [13374499846, 13191728475], 'cuts': [.4, 6.7, 10.9], 'levels': 2, 'side': (.284, .959)},  # Thai Mart, Hi Hoi Tod; Grosvenor St
}


def rows(ring_of, street, area):
    """Rows for street-shops.json. `ring_of(osm_id)`: the closed outline in local metres."""
    out = []
    for wid, spec in BLOCK.items():
        ring = ring_of(wid)
        turn = 1 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:])) > 0 else -1

        def wall(toward):
            best = None
            for a, b in zip(ring, ring[1:]):
                length = math.hypot(b[0] - a[0], b[1] - a[1])
                if length < 4:
                    continue
                n = ((b[1] - a[1]) / length * turn, -(b[0] - a[0]) / length * turn)
                if n[0] * toward[0] + n[1] * toward[1] < .95:
                    continue
                reach = (a[0] + b[0]) * toward[0] + (a[1] + b[1]) * toward[1]
                if best is None or reach > best[0]:
                    best = (reach, a, b, length)
            return best[1:]
        a, b, length = wall(NORMAL)
        units, cuts = list(spec['units']), list(spec['cuts'])
        if a[1] < b[1]:  # the outline runs from north to south here
            units.reverse()
            cuts = [round(length - c, 2) for c in reversed(cuts)]
        fronts, filled, all_cuts = [(a, b)], [units], [cuts]
        if spec.get('side'):
            fronts.append(wall(spec['side'])[:2])
            filled.append([])
            all_cuts.append(None)
        out.append({'osmId': wid, 'faces': [], 'nodes': sorted(u for u in units if u), 'fronts': [[round(v, 2) for v in (*p, *q)] for p, q in fronts],
                    'units': filled, 'turn': turn, 'cuts': all_cuts, 'levels': spec['levels'], 'street': street, 'area': area})
    return out
