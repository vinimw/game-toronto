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
- 2026-12-19 — **Revisão 1** (pedido do usuário: "ainda no the parker apresenta alguns defeitos", vista de Broadway a oeste):
  - *Problemas*: (1) a face de Broadway da ala oeste do pódio não era desenhada — o teste "parede sobre a da torre" só olhava a reta, e essa face continua a reta da torre além da esquina; ficava um vão aberto; (2) as fachadas eram molduras abertas sem miolo: em ângulo rasante via-se o verso das outras faces (torre "oca"); (3) faixas e frisos passavam 30 cm da esquina e deixavam a quina vazada; (4) um nó colinear do OSM partia a face de Broadway, com uma pilastra de canto no meio; (5) os guarda-corpos de vidro claros pareciam vidro faltando; (6) o gradil do café era uma placa preta maciça.
  - *Correções* (`tools/landmarks/the-parker.mjs`): face só é omitida se estiver sobre a parede da torre **e** dentro do seu comprimento; miolo opaco escuro (`core`) 20 cm atrás do vidro na torre e no pódio; postes de canto de pré-moldado (0,95 m) em todas as quinas, faixas no comprimento exato da parede; vértices quase colineares removidos; guarda-corpo mais escuro (0x50626a, opacidade .72); gradil de postes e barra.
  - *Resultado*: `the-parker-near` 15,6 mil triângulos / 777 KB (orçamento do teste < 900 KB). `npm test` 415/415, builds normal e Pages + `check-pages-dist` OK. Medido após a revisão (dev, 165 Hz): esquina Redpath/Broadway p95 6,5 ms / 202 draw calls / 1,16 M triângulos; Broadway a oeste p95 6,7 ms / 210 / 1,46 M (a contagem de draw calls subiu em relação à primeira medição, de outra orientação de câmera; o modelo ganhou só 1 material). O "muro solto" visto de dentro do quarteirão a oeste é o Manhattan Towers (OSM 56495096), prédio vizinho, não a Parker.

- 2026-12-19 — **Revisão 2** (usuário: "essa parque nao é nessa esquina, nessa esquina hj tem um predio, tem um parque na regiao da segunda foto. inclusive quero deixar toda essa regiao bem completo e realista em relacao a mapa e predios e parques."). **Substitui** a parte "parque de 100 Broadway Ave" da Decisão:
  - **Esquina NE de Redpath & Broadway:** o OSM mapeia ali o Dawn Redwood Park (way 1555870758, planejado pela City), mas o dono do jogo relata que hoje há um prédio. O landmark `broadway-park` e seu GLB foram removidos. `MIDTOWN_OWNER` (em `tools/toronto_corridor.py`) desenha essa área como a base de vidro de 4 andares do 223 Redpath Ave (mesma altura da parte OSM 1556452445). A altura é estimada; a fonte é a observação do dono (2026-12), não o OSM.
  - **Parque de The Parker = Redpath Avenue Parkette** (OSM 115224384, 130 Erskine Ave), na ponta norte de Redpath: um novo landmark caminhável, `redpath-parkette`, com `keepGround` (o gramado e os caminhos continuam nos setores). O modelo (`buildRedpathParkette`, 1 230 triângulos / 57 KB) adiciona:
    - o playground: piso emborrachado sobre o way OSM 105782064 e uma estrutura original no nó 9102642276 (deck, telhado, escorregador, parede de escalada) — design estimado;
    - dois bancos voltados para ele;
    - postes de luz ao longo dos caminhos mapeados.
    
    Colisão: só a estrutura do playground. Âncoras `pending`: `redpath-parkette:entrance` (pela Erskine), `:playground` e `:lawn`.
  - **Região mais completa (só Midtown, 57 setores):**
    - footways e pedestrian sem `surface` passam a ser desenhados como pavimentados (antes ficavam invisíveis nos parques);
    - árvores estimadas nos parques pequenos de Midtown (300–10 000 m², `PARK_TREES`): grade de 7 m com jitter, longe dos caminhos, playgrounds, prédios e dos gramados abertos vistos na imagem aérea. Densidade 0,55 nos parques em geral e 0,95 no parkette (35 árvores). Nem o OSM nem o inventário de árvores de rua da City têm árvores de parque, por isso são estimativa.
    
    Setores fora de Midtown não mudaram.
  - **Mapa e texto:** sai o rótulo "100 Broadway Park"; o parkette usa o nome OSM. O texto de chegada da descoberta passa a apontar o parkette ao norte por Redpath.
  - **Validação:** `npm test` 416/416, unittest do importador OK, `npm run build` e build Pages + `check-pages-dist` OK. No parkette: 165 FPS, 170 draw calls, 1,12 M triângulos.
  - **Limitações:** a forma do prédio da esquina é o polígono do antigo parque, com a altura estimada. As posições das árvores e o design do playground são ilustrativos. A terra de construção 1422572229 em volta do 223 Redpath continua como no OSM.
