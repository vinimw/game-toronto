# 0130 · Prédios-ponte sobre ruas (Mount Pleasant Rd e Elizabeth St)

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render
- **Depende de:** 0043 (volumes elevados por `min_height`), 0078 (`MIDTOWN_EDITS`), 0097 (Mount Pleasant ao norte da Eglinton)
- **Afeta:** `src/toronto-corridor.js`, `src/toronto-buildings.js`, `tools/toronto_corridor.py`, `public/data/toronto-context/toronto_34_-13.json` e `toronto_31_-3.json`
- **Specs lidas antes de começar:** 0043, 0078, 0097, 0119

## Contexto
Na Mount Pleasant Rd (6815 m E · 2531 m N) um prédio de tijolos de dois andares atravessava a rua inteira e o asfalto terminava nele.

## Decisão
No OSM o prédio (way 1002170070) é `building=yes` com `layer=1` e sem altura: um prédio-ponte, e a rua continua por baixo. O mesmo acontece na Elizabeth St (way 1364392677, `layer=2`, entre os hospitais). Os dois ganham `min_height` (5 m e 6 m) e `height` (9 m e 11 m) em `BRIDGE_BUILDINGS`, aplicado junto das edições da spec 0078, e os JSON dos setores foram ajustados do mesmo jeito. O desenho e a colisão já respeitam `min_height` (spec 0043), então a rua fica livre e o prédio vira uma passarela fechada.

**Revisão 1 (teste no Mac com GPU):** com o prédio suspenso a personagem ainda parava numa parede invisível: a faixa de recuo da fachada (spec 0083) continuava no chão. Prédios com `min_height` ≥ 2,5 m saem de `facingEdges` e do recuo das fachadas (`src/toronto-corridor.js`), e a ponte ganha a face de baixo (`soffit`, `src/toronto-buildings.js`). Teste novo: nenhuma aresta de recuo na ponte.

**Revisão 2 (pedido do dono):** o prédio suspenso da Mount Pleasant não agradou: a rua deve ficar livre, sem prédio flutuante. A passarela de tijolos (way 1002170070) liga duas alas da escola dos dois lados da rua e não há lote livre ao lado; as pontas dela são menores que o recuo da rua. Ela foi removida (`drop` em `MIDTOWN_EDITS`, JSON do setor ajustado); as alas da escola ficam como estão. A ponte da Elizabeth St continua elevada.

## Alternativas consideradas
- Descartar os prédios: a ponte é real e some da paisagem.
- Regra genérica em tempo de execução para todo `layer>=1`: muitos são telhados e coberturas já tratados à parte; arriscado. Uma varredura achou só estes dois sobre ruas com nome.

## Impactos e riscos
Só dois prédios mudam. Não há custo de FPS. O importador reproduz os dois ajustes (não rodei o importador completo: depende do download do OSM).

## Resultado
Dois ajustes de dados, a saída do recuo e a face de baixo, `tests/bridge-buildings.test.js` (a planta cruza a rua e o vão livre é de pelo menos 5 m e 6 m). Em captura no jogo (software, lenta) o prédio da Mount Pleasant aparece suspenso; a captura direta da rua por baixo não terminou de carregar no contêiner. **Fica de fora:** conferência visual do dono; outros prédios de `layer` ≥ 1 sobre vielas particulares.

## Notas posteriores
*(append-only)*
