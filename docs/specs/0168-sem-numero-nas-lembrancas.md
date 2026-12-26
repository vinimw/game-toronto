# 0168 · Lembranças sem número visível

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, memorias
- **Depende de:** 0123, 0125, 0145
- **Afeta:** `src/memory-album.js`, `src/memory-album.css`, `src/memory-ui.js`
- **Specs lidas antes de começar:** 0125, 0145

## Contexto
O jogador encontra as lembranças fora de ordem. Ver "Memory 07" antes da 06 entrega que existem outras e a sequência exata.

## Decisão
O álbum não mostra mais o selo numerado nos blocos (travados ou abertos) nem no painel, e os rótulos de leitura (`aria-label`) não citam o número. No postcard, o rótulo ("HOME · MEMORY 01") é mostrado sem o número final, nos três idiomas (`unnumbered`). A ordem dos blocos continua a mesma; o número só existe internamente. Os textos selados não foram alterados.

## Alternativas consideradas
- Reescrever os rótulos selados: exige a chave do dono e re-selar tudo; o corte na exibição tem o mesmo efeito e vale para memórias futuras.
- Embaralhar a ordem do álbum: muda a identidade dos blocos, fora do pedido.

## Impactos e riscos
Se alguma imagem tiver o número pintado, ele não é afetado (não encontrado nas camadas de texto).

## Resultado
`unnumbered()` em `src/memory-ui.js`, selo numerado removido do álbum e testes em `tests/memories.test.js`. A lembrança 11 (PR 166) é tratada naquela PR; depois de entrar, basta conferir que ela também sai sem número.

## Notas posteriores
*(append-only)*
