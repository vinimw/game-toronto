# 0097 · Sherwood Park, Mount Pleasant Rd ao norte da Eglinton e quintais com árvores

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, performance
- **Depende de:** 0077 (`MIDTOWN_BOXES`, relevo da Midtown), 0078 rev. 2 (árvores estimadas em parques pequenos), 0089 (arquivos mesclados por baixo, `PLAY_BOXES`), 0095 (matas das ravinas, `corridor-woods.js`), 0096 (Eglinton Ave E até a Bayview)
- **Afeta:** `tools/fetch_toronto_sherwood.py` (novo), `tools/data/toronto-sherwood*.gz` (novos), `tools/import_toronto_city.py` (`sherwood_keep`, `sports`, árvores de quintal), `tools/toronto_corridor.py` (`SHERWOOD_BOX`, `OPEN_PARKS`, `YARD_BOXES`, `SPORTS_BOXES`, `estimate_yard_trees`, `sports_kind`), `tools/select_street_shops.py` (lista de arquivos mesclados), `tools/extend_terrain_midtown.py` (rodado com `--north 43.7215`), `public/data/toronto-terrain.json`, `public/data/toronto-city.osm.json`, `public/data/toronto-overview.json`, `public/data/toronto-context/*`, `src/corridor-sports.js` (novo), `src/toronto-corridor.js`, `tests/corridor-sports.test.js`; rev. 1: `src/sherwood-dressing.js` (novo), `src/toronto-corridor.js` (`woodFloor`)
- **Specs lidas antes de começar:** INDEX, 0077, 0078, 0085, 0089, 0095, 0096

## Contexto
O dono pediu para deixar mais realista a parte do mapa em volta da Sake Bar Kushi (Eglinton Ave W) e o Sherwood Park, "que fica perto", usando o Street View como referência de olhar. Ao medir, o Sherwood Park (43.7168 N, −79.3864 E) fica **fora do mapa**: o relevo e os arquivos de OSM terminavam em 43.7135 N, e acima disso só existia cenário plano de contexto. Em volta da Kushi, as quadras de casas tinham telhados sobre gramado nu (o inventário de árvores da prefeitura só lista árvores de rua).

## Decisão
- **Mapa até 43.7215 N:** o relevo ganha mais 633 linhas ao norte (mesmo HRDEM, mesma grade de 8 m, `extend_terrain_midtown.py --north 43.7215`). Novo arquivo de OSM e de árvores de rua (`fetch_toronto_sherwood.py`, 43.7135–43.7215 N, de −79.3990 a −79.3740) mesclado por baixo de tudo (`sherwood_keep`: só o que passa de 43.7135 N). `SHERWOOD_BOX` (x 5371–7328, z −7703 a −6807) entra em `PLAY_BOXES` e `MIDTOWN_BOXES`; travessias numeradas à parte (−93000). Sai jogável: Mount Pleasant Rd ao norte da Eglinton, Sherwood Park, Blythwood Ravine Park, as ruas de casas e a borda do Sunnybrook.
- **Parque com campos e piscinas no chão (`src/corridor-sports.js`):** o importador guarda em cada setor da caixa a lista `sports` (campos `leisure=pitch`, playgrounds, splash pad e piscinas). O jogo as desenha como decalques planos: diamante de beisebol com terra, linhas de falta e bases (home plate = canto do contorno mais perto de um ângulo reto), campo de futebol com linhas, quadras de tênis/basquete/bowls, areia do playground, splash pad azul-claro e piscinas azuis com borda branca. Cores ESTIMADAS do tipo de campo; nenhuma foto usada.
- **Árvores esparsas nos gramados do Sherwood Park e do Blythwood Ravine Park (`OPEN_PARKS`):** parques grandes ficavam de fora da regra da 0078 (máximo de 10 000 m²). Esses dois ganham uma grade de 15 m com 30–34% de ocupação, fora de trilhas, campos, prédios, piscinas e matas (as matas têm suas árvores, 0095).
- **Árvores de quintal (`estimate_yard_trees`, `YARD_BOXES`):** nos blocos `landuse=residential` da caixa do Sherwood e da faixa da Sake Bar Kushi (x 4430–5010, z −6120 a −5700); a caixa do Sherwood vai de z −7703 a −6120, o que inclui o ponto de câmera do link do Street View (5663 E · 6703 N, olhando ao norte): grade de 13 m alinhada ao mundo, 42% de ocupação, a 6 m do eixo das ruas, 3,6 m dos prédios, fora de piscinas, canteiros e matas. ESTIMADAS (o OSM e a prefeitura não mapeiam árvores de quintal).

