# Toronto Live · Development Rules

- Purpose: emotionally grounded exploration game in third person; real Toronto geography + stylized art.
- Preserve separation between geographic data (`tools/`, `src/map-loader.js`) and visual representation (`src/world.js`).
- Never label fabricated demo geometry as a faithful map of Toronto.
- Never scrape Google Maps data, imagery or 3D models.
- Source geography from OSM (ODbL attribution) or verified compatible Toronto Open Data.
- Preserve mobile controls and mobile performance when adding features.
- Memories must be data driven and fictional until user content is provided; avoid committing private photos to public repositories.
- Prefer conventional commits and small feature branches. Avoid adding arbitrary npm dependencies.
- Release version starts at 1.0.0. Each new PR to `main` must increment the patch from the current `main` version (1.0.1, 1.0.2, …), once per PR. Set both `package.json` and `package-lock.json` with `npm version <next-version> --no-git-tag-version --ignore-scripts`. If another PR merges first, update the version against the new main. Change the major or minor series only when the project owner explicitly requests it, resetting the patch to zero. Config reads the version from `package.json`.
- When adding new regions, keep geographic coordinates out of runtime mesh calculation when possible; convert to a local projected coordinate space during import.
- For every large rendering change, measure FPS on a real mobile device before expanding the map.
- Preserve reference-grounded visual fidelity in high-priority areas. Compare matched desktop and mobile views against the documented site reference before accepting changes to architecture, foliage, materials or lighting.
- Spec-driven: exactly one new spec in `docs/specs/` per PR. Read `docs/specs/INDEX.md` first. Add all changes, follow-ups, rationale, alternatives and `Depende de`/`Afeta` to that same spec. Before opening or updating a PR, check that its diff introduces one spec and link it in the PR description. Preserve decisions already merged into the default branch. See `docs/specs/README.md`.
- The game is English only: every player-facing text and asset, always. See `.claude/rules/english-only.md`.