- 2026-12-19 — **Revisão 3**. Pedido do usuário: "o pedestre deve conseguir ir de dois jeito ali, pela entrada do predio e também seguindo reto. no caso se vc ver tem uns pedåços sobrando e nao faz a linha de curva para o sentido de entrar no predio" (entrada de carros do 177 Redpath Ave, em (5754,-6394)).
  - **O que estava errado:** a calçada da Redpath (OSM 1179807418) já era contínua sobre a entrada de carros. O caminho de entrada do prédio (OSM 205572912) termina, no OSM, no nó da entrada de carros, ~5 m antes da calçada, e por isso ficava um toco solto no meio da entrada.
  - **Correção:** nova regra do importador, só em Midtown (`driveway_link` em `tools/toronto_corridor.py`). Um caminho de pedestre que termina solto sobre uma via `service`, a até 9 m de uma calçada (`footway=sidewalk`), continua até ela por uma curva quadrática:
    - a curva é tangente ao caminho e tem o ponto de controle no fim dele;
    - ela é desenhada sobre o asfalto da entrada, como os caminhos pavimentados.
    
    A regra atingiu 5 caminhos em Midtown (128248025, 205572912, 205575720, 215344574, 228545661). A geometria do OSM não muda, só o desenho; mudaram 7 setores de Midtown e o overview.
  - **Teste novo:** o caminho chega à calçada, curva sem quinas (menos de 35° entre segmentos), e nenhuma árvore ou prédio fica no caminho nem na calçada além da entrada de carros.
  - **Validação:** `npm test` 417/417, unittest do importador, os dois builds e `check-pages-dist` OK.
- 2026-12-19 — **Revisão 4**. Pedido do usuário: a esquina de Redpath & Roehampton, com 7 prints, incluindo um Street View de 2026. Pontos: a obra ("um predio em contrucao… colocar um guincho e algumas partes de predio endo contruidas, bem real"), o estacionamento, as artes na frente do 150 Redpath, a passagem estreita, a segunda passagem que não existe e a esquina como no Maps.
  - **Obra:** novo landmark `redpath-roehampton` (outline `landuse=construction` 1422571402, `keepGround`, sólido). Modelo `tools/landmarks/redpath-roehampton.mjs` (near: 13 361 triângulos / 668 KB; far: 76 triângulos / 9 KB), layout compartilhado em `src/redpath-roehampton.js`. Itens:
    - tapume de 2,75 m com faixa azul e portão de tela na Roehampton;
    - torre de 32 × 20 m com núcleo de concreto, 5 andares fechados com vidro, 4 lajes abertas e 3 andares de estrutura com telas de proteção, fôrmas e arranques de ferragem no topo;
    - guindaste de torre de 58 m com lança de 46 m, contralança e contrapesos, cabine, carrinho e carga de vergalhões no gancho;
    - escritório de obra em dois contêineres, banheiro químico e pilhas de material.
    
    O far mostra o guindaste e a torre de longe. Tamanhos e desenho são estimativa ilustrativa.
  - **Frente do 150 Redpath:** a observação do Street View (só olhado, não copiado): praça sob as alas leste, canteiros, mural e esculturas. As partes 1024100993 e 1024100994 passam a começar a 7 m (`min_height`; a 1024100994 já tinha `building:min_level=4` no OSM), e o térreo fica aberto. O modelo adiciona:
    - colunas, forro sob as alas e piso da praça até a calçada;
    - dois canteiros com arbustos;
    - um mural de faixas coloridas;
    - duas esculturas originais "no espírito" do que existe ali, não réplicas: uma figura amarela alta sobre quatro pernas e uma criatura branca com espinhos coloridos.
  - **Esquina NE (177 Redpath, em frente ao Acadian Court):** piso pavimentado, canteiro de terra com borda de granito na curva da calçada, degraus-assento de pedra em L e duas árvores.
  - **Correções do dono, com conferência na imagem aérea** (`MIDTOWN_EDITS` em `tools/toronto_corridor.py`, aplicado ao OSM mesclado):
    - removida a segunda rampa para a garagem do Minto Roehampton (122453292, traço Bing de 2011 paralelo à 1571502618);
    - a passagem a oeste do 150 Redpath (208293365) agora segue até o estacionamento dos fundos, com uma faixa e 3,2 m;
    - novo estacionamento (way sintética −78001) no gramado entre essa passagem, o Radley e as lojas.
  - **Colisão:** tapume, colunas, canteiros, esculturas, degraus e árvores da esquina. **Âncoras `pending`:** `redpath-roehampton:site-gate`, `:150-redpath-plaza` e `:177-redpath-corner`, todas fora de qualquer obstáculo.
  - **Testes:** novo `tests/redpath-roehampton.test.js` (4 testes); o teste do importador foi atualizado.
  - **Validação:** `npm test` 421/421, unittest do importador, os dois builds e `check-pages-dist` OK. Na esquina: 165 FPS, 185 draw calls, 1,31 M triângulos.
  - **Limitações:** o projeto real da obra (altura, forma, guindaste) não está em dado aberto. As esculturas e o mural são substitutos originais. O estacionamento não tem faixas pintadas.
