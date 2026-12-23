# 0114 · Riverdale Park: o mirante da Broadview com o pôr do sol sobre o centro

- **Status:** implementada (aprovada pelo dono em 2026-12-22)
- **Data:** 2026-12-22
- **Área:** mapa-dados, render, transporte, performance
- **Depende de:** 0077 e 0109 (área destacada ligada pelo metrô), 0019 (skyline, estações, setores), 0043 (CN Tower fora da neblina, iluminação noturna), 0085 (`LAND_SPANS`), 0088 e 0089 (vitrines da Forest Hill Village, `select_street_shops.py`), 0095 e 0097 (bosques, quintais, quadras)
- **Afeta:** `src/sunset.js`, `src/riverdale-view.js`, `src/riverdale-park.js`, `tools/fetch_toronto_riverdale.py`, `tools/build_riverdale_view.py`, `tools/build_sunset_sky.py` (novos); `src/world.js`, `src/world-shadows.js`, `src/toronto-scene.js`, `src/toronto-skyline.js`, `src/toronto-ground.js`, `src/toronto-spans.js`, `src/toronto-street-art.js`, `src/ttc-network.js`, `src/metro.js`, `src/subway-travel.js`, `src/toronto-objectives.js`, `src/spawn-link.js`, `src/local-map.js`, `src/map-loader.js`, `tools/import_toronto_city.py`, `tools/toronto_corridor.py`, `tools/select_street_shops.py`, dados e modelos gerados
- **Specs lidas antes de começar:** INDEX, 0019, 0043, 0072, 0077, 0085, 0088, 0089, 0095, 0097, 0109, 0111, 0112

## Contexto
O dono pediu "a parte de Riverdale Park com aquela vista bonita que temos para o pôr do sol" e disse que "o ponto principal é essa vista". O link é do Street View na Broadview Ave (43,67085 N, 79,35426 W), olhando para sudoeste (222,6°): a encosta do parque, o vale do Don e o centro com a CN Tower. O jogo não tinha pôr do sol nem ciclo de dia e noite, e o mapa acabava 1,5 km a oeste dali.

## Decisão
- **Área:** 1,0 × 1,4 km, x 8200 a 9200 e z −3000 a −1600 (`RIVERDALE_BOX`, 35 setores): da Broadview Station e do começo da Danforth até perto da Gerrard, da rua a leste da Broadview até a borda oeste do vale. Uma faixa de cenário em volta. É destacada do resto do mapa e se chega de metrô: a Linha 2 ganha Sherbourne e Castle Frank (sem área construída, desativadas no mapa) e **Broadview**.
- **Relevo:** a grade HRDEM de 8 m já cobria o lugar; a encosta e o vale (27 m mais baixo) são os reais.
- **Pôr do sol só ali (`src/sunset.js`):** como ninguém anda de uma luz para a outra (chega-se de metrô), a área inteira tem a sua luz e o resto do jogo continua de dia. O sol fica baixo, a 237° (o pôr do sol de inverno em Toronto), logo à direita do centro visto do parque. Com o sol baixo as sombras ficam longas, a neblina fica quente e rala o bastante para ver o centro a 3 ou 4 km, e as janelas das torres e a luz da CN Tower acendem.
- **Céu pintado (`tools/build_sunset_sky.py`):** panorama 4096 × 1024 feito por código (ruído e rampas de cor), sem foto nenhuma. Um arquivo de ~140 KB, sem custo de shader no celular.
- **A vista além dos setores carregados (`src/riverdale-view.js`):** o jogo só constrói 260 m em volta da personagem. A copa do vale e de Cabbagetown (18 400 árvores) e 3 359 prédios baixos são dois desenhos só; quando um setor carrega, suas árvores e prédios distantes saem. As torres entre o vale e o mapa antigo entraram no skyline (402 prédios).
- **Parque (`src/riverdale-park.js`):** pista de corrida, campos, quadras de tênis, piscina e o rio Don sempre visíveis; bancos virados para a cidade, conforme o `direction` do OSM; nenhuma árvore estimada na encosta aberta em frente ao mirante. A passarela do parque e o Prince Edward Viaduct são pontes de verdade. Cercas impedem de andar na Don Valley Parkway e na ferrovia.
- **Comércio:** os 104 prédios com lojas da Broadview e da Danforth dentro da área usam o estilo da Forest Hill Village.
- **Descobertas:** Broadview Station e o mirante. `?spawn=riverdale-park` nasce no mirante, de frente para a vista.

## Alternativas consideradas
- Ciclo de dia e noite no jogo todo: mexe em todas as áreas aprovadas; o pedido é esta vista.
- Ligar a pé pela Bloor ou pela Gerrard: mais 1,5 km de cidade nova; fica para outro pedido.
- Céu em shader: nuvens em tempo real custam caro no celular. Foto do lugar: direito autoral.
- Aumentar a torre e o centro para impressionar: ficam no tamanho real.
- Buscar dados ou imagens do Google Maps: proibido pelo `AGENTS.md`. O Street View serviu só para olhar a composição.

## Impactos e riscos
- ESTIMADO: cores, posição das árvores de bosques, parques e quintais, cercas, raias da pista, janelas acesas, larguras das pontes.
- O sol a 237° é o do inverno, com árvores verdes: escolha de composição. No verão o sol se põe a noroeste, longe do centro.
- O inventário de árvores da cidade empilha no mesmo ponto as árvores sem posição conhecida; nesta área, três ou mais no mesmo ponto saem (havia uma pilha bem em frente ao mirante).
- FPS em celular real não medido (sem GPU aqui).

## Resultado
- Testes: 674 do jogo e 8 do importador passam; `tests/riverdale-park.test.js` (novo, 12) cobre a área, a estação, o mirante, a vista livre, a troca de luz na ida e na volta, o céu, a passarela, as cercas e as lojas. Build e `check-pages-dist` aprovados.
- Nada mudou no que já existia: os landmarks e os prédios do skyline de antes são idênticos; 9 setores de borda só ganharam itens.
- No mirante, qualidade alta: ~670 desenhos e 2,2 milhões de triângulos. A mata e os prédios distantes são dois desenhos.
- Os gramados desta área seguem o terreno e não sobem no tabuleiro das pontes (`drapeOnGround(..., {land})`); antes cobriam a cabeceira da passarela.
- Conferido em imagens no computador e em tela de celular (390 × 844), sem GPU. **Falta:** o FPS em celular real.

## Notas posteriores
*(append-only)*
- 0119 (2026-12-23): a área ficou ligada ao centro a pé e a luz do pôr do sol agora entra em rampa de 500 m.

- 2026-12-23, [0122](0122-ceu-da-cidade.md): o céu da cidade passa a existir fora desta área; o domo do pôr do sol continua sendo desenhado por cima dele. A PR 127 (0119) troca `transparent: true` por `CustomBlending` no domo, senão ele pinta por cima dos prédios.
