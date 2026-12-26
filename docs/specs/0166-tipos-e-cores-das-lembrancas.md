# 0166 · Tipos de lembrança e a cor de cada tipo no álbum

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, ui
- **Depende de:** 0125 (álbum), 0123 (raridades), 0145 (lembranças seladas)
- **Afeta:** `src/memory-album.js`, `src/memory-album.css`, `src/memories.js`; a PR 161 (HUD novo) pode mexer nos mesmos arquivos do álbum
- **Specs lidas antes de começar:** 0125, 0123, 0145, 0153

## Contexto
O dono pediu que as lembranças sejam separadas por tipo, cada tipo com uma cor na borda do bloco no álbum: a casa é verde e a primeira leva de Toronto é roxo escuro médio. As ainda não descobertas ficam com fundo e borda da cor do seu tipo.

## Decisão
- Cada lembrança tem um campo explícito `kind` (`home` ou `toronto`) em `src/memories.js`. `KINDS` guarda os nomes e `kindOf()` cai em `toronto` se faltar.
- A cor vem de `--kind` por `[data-kind=...]` em `memory-album.css` (casa `#3d9a58`, Toronto `#5f3d8f`). Um tipo novo precisa de uma linha em `KINDS` e outra no CSS.
- Bloco descoberto: borda de 4px na cor do tipo; selecionado mantém o anel dourado por fora. O painel também ganha a borda e a linha "Home/Toronto memory".
- Bloco não descoberto: fundo em gradiente e borda na cor do tipo. Só o tipo (cor) aparece; título, texto e imagem continuam ocultos. Bloco sem lembrança nenhuma fica cinza neutro.
- Raridade (gema normal/rara/lendária) continua independente: a cor do tipo fica na borda, a da raridade na gema.

## Alternativas consideradas
- Derivar o tipo de `regionId` — descartado: o pedido prevê mais tipos depois, e `regionId` não é o mesmo conceito.
- Esconder também o tipo nos bloqueados — descartado: o dono pediu a cor nos bloqueados.

## Impactos e riscos
Nenhum impacto no save. Lembranças futuras (ex.: a 11) precisam de `kind`, senão contam como Toronto. Possível conflito de merge com a PR 161.

## Resultado
Arquivos: `src/memories.js`, `src/memory-album.js`, `src/memory-album.css`, `tests/memories.test.js`. Teste novo cobre o tipo explícito e que os bloqueados mostram só a cor. Suíte completa passou.

## Notas posteriores
*(append-only)*
- 0169: terceiro tipo, `the-beginning` (azul, "The Beginning"), só para a memória 12; nome em `BEGINNING_KIND_NAME`.