- 2026-12-19 — **Revisão 5**. Retorno do usuário sobre a revisão 4, com 6 prints: "aqui tem umas arvores coisa que nem no real"; a frente do 150 Redpath ainda parecia "desenho mal feito e quadriculado"; "estacionamento: nada foi feito… colocar uns carros estacionados… fazer marcacao de vagas"; "arvores da esquina estao ainda com versao nao 3d"; "essa outra que aparece tudo marrom estava em obra mas hj é um predio e ja esta feito".
  - **Árvores da obra:** as árvores do inventário municipal que ficavam na linha do tapume (até 2,5 m do outline 1422571402 ou dentro dele) saíram, porque foram removidas com a obra (`MIDTOWN_EDITS['clear_trees']`, aplicado em `corridor_layer`).
  - **Árvores 3D:** as duas árvores da esquina do 177 Redpath deixaram o modelo do landmark e viraram árvores estimadas da camada de setores (`MIDTOWN_EDITS['trees']`), desenhadas com as árvores 3D do jogo.
  - **Gramado ao sul do Radley:** o satélite (só olhado) mostra gramado com árvores grandes ali, não asfalto. O polígono −78001 foi refeito: agora vai do pátio atrás do 150 Redpath até os prédios da Eglinton e o estacionamento 122453377. O gramado voltou e ganhou 4 árvores estimadas.
  - **Vagas e carros:** `parkingLayout()` em `src/redpath-roehampton.js` define 3 fileiras de vagas perpendiculares ao corredor 208295496: uma no pátio e duas no estacionamento da Eglinton.
    - As faixas brancas estão no GLB do landmark.
    - Os carros estacionados (cerca de 70% das vagas) usam as formas de carro do jogo (`parkedCarGroup` em `src/toronto-traffic.js`, uma instância por forma). São montados quando o modelo near carrega e são sólidos.
  - **Frente do 150 Redpath:** o mural virou uma composição original: fundo azul com quatro faixas onduladas e três discos, em vez da grade de quadrados. As esculturas ficaram mais lisas, com pernas articuladas e afinadas, juntas, pescoço e cabeça na figura amarela, e mais espinhos, pernas e olhos na criatura branca. As duas estão sobre pedestais de pedra. Seguem sendo substitutas originais.
  - **Untitled Toronto:** o polígono `landuse=construction` 1422572229 em volta do The Corner on Broadway saiu e virou o Untitled Toronto, concluído. São duas torres de 37 e 26 andares sobre um pódio de 7 andares, conforme a UrbanToronto (ago. 2025). O desenho fica em −78002/−78003/−78004.
    - A posição exata das torres não está em dado aberto. As torres foram estimadas dentro do lote, afastadas 3 m do The Corner on Broadway e dos corredores do estacionamento vizinho.
    - O Street View mais recente ali é de 2024 e ainda mostra a obra.
  - **Modelo:** near com 19 381 triângulos / 841 KB; far sem mudança.
  - **Testes:** novo teste "revisão 5" em `tests/redpath-roehampton.test.js` e orçamento do near ajustado para 900 KB. `npm test` 422/422, unittest do importador, os dois builds e `check-pages-dist` passaram.
  - **Limitações:** o desenho das vagas e a escolha dos carros são ilustrativos. As fachadas do Untitled usam o vidro genérico de condomínio do jogo, sem o pódio preto nem as varandas onduladas.
