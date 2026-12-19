# 0078 · The Parker e o parque de 100 Broadway Ave (Toronto V12)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-19
- **Área:** landmark, render, colisão, mapa-dados, ui, performance
- **Depende de:** 0043 (pipeline de landmarks: quadro, modelos near/far, colisão pela planta, mapa), 0077 (Midtown, metrô em Eglinton, revisão 1 com fachadas e piso)
- **Afeta:** `tools/toronto_corridor.py` (`LANDMARKS`), `tools/import_toronto_city.py`, `tools/landmarks/` (gerador novo), `public/data/toronto-landmarks.json`, `public/data/toronto-context/*` (setores do Midtown), `public/assets/landmarks/*`, `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `src/local-map.js`, `src/the-parker.js` (novo)
- **Specs lidas antes de começar:** INDEX, 0043, 0077

## Contexto
Task V12 do board (issue #47): tornar The Parker reconhecível (de longe, da rua e do parque), com o parque vizinho, caminho natural desde a chegada do metrô em Eglinton, id estável, marcador no mapa e pontos de interação/parada seguros para memórias futuras (sem conteúdo inventado, sem interiores).

## Identificação (fontes)
- **Prédio**: The Parker, 200 Redpath Ave (esquina sudoeste de Redpath Ave e Broadway Ave), torre de aluguel da Fitzrovia, projeto Graziani + Corazza; 349 unidades; 39 andares e cobertura de equipamentos a 123,13 m (UrbanToronto 2022; a matéria de 2021 dizia 37, número também mapeado no OSM). Fachada de alto contraste de pré-moldado claro e vidro, caixilhos de alumínio preto e spandrels envidraçados; pódio baixo com recuos mínimos; café/bar 10 DEAN no térreo; academia de dois andares e piscina na cobertura (UrbanToronto 2021/2022). OSM: contorno 1024709999 (`name=The Parker`), partes 1024709997 (pódio, 2 níveis), 1024709998 (torre, 37 níveis, 115 m) e 1024709996 (coroa 115–123 m).
- **Referência visual** (só para conferir; nada de imagem do Google entra no jogo): Street View 2024/2026 — grade de pré-moldado creme com pilastras verticais e faixas a cada andar, janelas com caixilho preto, varandas embutidas com guarda-corpo de vidro em algumas baias; térreo de pé-direito duplo com vitrines de caixilho preto; entrada "200" na fachada de Redpath; o café e as mesas na esquina, voltados para Broadway.
- **Parque**: o parque novo da Prefeitura em **100 Broadway Ave**, 746 m², no lado norte do cruzamento Redpath/Broadway (esquina nordeste, em frente à The Parker). OSM: 1555870758, `leisure=park`, `name=Dawn Redwood Park`, operador City of Toronto. O conceito oficial (relatório da consulta, maio de 2021) inclui árvores novas, bancos-muro esculturais ao longo de canteiros em montículo, área de brincar com água, "seating pebbles", bicicletário, praça pavimentada e iluminação de balizadores e postes. **Ambiguidade**: o projeto final construído não foi encontrado; o layout interno do jogo segue o conceito de 2021 dentro do contorno do OSM e é ilustrativo. O nome do OSM ("Dawn Redwood Park", sequoia-da-madrugada) não foi confirmado em fonte da Prefeitura; o jogo usa o nome do OSM e o endereço.
- Os outros parques próximos (60 Broadway Avenue Park, 130 m a oeste; Redpath Avenue Parkette, 220 m ao norte) ficam como estão (gramado do OSM).

## Decisão
1. **Dois landmarks no pipeline da 0043** (`LANDMARKS`): `the-parker` (contorno + partes) e `broadway-park` (o contorno do parque, `walkable`: o contorno não vira parede). O importador os tira dos setores (como a CN Tower) e grava em `toronto-landmarks.json`.
2. **Modelos gerados** (`tools/landmarks/the-parker.mjs`), geometria original, sem textura:
   - `the-parker-near`: pódio de pré-moldado com vitrines de pé-direito duplo e caixilho preto, marquise e entrada "200" em Redpath, terraço do café na esquina; torre com a grade creme (pilastras e faixas por andar), vidro escuro, montantes pretos, varandas embutidas com guarda-corpo de vidro (padrão determinístico); coroa com a academia envidraçada e o parapeito da piscina. Proporções das partes do OSM (115 m + coroa a 123 m).
   - `the-parker-far`: os mesmos volumes, só cor (visível de longe, carregado uma vez).
   - `broadway-park-near`: praça pavimentada, dois canteiros em montículo com bancos-muro curvos, área de água (piso com bicos), "pebbles" de sentar, bicicletário, árvores (sequoias-da-madrugada estilizadas e copas largas), balizadores e postes de luz — sobre o chão real (HRDEM).
3. **Colisão**: a planta da The Parker é sólida (0043). No parque, só os bancos-muro, os canteiros e as árvores são obstáculos, com a mesma geometria do gerador (`src/the-parker.js`, compartilhado).
4. **Âncoras** (`src/the-parker.js`, `PARKER_ANCHORS`): ids estáveis `the-parker:lobby` (porta de Redpath), `the-parker:cafe-corner`, `the-parker:broadway-view` (vista do prédio do outro lado de Broadway), `broadway-park:plaza` e `broadway-park:seat-wall`; cada uma com posição, direção e `content: 'pending'` (memórias dependem do conteúdo do dono). Pontos de parada verificados: fora de obstáculos e ligados às ruas/calçadas.
5. **Mapa e descoberta**: o contorno e o rótulo saem pelo desenho de landmarks do mapa; descoberta "Get to The Parker" na porta de Redpath (como a CN Tower). A legenda passa a "Landmarks".

## Alternativas consideradas
- Fachada só com a textura `condo` da 0077 — rejeitada: genérica; o pedido é reconhecer este prédio (grade creme com caixilhos pretos).
- Desenhar o parque como gramado do OSM — rejeitada: o parque real é uma praça com canteiros, bancos e água, não um gramado.
- Construir o prédio em tempo de execução (como `toronto-buildings.js`) — rejeitada: o pipeline da 0043 já dá LOD near/far, colisão, mapa e frame estáveis.

## Impactos e riscos
- Tamanho: duas GLBs near (~centenas de KB) e uma far; um modelo de cada vez carrega por raio (near 700 m para o prédio, 400 m para o parque).
- Triângulos e draw calls: a grade é geometria (milhares de caixas mescladas por material → poucas draw calls); medir em Eglinton/Redpath.
- Setores do Midtown perdem o prédio e o gramado do parque (passam ao landmark); nada muda fora dali.

## Resultado
- **Dados**: `toronto_corridor.LANDMARKS` ganhou `the-parker` (contorno 1024709999 + as 3 partes) e `broadway-park` (1555870758, `walkable`: sem partes, sem parede). Reimportação: só o setor `toronto:28:-33` mudou (−1 prédio, −3 partes, −1 gramado), além de `toronto-landmarks.json`, `toronto-skyline.json` e o resumo do corredor.
- **Modelos** (`tools/landmarks/the-parker.mjs`, determinísticos): `the-parker-near` 14,5 mil triângulos / 717 KB (pódio de 9 m com vitrines de pé-direito duplo e caixilho preto; torre com pilastras e faixa por andar em pré-moldado creme, vidro escuro, montantes pretos, varandas embutidas com guarda-corpo de vidro; coroa com academia envidraçada e parapeito da piscina até 123 m; marquise e porta "200" em Redpath, canteiros de cascalho com árvores, terraço do café na esquina de Broadway; calçada de placas até 7 m da fachada); `the-parker-far` 65 triângulos / 6 KB; `broadway-park-near` 4,6 mil triângulos / 180 KB (praça de placas com borda, dois montículos plantados com bancos-muro curvos e tampo de madeira, área de água com 9 jatos, 5 "pebbles", bicicletário, 8 balizadores iluminados, 3 postes, 6 árvores — 3 sequoias-da-madrugada estilizadas).
- **Runtime**: `LANDMARK_MODELS` (Parker near até 700 m, far sempre; parque near até 400 m). `src/the-parker.js` compartilha frentes, layout do parque, obstáculos (montículos e troncos), a porta de descoberta e as âncoras com o gerador. Os pisos dos landmarks (`pavers`, `paver-border`, `water-pad`, `gravel`, `planting`) recebem `polygonOffset` −2: o terreno de obra do V11 (`dirt`, −1) os cobria em ângulos rasos. Descoberta "The Parker" na porta de Redpath (7 m). Mapa: contorno do parque em verde com o rótulo "100 Broadway Park"; a The Parker é nomeada pelo marcador da descoberta; a legenda virou "Landmarks". Hook de revisão `inspectLandmarkAnchors()`.
- **Âncoras** (`content: 'pending'`): `the-parker:lobby`, `the-parker:cafe-corner`, `the-parker:broadway-view`, `broadway-park:plaza`, `broadway-park:seat-wall`.
- **Testes**: `tests/the-parker.test.js` (6: identidade e partes, setores sem a torre e o gramado, LOD e orçamento, colisão, âncoras seguras e descoberta, caminho a pé desde Eglinton); `midtown.test.js` e o teste do importador atualizados (a Parker saiu dos setores genéricos; dois landmarks novos). `npm test` 415/415, unittest do importador OK, builds normal e Pages + `check-pages-dist` OK.
- **Benchmark** (dev, 165 Hz): parque p95 6,6 ms / 113 draw calls / 0,98 M triângulos; Broadway diante da Parker p95 6,7 ms / 159 / 1,14 M; Eglinton p95 7,1 ms / 145 / 1,50 M (V11: 6,2 ms / 146 / 1,50 M).
- **Limitações**: fachada é interpretação (larguras de baia, padrão das varandas e altura do pódio estimados); 39 vs 37 andares — a altura segue o OSM (115 m + coroa a 123 m), o ritmo de 2,95 m por andar dá ~36 andares visíveis acima do pódio; layout interno do parque ilustrativo (conceito de 2021, sem projeto final publicado); sem texto/sinalização "200", sem interiores; a água não anima. Novas GLBs exigem reiniciar o Vite (o manifesto de assets é gerado no start).
- **Checklist manual**: metrô até Eglinton e caminhar até a Parker; comparar a fachada de dois ângulos (Broadway e Redpath); explorar o parque e voltar; conferir o marcador no mapa, as colisões (montículos, árvores, torre) e o FPS no celular.

## Notas posteriores
