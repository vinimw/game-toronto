# 0097 · Sherwood Park, Mount Pleasant Rd ao norte da Eglinton e quintais com árvores

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, performance
- **Depende de:** 0077 (`MIDTOWN_BOXES`, relevo da Midtown), 0078 rev. 2 (árvores estimadas em parques pequenos), 0089 (arquivos mesclados por baixo, `PLAY_BOXES`), 0095 (matas das ravinas, `corridor-woods.js`), 0096 (Eglinton Ave E até a Bayview)
- **Afeta:** `tools/fetch_toronto_sherwood.py` (novo), `tools/data/toronto-sherwood*.gz` (novos), `tools/import_toronto_city.py` (`sherwood_keep`, `sports`, árvores de quintal), `tools/toronto_corridor.py` (`SHERWOOD_BOX`, `OPEN_PARKS`, `YARD_BOXES`, `SPORTS_BOXES`, `estimate_yard_trees`, `sports_kind`), `tools/select_street_shops.py` (lista de arquivos mesclados), `tools/extend_terrain_midtown.py` (rodado com `--north 43.7215`), `public/data/toronto-terrain.json`, `public/data/toronto-city.osm.json`, `public/data/toronto-overview.json`, `public/data/toronto-context/*`, `src/corridor-sports.js` (novo), `src/toronto-corridor.js`, `tests/corridor-sports.test.js`
- **Specs lidas antes de começar:** INDEX, 0077, 0078, 0085, 0089, 0095, 0096

## Contexto
O dono pediu para deixar mais realista a parte do mapa em volta da Sake Bar Kushi (Eglinton Ave W) e o Sherwood Park, "que fica perto", usando o Street View como referência de olhar. Ao medir, o Sherwood Park (43.7168 N, −79.3864 E) fica **fora do mapa**: o relevo e os arquivos de OSM terminavam em 43.7135 N, e acima disso só existia cenário plano de contexto. Em volta da Kushi, as quadras de casas tinham telhados sobre gramado nu (o inventário de árvores da prefeitura só lista árvores de rua).

## Decisão
- **Mapa até 43.7215 N:** o relevo ganha mais 633 linhas ao norte (mesmo HRDEM, mesma grade de 8 m, `extend_terrain_midtown.py --north 43.7215`). Novo arquivo de OSM e de árvores de rua (`fetch_toronto_sherwood.py`, 43.7135–43.7215 N, de −79.3990 a −79.3740) mesclado por baixo de tudo (`sherwood_keep`: só o que passa de 43.7135 N). `SHERWOOD_BOX` (x 5371–7328, z −7703 a −6807) entra em `PLAY_BOXES` e `MIDTOWN_BOXES`; travessias numeradas à parte (−93000). Sai jogável: Mount Pleasant Rd ao norte da Eglinton, Sherwood Park, Blythwood Ravine Park, as ruas de casas e a borda do Sunnybrook.
- **Parque com campos e piscinas no chão (`src/corridor-sports.js`):** o importador guarda em cada setor da caixa a lista `sports` (campos `leisure=pitch`, playgrounds, splash pad e piscinas). O jogo as desenha como decalques planos: diamante de beisebol com terra, linhas de falta e bases (home plate = canto do contorno mais perto de um ângulo reto), campo de futebol com linhas, quadras de tênis/basquete/bowls, areia do playground, splash pad azul-claro e piscinas azuis com borda branca. Cores ESTIMADAS do tipo de campo; nenhuma foto usada.
- **Árvores esparsas nos gramados do Sherwood Park e do Blythwood Ravine Park (`OPEN_PARKS`):** parques grandes ficavam de fora da regra da 0078 (máximo de 10 000 m²). Esses dois ganham uma grade de 15 m com 30–34% de ocupação, fora de trilhas, campos, prédios, piscinas e matas (as matas têm suas árvores, 0095).
- **Árvores de quintal (`estimate_yard_trees`, `YARD_BOXES`):** nos blocos `landuse=residential` da caixa do Sherwood e da faixa da Sake Bar Kushi (x 4430–5010, z −6120 a −5700); a caixa do Sherwood vai de z −7703 a −6120, o que inclui o ponto de câmera do link do Street View (5663 E · 6703 N, olhando ao norte): grade de 13 m alinhada ao mundo, 42% de ocupação, a 6 m do eixo das ruas, 3,6 m dos prédios, fora de piscinas, canteiros e matas. ESTIMADAS (o OSM e a prefeitura não mapeiam árvores de quintal).

## Alternativas consideradas
- Só ampliar o mapa e não desenhar campos: descartado; o parque ficaria um gramado liso com mata, sem o que o define (beisebol, splash pad, quadras).
- Um landmark de parque gerado em Node (como o Churchill Park, 0085): descartado; é um modelo por parque e o Sherwood Park cruza vários setores.
- Árvores de quintal no mapa todo: descartado; mudaria bairros já aprovados e o custo de renderização. Fica restrito às duas caixas e pode ser ampliado em `YARD_BOXES`.
- Lojas novas na Mount Pleasant ao norte da Eglinton: descartado nesta PR; só há dois prédios comerciais mapeados (Summerhill Market) e as janelas da Eglinton estão com outra tarefa (spec 0098).

## Impactos e riscos
- Tamanho: `toronto-terrain.json` +0,4 MB, mais cerca de 40 arquivos de setor.
- Desempenho: mais árvores nos setores das duas caixas (instanciadas; impostoras abaixo do High). Medir em dispositivo móvel real antes de ampliar.
- O importador leva cerca de 16 min neste contêiner.

## Validação
`npm test`; capturas no jogo no Sherwood Park e na Sake Bar Kushi antes e depois.

## Resultado
O Sherwood Park, o Blythwood Ravine Park e a Mount Pleasant Rd ao norte da Eglinton agora existem e são jogáveis: setores jogáveis 1 047 (eram 1 002), 1 241 no total (eram 1 195); o detalhe do minimapa (`toronto-map-detail.json`) foi regerado (1 033 setores). O parque tem a mata das ravinas (0095), gramados com árvores esparsas, a piscina infantil (splash pad), os campos e quadras no chão e as piscinas dos quintais; as quadras de casas em volta do parque e da Sake Bar Kushi têm árvores de quintal. `npm test`: 536 testes de JS passando (5 novos em `tests/corridor-sports.test.js`) e o importador reproduz os arquivos commitados.

Verificado em capturas no jogo (renderização por software do contêiner, 1–11 FPS, por isso sem medida de FPS): Sherwood Park de cima e do chão, ruas de casas ao norte e a Eglinton W na Sake Bar Kushi, antes e depois. **Fica de fora:** o diamante de beisebol aparece só em campos grandes o bastante e precisa de conferência visual do dono; lojas na Mount Pleasant (spec 0098 cuida das janelas da Eglinton); medida de FPS em celular real (AGENTS.md pede antes de ampliar).

Links de teste: `?spawn=5900,-7110,0` (Sherwood Ave, ruas de casas), `?spawn=6190,-7160,0` (Sherwood Park), `?spawn=4677,-5840,0` (Sake Bar Kushi, quintais com árvores), `?spawn=5663,-6720,0` (ponto da câmera do Street View, olhando ao norte).

## Notas posteriores
*(append-only)*
