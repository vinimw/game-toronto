# The game is in English

Everything a player can see or hear in the game is written in **English**: screens, buttons, menus, messages, errors, tooltips and `aria-label`s, map labels, signs drawn on textures, memories, objectives, page title and metadata. Numbers, sizes and dates use English formatting (`en-CA`).

- Exception (spec 0123): the owner's memories also exist in Portuguese and Korean, chosen on the memory itself. English is the default and always present. All of those words live in `src/memory-texts.js`, the only file the test skips.
- Applies to every new feature and change, even when the request is written in another language.
- Code identifiers and code comments are English too.
- Specs and project documentation in `docs/` stay in Portuguese (`docs/specs/README.md`).
- Proper names keep their official spelling.
- `tests/english-only.test.js` fails when Portuguese text appears in `index.html` or `src/`.
