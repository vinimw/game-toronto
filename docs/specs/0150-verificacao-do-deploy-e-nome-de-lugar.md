# 0150 · A verificação do deploy aceita o título que é só o nome de um lugar

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-25
- **Área:** build-tooling, memorias
- **Depende de:** 0145 (lembranças seladas), 0146 (memória 08)
- **Afeta:** 0145; `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** README, INDEX, 0145, 0146

## Contexto
O deploy da PR 153 (memória 08) falhou em `tools/check-pages-dist.mjs` com "The words of park-bench are in the clear". A verificação procura o título e cada parágrafo de todas as lembranças nos bundles; o título da memória 08 em inglês e português é "Churchill Park", o nome do parque, que o mapa e os rótulos do jogo já trazem. Os parágrafos continuam selados: o título não revela nada.

## Decisão
Uma lista `PLACE_TITLES` (por ora só "Churchill Park") dispensa a busca do título quando ele é apenas o nome de um lugar real. Os parágrafos de todas as lembranças e os demais títulos continuam verificados, inclusive o título coreano da memória 08.

## Alternativas consideradas
- Dar outro título à memória 08: o título é o do dono (`8.json`).
- Verificar só os parágrafos: abriria mão da checagem dos títulos que são texto do dono.

## Validação
Build local com a chave e `node tools/check-pages-dist.mjs` passam; antes da mudança falhavam como no deploy.
