# 0141 · Contador de prédios do mapa que travava o deploy

- **Status:** implementada
- **Data:** 2026-12-24
- **Área:** mapa-dados, build-tooling
- **Depende de:** 0019 (o arquivo do mapa é idêntico ao que o importador gera), 0134
- **Afeta:** `public/data/toronto-city.osm.json`
- **Specs lidas antes de começar:** 0019, 0134, 0135 (código de acesso)

## Contexto
O deploy da `main` falha desde a PR 139 (spec 0134), e com isso o código de acesso (spec 0135) não chega ao site. A revisão que tirou o conector de tijolos sobre a Mount Pleasant Rd (`1002170070`) atualizou os setores, mas não os contadores de `toronto-city.osm.json`. `test_snapshot_is_reproducible` compara os bytes e recusa.

## Decisão
Gerar o arquivo de novo com `tools/import_toronto_city.py`. Mudam só dois números: `buildings` de 62269 para 62268 e `levelsOnly` de 28913 para 28912.

## Alternativas consideradas
- Afrouxar o teste ou tirá-lo do deploy: ele pegou uma diferença real entre os dados e o importador.
- Devolver o conector: o dono pediu a rua livre.

## Impactos e riscos
Nenhum no jogo: os contadores são só informativos, e a geometria não muda.

## Resultado
O importador completo rodou em pasta temporária. `toronto-skyline.json`, `toronto-overview.json` e todos os arquivos de `toronto-context/` saíram idênticos aos da `main`; só `toronto-city.osm.json` diferia, nos dois contadores, e foi substituído pelo gerado.

## Notas posteriores
*(append-only)* Links para specs futuras que afetam ou substituem esta.
