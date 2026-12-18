# Toronto Live

Read `AGENTS.md` for project principles. The `.claude/skills/toronto-map/` and `.claude/skills/mobile-performance/` workflows document relevant map and performance constraints. Use this project for a portable prototype, not production deployment. When the map is not imported, describe the scene as illustrative.

## Specs (uma por PR)

Leia `docs/specs/INDEX.md` e as specs relacionadas antes de começar. Use uma única spec para todas as mudanças e rodadas de revisão da PR. Registre a decisão, alternativas, `Depende de`, `Afeta` e a validação. Antes de abrir ou atualizar a PR, confira que ela introduz uma única spec e vincule-a na descrição. Siga o [guia de specs](docs/specs/README.md).

## Idioma do jogo (obrigatório)

Todo texto e conteúdo do jogo fica em **inglês**, mesmo quando o pedido vier em português. Regra completa: @.claude/rules/english-only.md

## Delegação a subagentes (spec 0074)

Tarefas mecânicas vão para subagentes em `.claude/agents/`, cada um com seu modelo:
- `git-pr` (sonnet): atualizar main, commit, push, abrir PR, resolver conflitos.
- `spec-writer` (haiku): criar/fechar a spec da PR, INDEX e notas.

Ao delegar, passe briefing completo (branch, spec, objetivo); eles começam sem contexto. Decisões, código e revisão ficam na sessão principal.
