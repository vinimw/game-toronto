# High Park · navigation and landmark completion

## Baseline and evidence

Implementation baseline: `89bf4613be6d46317aaac1f1606c1ff8f6f90668`.
The preceding inner Review ZIP has SHA-256 `dc861f5e4b49497dee62b08b7c9b9c671384ecbe8a66dd8ef7bb77aedc2aa6ec`.
Its own metadata records `04a405cc19ef7bd99da2d4faaa15b2269766f379` and a dirty tree. That identity must remain unchanged: it is not relabelled as 89bf461. Matched baseline gameplay screenshots are additionally captured from an isolated archive of 89bf461.

The final export must be generated after commits, from a clean tree. It includes the existing 125 views, five additional fixed views, `navigation-final-fix.json`, shore videos/screenshots with real keyboard/CDP touch input, and the established four connected routes, cartography, memory, camera and streaming checks. Raw video frame timings are distinct from 24 FPS encoding. The final aggregate package adds the baseline, source, patch, original brief and an offline comparison page.

## Grenadier Pond

At X=-442, Z=472.3, `createWalkTest.inspect()` identifies water way 174225267 and edge distance 0.3489391953 m. With a 0.35 m body radius the rejection is correct. At X=-442, Z=473 the centre is allowed. Before the fix, HRDEM terrain concealed the water here.

Terrain triangles are now subtracted against triangles of the exact OSM water polygon. New edge vertices interpolate original terrain elevation, color and normals. No OSM points, HRDEM cells, walking collision polygon or movement equations were changed. Render-only bank skirts join each edge to the existing estimated water plane. Water height remains an estimate derived from HRDEM, not a surveyed lake level; no bathymetry or invented elevation data is provided. Shore edges remain as angular as the source outline, and steep bank skirts are a visual approximation.

Tests include exact subtraction area, smooth normals, the reported collision, 1×/15× movement, and actual raycasts against the cut terrain at the reported point and multiple other pond edges. Browser tests use keyboard/touch in both speeds, verify every sampled position is walkable, and retain rejected destinations, current position, radius, distance and OSM ID. A cyan overlay shows water boundaries; red marks buildings. `/?review=1&park=expanded&collision-debug` exposes inspection only in development.

## Pale context buildings

The inspected candidates are legitimate OSM footprints rendered by `makeBuilding` and merged in 160 m spatial batches. They are not removed. Each merged triangle range retains OSM ID and creator metadata, available through `window.inspectSceneObject(normalizedX, normalizedY)`, with mesh/material/bounds/sector. The inspector selects the actual hit feature, not the entire batch.

Muted facade colors, dark roofs and Standard materials replace the light Lambert palette. Only eight context buildings on principal walks receive an illustrative facade rhythm and roof coping: 43806358, 174188410, 125699285, 225522407, 287897795, 318032889, 808436226 and 225522399. Their footprints and existing height logic remain unchanged. Window placement and colors are artistic estimates, not verified architectural details. Other generic buildings remain simplified; 789 buildings have not been reconstructed.

## Surface continuity and local grounding

The north apron retains its existing PBR maps, GLB gate, trees and shadows. Its material coverage now feathers over 68 m toward the interior instead of ending over an 11 m band. No loading radius or tree distribution was expanded. The shared path finish adds restrained small-scale aggregate with derivative-based distance filtering.

During inspection, road triangles crossed above the player's feet on a southern slope. Adaptive surface refinement now samples HRDEM where interpolation error exceeds 2.5 cm (bounded to six subdivision levels). It changes only the rendered height tessellation; X/Z boundary and width stay fixed. The geographic evidence tap uses a source-to-rendered vertex index mapping to recover centrelines from the actual refined mesh. This is not a change to character height, movement or HRDEM.

## Zoo and Jamie Bell

Sources checked on 2026-11-22:

- [City of Toronto: High Park](https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/high-park/) documents castle tops, ropes, ladders and slides at Jamie Bell.
- [Friends of High Park Zoo: access](https://www.highparkzoo.ca/visit-the-zoo) documents Deer Pen Road and north/south access.
- [Friends of High Park Zoo: master plan](https://www.highparkzoo.ca/about/master-plan) distinguishes completed llama building work from current road/public-space improvements and future animal-pen work.

Both municipal and Friends pages currently describe construction closure starting October 13, 2026, through early/spring 2027. The game retains its spring-season composition, not a claim to reproduce the active worksite or new completed facilities.

Zoo: connected exterior fence wings replace disconnected segments, every post follows sampled terrain, panels avoid mapped circulation, the existing gateway is retained, and the sign reads correctly from both sides. Dimensions and fence arrangement remain illustrative; no specific animal enclosure, current construction installation or animal was invented.

Jamie Bell: existing towers gain timber parapets and battlements, bridge guardrails have visible supporting posts, tower feet use individual terrain samples, and the existing ladder/slide composition is retained. Solid parts merge by material to limit draw calls. Exact equipment positions remain approximations inside the surveyed site outline. This is still a simplified exterior model, not an architectural reconstruction or playable equipment simulation.

## Scope and acceptance limits

The 2,338 streamed woodland trees and 62 forestry sectors are preserved. OSM/HRDEM sources, region manager, camera, controls, memories, album, persistence, north GLBs, seasonal cherry groves and red Maple Leaf motif are unchanged.

Technical preflight: 110 JavaScript tests and six importer tests pass, and production build passes. Final export outcomes and measured comparisons are recorded in the generated evaluation report rather than asserted before execution. Physical iOS/Android performance remains untested. Automated raycasts and route checks do not certify every possible location or real-world accessibility. Remaining generic architecture, estimated lake level and simplified southern landmark equipment must remain visible limitations in acceptance.