### Revisão 1 · Entrada do Sherwood Park, caminho do Keewatin Park e o chão das matas
O dono conferiu a PR no jogo e no Street View e pediu: o caminho do ponto da câmera (43.7127351, −79.394747, Keewatin Park) igual ao real, a entrada do Sherwood Park (43.7155081, −79.3903301) e as sombras das árvores, que apareciam em blocos serrilhados no vídeo dele.
- **Sombras:** os blocos escuros com borda reta e degraus eram o chão das matas (`woodFloor`, 0095): um polígono plano e escuro em outra malha, a poucos milímetros do gramado, que no relevo inclinado das ravinas serrilhava. Agora o chão da mata vai na mesma malha do gramado texturizado (`lawn`), só um pouco mais escuro (0x5f7c45), na altura `WOOD_Y` da 0099.
- **Entrada (`src/sherwood-dressing.js`):** no fim da Sherwood Ave, duas pistas de serviço com dois pares de pilares de pedra com faixa de tijolo e tampo claro, muretas baixas de pedra e um canteiro com meio-fio e flores entre as pistas, com um poste preto. Medidas e cores ESTIMADAS do Street View; nada copiado.
- **Caminho do Keewatin Park:** as calçadas `105781344` e `105781355` ganham faixa de concreto de 3 m com borda de tijolo e faixas de tijolo cruzando a cada 5 m; ao longo da principal, jardineiras de concreto com arbustos, bancos e postes pretos, alternando os lados. Peças sólidas com obstáculos de colisão.
- Main (PRs 94, 96, 97 e outras) mesclada na branch; dados do mapa regerados em cima dela (1 049 setores jogáveis, 1 243 no total).

### Revisão 2 · Banco da trilha, playground e Keewatin Park mais detalhado
O dono pediu um banco virado para o gramado na trilha (6162 L · 7140 N), um playground para crianças ao lado da piscina infantil (6265 L · 7246 N) e gráficos melhores no Keewatin Park (5657 L · 6722 N), "mais como a foto" (arbustos densos, bancos de metal, tijolo texturizado, pilares com grade de ferro, árvores).
- **`src/sherwood-dressing.js` reescrito** (por coordenada, não por setor): arbustos em aglomerados de blobs com flores no lugar das esferas lisas; postes de ferro fundido com lanterna; bancos de parque com ripas, braços e laterais fundidas; concreto com juntas, borda de tijolo em tons variados e faixas cruzadas (sem borda perto de outras calçadas, para não desalinhar nos cruzamentos); jardineiras com arbustos densos; pilares de tijolo com grade de ferro na boca da rua.
- **Banco da trilha:** perto de (6169, −7141), ao lado da calçada `34387893`, virado para o gramado.
- **Playground:** em (6228, −7236), no gramado à frente de quem chega pela trilha, com a água atrás: piso de cavacos, meio-fio, estrutura com escorregador, escada e parede de escalada, balanços, brinquedos de mola, caixa de areia e banco. As árvores estimadas ficam fora da área (`treeFree`).
- **Mais árvores no Keewatin Park:** o gramado `122480059` entra como parque aberto (`OPEN_GRASS`) com árvores estimadas mais densas.
- Main (PR 98, spec 0102) mesclada; os dados foram regerados pelo importador. O serial dos cruzamentos do Sherwood passou a −94000 (o −93000 ficou com o sul da Bloor).
- **Praça do Keewatin (ajuste):** a grade dos portões agora corre de cada pilar para fora (barras e trilhos no mesmo eixo, sem peças soltas no ar); as jardineiras começam mais longe dos pilares; a borda de tijolo e as faixas cruzadas param rente à borda da calçada que cruza, e a calçada secundária termina na borda da principal (sem lajes sobrepostas com tons diferentes).
- Alternativa descartada: modelo GLB por brinquedo; a geometria procedural é leve e fica em um só grupo.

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

Links de teste (revisão 2: `?spawn=6162,-7140,0` banco, `?spawn=6265,-7246,0` playground, `?spawn=5657,-6722,0` Keewatin): `?spawn=5900,-7110,0` (Sherwood Ave, ruas de casas), `?spawn=6190,-7160,0` (Sherwood Park), `?spawn=4677,-5840,0` (Sake Bar Kushi, quintais com árvores), `?spawn=5663,-6720,0` (ponto da câmera do Street View, olhando ao norte), `?spawn=5659,-6745,0` (caminho do Keewatin Park), `?spawn=6016,-7027,90` (entrada do Sherwood Park).

## Notas posteriores
*(append-only)*
