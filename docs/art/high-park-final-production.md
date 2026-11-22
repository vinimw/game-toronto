# High Park V1 · production art pass

## Escopo e fontes

This pass expands the existing High Park art pipeline across the imported park
extent. OSM and HRDEM source files, IDs, local projection, paths, building
footprints and elevations are unchanged. Procedural trees are art placement,
not a verified tree inventory.

Sources consulted:

- [City of Toronto · High Park](https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/high-park/) documents the park's major natural areas, trails, Grenadier Pond, cherry blossom season and public destinations.
- [Friends of High Park Zoo · Visit the Zoo](https://www.highparkzoo.ca/visit-the-zoo) documents Deer Pen Road, access from both gates and the location across the path from Grenadier Café. Its current notice says construction closure began October 13, 2026; the game gate is illustrative and does not imply current access.
- [Friends of High Park Zoo · Master Plan](https://www.highparkzoo.ca/about/master-plan) and [Phase 2](https://www.highparkzoo.ca/about/master-plan/phase-2) document the staged redevelopment and naturalization of Deer Pen Road, including new native planting. They do not geolocate each fence or structure in the game.
- [City of Toronto · Grenadier Restaurant facilities report, p. 12](https://www.toronto.ca/legdocs/mmis/2013/gm/bgrd/backgroundfile-63570.pdf#page=12) documents the two building sections and outdoor patios on both sides. Its photographs informed the low roofline and masonry color; proportions remain stylized.
- [Grenadier Café](https://www.grenadiercafe.net/) confirms the current visitor-facing name and park setting.
- [City of Toronto · High Park](https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/high-park/) describes the Jamie Bell Adventure Playground's castle tops, ropes, swings, ladders and slides. OSM provides the mapped playground boundary but does not inventory the current play structure.

No third-party photograph is shipped as an in-game texture. Art assets remain
original or are reused from the project's existing licensed library. See
[asset-licenses.md](asset-licenses.md).

## Changes

- Generated a deterministic layout of **2,338** maple/oak GLB instances inside
  mapped `natural=wood` and `landuse=forest` polygons. Groups are biased toward
  mapped pedestrian ways, and reject paths/roads, buildings, water, sports
  surfaces, the zoo/playground polygons and existing landmark art areas.
- Split forest art into **62** streaming sectors of 160 m. High and Balanced use
  the existing authored GLBs; the lower-detail instanced representation stays
  at the same positions until a sector is ready. Low keeps that fallback.
- The renderer keeps open lawns open. More understory samples are placed near
  valid natural areas and trail edges; paths remain the source of truth for
  navigation width and position.
- Building batches now stream across the complete imported HRDEM extent. The
  earlier north-only filter left most southern building geometry mounted as
  static scene content.
- Terrain and path finishes now use roughness-aware Standard materials with
  the existing world-meter color variation. No heavy post-processing or new
  dependency was introduced. Fog begins farther away to keep the distant park
  legible on long views.
- Grenadier Café keeps its OSM footprint and gains a masonry facade finish,
  framed glass, a door/canopy treatment and an exterior sign. The proportions
  are an approximation based on the municipal facility report; no interior or
  new collision system was added.
- Jamie Bell's OSM boundary contains a connected three-tower timber play
  structure. Tower, bridge, ladder and slide dimensions are illustrative; the
  exact installed equipment is not mapped.
- The animal-display entrance receives an exterior gateway and short fence
  wings. The official sources establish visitor access, while exact location,
  dimensions and fence lines are approximate. No animal species, exhibits or
  paddocks have been fabricated.
- Existing Grenadier Pond shoreline, Maple Leaf Garden, Cherry Hill, North
  Entrance and static Trackless Train art were preserved. The train remains
  stationary because a verified route-to-OSM alignment is still unavailable.

## Validation and limitations

The automated woodland review points are in [tools/review/points.js](../../tools/review/points.js).
The shared-coordinate screenshots retain the baseline IDs for sports, West
Road, Cherry Hill, pond, Hillside Gardens and southern landmarks. The package
records desktop and Balanced mobile-emulated metrics separately.

Browser metrics are not a substitute for a physical iPhone/Android profile.
Tree points are deterministic art composition inside mapped woodland polygons;
they are not geodetic tree locations. The Zoo gate and playground equipment
are visual approximations. Existing HRDEM resolution and OSM incompleteness
remain unchanged.