- 2026-12-19 — **Revisão 6**. Pedido do usuário, com 4 prints: "preciso de ajustes de modo geral da calçada com rua, tem que ser faixa de pedestre e nao algo que vai continuo"; na segunda e na terceira imagem "devem ser predios ou casas colados, nao tem esse buraco que da para chegar no estacionamento"; a passagem da última imagem é a única que existe.
  - **Faixas de pedestre (geral, Midtown):** `midtown_crossings` em `tools/toronto_corridor.py`, aplicado depois das edições do dono. Dois casos:
    - Um calçadão ou calçada que cruza uma via de carros sem travessia mapeada a menos de 7 m é cortado nas bordas da via e o trecho sobre o asfalto vira travessia marcada (ladder).
    - Um calçadão que o OSM termina no meio da rua, no nó da própria rua (era o toco do print 1, na rua perto do Broadway), segue até o outro lado como faixa. Só vale em ruas residenciais, terciárias, secundárias, primárias ou não classificadas.
    - Resultado: 13 faixas novas. As travessias já mapeadas ficam como estão.
  - **Segunda imagem** (5673,−6274): o laço de serviço 167925771 era um traço do Bing e o satélite mostra gramado e árvores ali. Removido; o gramado voltou.
  - **Terceira imagem** (5731,−6220): saíram a passagem de pedestres 798778855, que ia do estacionamento da Eglinton, ao longo do 60185759, até a Eglinton, e a ligação de asfalto entre o pátio de trás do 150 Redpath e esse estacionamento: o corredor 208295496 agora termina no pátio (4 nós), e o pátio não toca mais o estacionamento. Estacionamento da Eglinton e pátio ficam separados.
  - **Mantida:** a passagem da última imagem (oeste do Montgomery Place, extremo do corredor 208295496).
  - **Limitações:** o OSM não tem parede entre o pátio e o estacionamento, e os muros do OSM (`barrier=wall`) não são desenhados em Midtown. O fechamento é feito só por retirar os caminhos e o asfalto, sem inventar prédio. Na terceira imagem ainda sobra um beiral claro (calçamento) colado ao 60185759.
  - **Validação:** novo teste de revisão 6 em `tests/redpath-roehampton.test.js`; `npm test` 423/423, unittest do importador, os dois builds e `check-pages-dist` OK. Conferido no jogo: faixa na rua do print 1; laço da gramado removido.
- 2026-12-19 — **Revisão 7**. Pedido do usuário: "o predio afundou nessa regiao" (print em 5622, −6446, com um prédio de tijolo cujo pé some no gramado e a rua descendo).
  - **Causa:** o HRDEM (lidar de 2016–18) pegou uma escavação aberta a oeste da Redpath (x 5575–5635, z −6434 a −6385), com 13 m de fundo contra a rua. O prédio 1426291554 e as ruas em volta foram assentados no buraco (o piso do prédio usa a mediana do perímetro quando o declive passa de 4 m).
  - **Correção:** `GROUND_FILLS` e `fillPits` em `src/toronto-ground.js` elevam os vértices do buraco até um plano inclinado, ligado ao terreno de fora (50,6 m em x 5580, descendo 2,6 cm por metro para leste). Só sobem vértices; fora da caixa nada muda. Roda antes de `regradeStreets`, então as ruas seguem o terreno novo.
  - **Validação:** conferido no jogo, com o prédio e as ruas no nível da rua. Novo teste em `tests/redpath-roehampton.test.js`; `npm test` 424/424, unittest do importador, os dois builds e `check-pages-dist` OK.
  - **Limitações:** o plano é estimado. O trecho ao sul (z −6382 a −6350) tinha uma depressão rasa de uns 3 m, que também foi nivelada. Se outras escavações do lidar aparecerem, entram em `GROUND_FILLS`.

- 2026-12-19 — A V13 (spec 0079) reaproveita `src/the-parker.js` (`edges`) e liga o Line 5 Condos, em 117 Broadway Ave, a The Parker por caminhos a pé; nenhuma decisão desta spec muda.

- 2026-12-19 — [0080](0080-eglinton-west-v13-1.md): as âncoras de The Parker e da obra de Redpath & Roehampton também servem aos links de teste `?spawn=`; `edges()` daqui não é usada para plantas com reentrâncias (ver 0080).
- 2026-12-20: spec 0085 (revisão 1) usa `GROUND_FILLS` para a escavação de 77 Clarendon Ave e generaliza a ideia do parque vestido (`src/park-dressing.js`: quadras, alambrados, muros, canteiros, árvores estimadas); o Redpath Avenue Parkette não muda.
