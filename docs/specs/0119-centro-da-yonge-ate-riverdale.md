# 0119 · Centro de Toronto (Yonge, Dundas, Bloor) ligado ao Riverdale, com viagem de metrô

- **Status:** implementada (validação do dono e FPS em celular real pendentes)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render, transporte, performance, assets
- **Depende de:** 0019, 0077, 0083, 0088, 0089, 0102, 0109, 0111, 0112, 0114, 0115
- **Afeta:** 0114 (a luz do pôr do sol passa a entrar em rampa de 500 m, pois a área agora é alcançável a pé), 0102 (tráfego: faixas estreitas do viaduto), 0115 (tráfego), 0111 e 0112 (10 novas estações), 0089 (novas lojas); `tools/import_toronto_city.py`, `tools/toronto_corridor.py`, `tools/select_street_shops.py`, `tools/fetch_toronto_downtown_east.py`, `src/downtown-east.js`, `src/sunset.js`, `src/metro.js`, `src/subway-travel.js`, `src/toronto-objectives.js`, `src/local-map.js`, `src/spawn-link.js`, `src/toronto-traffic.js`
- **Specs lidas antes de começar:** 0019, 0043, 0072, 0077, 0083, 0088, 0089, 0102, 0109, 0111, 0112, 0114, 0115

## Contexto
O minimapa tinha um vazio entre a University Ave/Union e o Riverdale Park. O dono pediu preencher a área, bem parecida com a real (principalmente Dundas e Bloor), e habilitar viagem de metrô nas estações do diagrama da TTC.

## Decisão
- Dados OSM (ODbL) do quadro Bay St–Don Valley, Queen–Bloor/Rosedale, em `tools/data/` (prédios, ruas, calçadas, árvores e volumes da City 3D Massing, licença OGL). Nada do Google Maps.
- Duas caixas jogáveis (`DOWNTOWN_EAST_PLAY`) ligam o centro ao Riverdale a pé; as caixas de regras de chão começam em x=6600 para não mexer nos setores já aprovados. O importador ganhou o modo `'last'` (o arquivo novo só acrescenta chaves ausentes), que evita renumerar travessias de setores antigos.
- 10 estações com viagem: King, Queen, Dundas, College, Wellesley, Bloor–Yonge, Rosedale, Bay, Sherbourne e Castle Frank. Portais no modo `'strict'` (afastados 2,15 m das paredes, por causa do recuo de fachada). Rosedale usa a entrada da Crescent Rd (a da estação ficava sobre os trilhos). A entrada 34710079 de Wellesley foi removida (a 2 m da principal e presa no recuo).
- 94 lojas novas no estilo Forest Hill Village (Yonge, Dundas E, Bloor E, Church, Queen E etc.), no máximo 3 lojas por prédio (limite de 900 KB por modelo).
- Pôr do sol (0114): antes era um interruptor; agora é uma rampa de 500 m (`sunsetAmount`), e o parque e a vista constroem antes da luz mudar.
- Tráfego: `CAR_HALF` limita o deslocamento do carro nas 6 faixas estreitas do Viaduto Prince Edward.
- Fidelidade (revisão 1): `src/downtown-facades.js` varia as torres da área (vidro em 6 tons, condomínios, concreto pré-moldado, lajes), por tipo OSM e hash estável do id; o CF Toronto Eaton Centre (way 4321312) é concreto pré-moldado claro. `src/sankofa-billboards.js` põe até 14 painéis luminosos nas paredes que olham para a Sankofa Square (arte genérica, sem marcas, uma textura e 2 draw calls por setor). As regras de chão de Midtown (calçada e pátios pavimentados, sem gramado) passam a valer também em Bloor–Yonge/Yorkville leste (caixa 6000–6600 × −2400…−1700). O pôster redondo da TTC nos postes ganhou um segundo plano para a parte de trás não sair espelhada. A bússola mostrava "L"/"O": agora "E"/"W". Pontos de teste que caíam em prédios foram movidos (`yonge-bloor`, novo `yonge-dundas`).
- Revisão 3: o rio Don era desenhado na altura do chão, que sob o Viaduto Prince Edward é o tabuleiro: os triângulos da água sobre o tabuleiro são descartados (a mancha marrom já existia na main, mas ficava fora do jogo). O pôr do sol usa mistura própria no domo, para não cobrir a cidade com um véu rosado. O quarteirão comprido da Yonge ao norte da Queen é o próprio Eaton Centre, com galeria elevada sobre pilares: não há parede no térreo para vitrines.
- Revisão 2 (prints do dono; Queen ficou só com a entrada principal e Bay só com a da Bellair St, porque as outras abriam diante de parede lisa ou dentro de abrigo sólido): os portais de metrô só ficam em entradas reais. Antes, College, Bay, Sherbourne, Castle Frank e Bloor–Yonge usavam como "entrada principal" o nó `station` do OSM (no meio do quarteirão) e entradas distantes (>110 m) ou sem porta desenhada; agora a lista de cada estação tem só nós `subway_entrance` próximos. Uma entrada mapeada sobre ou dentro de um prédio ganha uma porta (`door`) na parede mais próxima, que o jogo desenha (`src/ttc-entrances.js`) e de onde o portal abre para fora (modo `strict`); um quiosque que carrega a porta vira cabeçalho de estação. As caixas escuras sem detalhe que sobram são os abrigos de escada genéricos já existentes: o visual novo de estação da PR 113 deve substituí-los, e as entradas ficam prontas para isso (mesmos nós, mesmas portas). Eaton Centre: os blocos baixos eram tijolo com janelas de apartamento; agora são concreto pré-moldado com vitrine escura no térreo, letreiro "CF TORONTO EATON CENTRE" e marquise sobre a entrada na parede mais longa voltada para a praça; os telões só entram em paredes que sobem acima deles (antes ficavam flutuando sobre telhados de base).
- Textos do jogo em inglês; ponto de chegada `sankofa-square` (nome do local, Dundas Square).

