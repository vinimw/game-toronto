# 0074 · Subagentes com modelo por tarefa

- **Status:** implementada (teste prático pendente, na próxima task)
- **Data:** 2026-12-18
- **Área:** processo
- **Depende de:** 0002 (processo de specs; regra de uma spec por PR)
- **Afeta:** todas as tasks futuras (fluxo de PR/git e de specs)
- **Specs lidas antes de começar:** INDEX, README de specs, 0067 (idioma)

## Contexto
A mesma IA faz tudo: codar, abrir PR, resolver conflitos, atualizar a main e escrever specs. Tarefas mecânicas não precisam do modelo mais caro.

## Decisão
Criar subagentes do Claude Code em `.claude/agents/`, cada um com `model` fixo:
- `git-pr` (**sonnet**): atualizar a main, commit, push, abrir PR, resolver conflitos. Sonnet e não Haiku porque conflitos de merge exigem cuidado; conflito de lógica é devolvido ao chamador.
- `spec-writer` (**haiku**): criar/fechar a spec da PR e atualizar INDEX e notas. É trabalho de formato e consistência; a decisão vem da sessão principal.

A sessão principal continua com decisões, código e revisão. Agentes de testes e QA ficam para uma spec futura, após avaliar este teste.

## Alternativas consideradas
- `/model opusplan` — troca por fase, não por tipo de tarefa.
- Um único agente auxiliar — mistura permissões e impede ajustar o modelo por tarefa.
- Haiku para `git-pr` — mais barato, mas risco maior em conflitos.

## Impactos e riscos
- Subagentes começam sem contexto: o chamador passa branch, spec e objetivo.
- Haiku pode errar julgamento de impacto em specs; mitigado pela regra de devolver conflitos e pela revisão da sessão principal.
- Nenhum efeito em jogo, mapa, mobile, memórias ou `tests/english-only.test.js` (só `index.html` e `src/`).

## Resultado
Criados `.claude/agents/git-pr.md` e `.claude/agents/spec-writer.md`; `CLAUDE.md` ganhou a seção de delegação. Não testado ainda: o teste prático será na próxima task.

## Notas posteriores
*(append-only)*
