# 0130 · Prédios-ponte sobre ruas (Mount Pleasant Rd e Elizabeth St)

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render
- **Depende de:** 0043 (volumes elevados por `min_height`), 0078 (`MIDTOWN_EDITS`), 0097 (Mount Pleasant ao norte da Eglinton)
- **Afeta:** `tools/toronto_corridor.py`, `public/data/toronto-context/toronto_34_-13.json` e `toronto_31_-3.json`
- **Specs lidas antes de começar:** 0043, 0078, 0097, 0119

## Contexto
Na Mount Pleasant Rd (6815 m E · 2531 m N) um prédio de tijolos de dois andares atravessava a rua inteira e o asfalto terminava nele.

## Decisão
No OSM o prédio (way 1002170070) é `building=yes` com `layer=1` e sem altura: um prédio-ponte, e a rua continua por baixo. O mesmo acontece na Elizabeth St (way 1364392677, `layer=2`, entre os hospitais). Os dois ganham `min_height` (5 m e 6 m) e `height` (9 m e 11 m) em `BRIDGE_BUILDINGS`, aplicado junto das edições da spec 0078, e os JSON dos setores foram ajustados do mesmo jeito. O desenho e a colisão já respeitam `min_height` (spec 0043), então a rua fica livre e o prédio vira uma passarela fechada.

## Alternativas consideradas
- Descartar os prédios: a ponte é real e some da paisagem.
- Regra genérica em tempo de execução para todo `layer>=1`: muitos são telhados e coberturas já tratados à parte; arriscado. Uma varredura achou só estes dois sobre ruas com nome.

## Impactos e riscos
Só dois prédios mudam. Não há custo de FPS. O importador reproduz os dois ajustes (não rodei o importador completo: depende do download do OSM).

## Resultado
Dois ajustes de dados, `tests/bridge-buildings.test.js` (a planta cruza a rua e o vão livre é de pelo menos 5 m e 6 m). Em captura no jogo (software, lenta) o prédio da Mount Pleasant aparece suspenso; a captura direta da rua por baixo não terminou de carregar no contêiner. **Fica de fora:** conferência visual do dono; outros prédios de `layer` ≥ 1 sobre vielas particulares.

## Notas posteriores
*(append-only)*