## Alternativas consideradas
- Só ampliar a caixa do importador sem arquivo novo — descartada: a fonte antiga não cobria a área e renumeraria travessias.
- Manter o pôr do sol como interruptor — descartada: a área passou a ser percorrida a pé e o corte seria visível.
- Painéis animados na Dundas Square — a versão atual é estática (uma textura), para custar um draw call por setor.

## Impactos e riscos
- Mais 188 GLBs (~30 MB) e 1.625 setores jogáveis: mapa detalhado de 14,9 MB. **FPS em celular real não foi medido**; no headless sem GPU as vistas de rua ficaram em 0,3–1,6 M triângulos e 230–1.600 chamadas de desenho (Queen/King, as mais pesadas, ~2,5 M).
- A estação Rosedale fica no limite da caixa; a vista aérea do vale e o filtro de vias elevadas (Don Valley Parkway) não foram conferidos em detalhe.
- Pontos de entrega de `job-points.js`/`job-routes.js` não cobrem a área nova.

## Resultado
Importador rodado (1.625 setores jogáveis), 685 testes passando, build do Pages ok. Capturas com `tools/review/downtown-east.mjs` conferidas para Dundas, Bloor leste e Castle Frank; as vistas de Sankofa Square e Bloor–Yonge estouraram o tempo no headless e ficam para conferência do dono.
Revisão 1: conferido no Mac do dono (GPU M4 Pro): 2–3 s até o menu, ~11 s após Start Journey, ~60 FPS, sem erros de JavaScript. `tests/downtown-travel.test.js` cobre a viagem nas 10 estações (porta, rota ida e volta, dica em inglês, só estações já visitadas quando exigido).
Links de teste: `?spawn=sankofa-square`, `?spawn=yonge-dundas`, `?spawn=yonge-bloor`, `?spawn=bloor-viaduct`.

## Notas posteriores
*(append-only)*
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md): a Yonge entre Grosvenor e Breadalbane ganha fachadas próprias, calçada até a parede e o pódio do Teahouse.
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md) (revisão 1): telões da Sankofa Square presos na face real do prédio (`panelSpot`) e térreo do Eaton Centre na altura da calçada; a Yonge do centro ganha carros.
