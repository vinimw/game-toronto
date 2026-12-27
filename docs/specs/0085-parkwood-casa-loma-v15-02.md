# 0085 · De 6 Parkwood Ave até Casa Loma a pé: três rotas reais e o exterior do castelo (Toronto V15.02)

- **Status:** implementada (validação visual e manual do dono pendente; desempenho em celular físico não medido)
- **Data:** 2026-12-20
- **Área:** mapa-dados, render, colisão, ui, performance, assets
- **Depende de:** 0043 (pipeline de landmarks), 0077 (Midtown: fonte mesclada `under`, caixas de Midtown, St Clair West), 0078 (travessias geradas e árvores de parque estimadas no Midtown), 0080 (links `?spawn=`), 0081 (`parkwood-6`, âncoras e contrato da entrada da casa, que não muda), 0083 (recuo global de fachadas, `?spawn=x,z`)
- **Afeta:** `tools/fetch_toronto_casa_loma.py` (novo), `tools/fetch_toronto_forest_hill.py` e `tools/data/toronto-forest-hill*.json.gz` (novos, revisão 1), `src/park-dressing.js`, `src/spadina-house.js`, `tools/landmarks/park-dressing.mjs`, `tools/landmarks/spadina-house.mjs`, `tools/landmarks/letters.mjs` (revisão 1), `public/assets/landmarks/{churchill-park,montclair-parkette}-near.glb` e `spadina-house-{near,far}.glb` (novos, revisão 1), `src/second-cup.js`, `src/loblaws.js`, `tools/landmarks/{second-cup,loblaws,vintage-car}.mjs`, `public/assets/landmarks/second-cup-near.glb`, `loblaws-st-clair-{near,far}.glb`, `src/toronto-buildings.js` (`STREET_LEVEL`) (revisão 2), `tools/data/toronto-casa-loma.osm-source.json.gz` (novo), `tools/data/toronto-casa-loma-trees.json.gz` (novo), `tools/import_toronto_city.py`, `tools/toronto_corridor.py` (`AXES`, `MIDTOWN_BOXES`, `CASA_LOMA_BOX`, `LANDMARKS`, `roofHeight` das partes do Casa Loma, numeração das travessias), `public/data/toronto-city.osm.json`, `toronto-landmarks.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*`, `src/casa-loma.js` (novo), `tools/landmarks/casa-loma.mjs` (novo), `tools/landmarks/build-landmarks.mjs`, `public/assets/landmarks/casa-loma-{near,far}.glb` (novos), `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `src/local-map.js`, `src/spawn-link.js`, `tools/check-pages-dist.mjs`, `tools/test_import_toronto_city.py`, `tests/casa-loma.test.js` (novo)
- **Specs lidas antes de começar:** INDEX, 0043, 0077, 0078, 0080, 0081, 0083

## Contexto
Task V15.02 do board (issue #73): ligar 6 Parkwood Ave (já jogável, spec 0081) a Casa Loma (1 Austin Terrace, M5R 1X8) por pelo menos duas rotas a pé reais e distintas, com o bairro inteiro no caminho (casas, ruas, calçadas, travessias, árvores, relevo) e o exterior do castelo reconhecível. Só exterior: nada de salas, túneis, visitas guiadas, ingressos ou memórias.

## Identificação (fontes)
- **Casa Loma**: contorno OSM 198471666 (`name=Casa Loma`, `addr:housenumber=1`, `addr:street=Austin Terrace`, `building:material=stone`, `building:colour=grey`, `roof:colour=#b22222`, `wikidata=Q1046446`), em 43,6781 N, −79,4095 O (Wikipedia/casaloma.ca conferem). O OSM traz **100 `building:part`** dentro do contorno com `height`, `min_height`, `roof:shape` (`pyramidal`, `skillion`) e `roof:height` — torres de 35–37 m (a torre redonda escocesa, 45 vértices, telhado cônico de 9,5 m; a coroa da torre normanda, 29–37 m), as colunas do porte-cochère (norte) e da loggia (oeste). Os estábulos (198471670, 330 Walmer Rd, tijolo) ficam do outro lado da Austin Terrace e continuam nos setores.
- **Referência visual**: a foto principal da Wikipedia (fachada dos jardins) e o site oficial, **só observadas** e descritas com nossas palavras: pedra cinza-amarelada rústica, molduras de pedra creme em volta de janelas altas com mainéis, parapeitos com ameias nos telhados planos, telhados de telha vermelha (pirâmides e cones nas torres), a torre normanda quadrada com coroa em balanço e ameias, arcos na base. O `roof:colour` vermelho do OSM confere com a foto. Nada foi copiado (sem textura, sem imagem no repositório).
- **Relevo**: o castelo fica no alto da escarpa de Davenport (antiga margem do lago Iroquois); o HRDEM 2 m (já no `toronto-terrain.json` desde a 0077) dá ~25 m de desnível entre a Davenport Rd e a Austin Terrace.
- **Rede de pedestres** (OSM, `tools/data/toronto-casa-loma.osm-source.json.gz`, grafo derivado por Dijkstra nas vias e calçadas públicas, sem `access=private`):
  - **Rota A — direta (~0,9 km)**: porta de 6 Parkwood Ave → Parkwood Ave até a St Clair Ave W → oeste pela St Clair até a Spadina Rd (cruzamento nó em 4338 E · 3594 N local) → Spadina Rd para o sul (passa pela ponte sobre o Nordheimer Ravine e pela Russell Hill Dr) → Austin Terrace (4526, −2950) → oeste até o forecourt do castelo.
  - **Rota B — residencial (~1,1 km)**: igual até a Spadina Rd & Russell Hill Dr (4437, −3276) → oeste pela Russell Hill Dr → Walmer Rd (ponta norte em 4295, −3294) → sul pela Walmer Rd, passando pela Castle View Ave (4385, −2991) → Austin Terrace & Walmer Rd (4410, −2907), no lado oeste do castelo. Difere da A em ~500 m de rua (Walmer em vez de Spadina) e as duas se cruzam pela Castle View Ave e pela Austin Terrace (dá para trocar de rota nesses cruzamentos e na Russell Hill Dr).
  - **Rota C — cênica (laço a partir da Austin Terrace)**: Walmer Rd descendo a escarpa até a Davenport Rd (4400, −2728) → leste pela Davenport até a Spadina Rd (4583, −2792) → **Baldwin Steps** (OSM 22484699, `highway=steps`, 110 degraus, 1913, públicos) → trilha (22484701) até a Spadina Rd & Austin Terrace. A subida tem caminho alternativo sem degraus pela própria Walmer Rd.
  - Testado e descartado: um "atalho" pelos terrenos do castelo (os jardins são pagos/privados) e a Wells Hill Ave/Lyndhurst Ave (válida, mas ~1,9 km e fora do recorte compacto).
- **Árvores**: City of Toronto Street Tree Data (OGL – Toronto), alas 11 e 12, na caixa do download (3 242 árvores).

## Decisão
1. **Dados** (`tools/fetch_toronto_casa_loma.py`): 16 tiles da API do OSM na caixa 43,6745–43,6865 N × −79,4190 a −79,4030 O (St Clair Ave W até a Davenport Rd; Bathurst St até Poplar Plains), 32 510 elementos, mais as árvores da Prefeitura. O importador mescla o arquivo **por baixo** dos antigos (`under`, como a 0077/0083) e **não acrescenta nada ao norte de 43,6810**: via sem nó ao sul dessa linha e ponto marcado ao norte dela ficam de fora (`casa_loma_keep`), então os setores aprovados de Parkwood/St Clair W não mudam (só ganham a marca `casaLoma`).
2. **Setores jogáveis**: novos eixos em `AXES` — Spadina Rd (St Clair até a Davenport), Austin Terrace, Walmer Rd (Russell Hill Dr até a Davenport), Russell Hill Dr, Castle View Ave e Davenport Rd (Walmer até Spadina). Regra de sempre (180 m dos eixos). **+18 setores jogáveis** (466 → 484). Nenhum setor deixou de ser jogável.
3. **Regras de chão do Midtown**: a área ao sul da caixa de Parkwood até a Davenport (`(3900, −3189, 4800, −2690)`) entra em `MIDTOWN_BOXES`: travessias geradas onde a calçada cruza uma rua sem faixa mapeada (0078 rev. 6), entradas de garagem ligadas à calçada, árvores estimadas em parques pequenos (Casa Loma Parkette). As travessias dessa caixa têm numeração própria (−84000…), para não deslocar os ids das travessias já aprovadas do Midtown.
4. **Distrito** (`CASA_LOMA_BOX` = `CASA_LOMA_BOUNDS` = [4250, −3620, 4700, −2690] m): os setores que tocam a caixa ganham `casaLoma: true` (usado pelos testes e pelo mapa; nenhuma regra visual nova).
5. **Casa Loma** (landmark `casa-loma`, contorno 198471666 e as 100 partes; o importador agora guarda o `roof:height` das partes dele): modelo gerado `tools/landmarks/casa-loma.mjs`, `near` (raio 700 m) e `far` (massa e telhados, vê-se de longe na colina).
   - cada parte vira um bloco de pedra da sua `min_height` à sua `height`; `pyramidal` vira pirâmide (cone na torre redonda) de telha vermelha com o `roof:height` do OSM; `skillion` (os telhados íngremes das alas) vira telhado de quatro águas pelo eixo longo;
   - telhado plano exposto (nada apoiado nele) ganha parapeito de pedra creme e **ameias** a cada 1,5 m; uma parede encostada em parte mais alta não ganha;
   - janelas em toda parede externa (uma baia a cada 3,6 m, um andar a cada 4,2 m — ESTIMADO): moldura de pedra creme, vidro escuro, mainel e travessa; no térreo, verga em arco escalonado;
   - colunas do porte-cochère e da loggia como fustes de pedra; porta de madeira dupla sob o porte-cochère, com luz quente atrás;
   - **referência de altura**: as alturas do OSM contam do nível da entrada (forecourt norte); o y = 0 do modelo é o chão mais baixo sob o contorno (regra da 0043), então o castelo fica sobre uma base de pedra do lado dos jardins, como o real.
   O forecourt, a fonte, os gramados, canteiros, muros e caminhos em volta vêm dos setores (OSM); os jardins pagos ao sul não ganham acesso novo.
6. **Colisão**: o contorno é sólido (regra da 0043). Ruas, calçadas, travessias, a escada e os postes vêm dos setores; o personagem sobe a escada pelo chão do HRDEM (sem sistema de escalada novo).
7. **Âncoras** (`content: 'pending'`): `casa-loma:entrance` (forecourt, diante do porte-cochère), `casa-loma:front-view` (Austin Terrace), `casa-loma:west-view` (Austin Terrace & Walmer Rd), `casa-loma:east-view` (alto dos Baldwin Steps) e as esquinas das rotas `casa-loma:st-clair-spadina`, `:spadina-russell-hill`, `:walmer-russell-hill`, `:walmer-castle-view`, `:spadina-austin`, `:walmer-davenport`, `:baldwin-steps` — pontos de calçada fora de prédios e do leito da rua. Todas entram em `?spawn=`; **6 Parkwood Ave também** (`?spawn=parkwood-6`, `:street-view`, `:st-clair-side`), sem mudar o spawn inicial nem o contrato travado da casa.
8. **Mapa e descoberta**: distrito "Casa Loma · Spadina Rd · Austin Terrace" no mapa; descoberta de landmark **Casa Loma** diante do porte-cochère (7 m, por fora). Nunca objetivo. Texto em inglês, sem ingresso, visita ou memória.

## Alternativas consideradas
- **Cena separada para Casa Loma** — quebraria a caminhada contínua pedida. Descartada.
- **Mesclar o download novo por cima** — trocaria elementos aprovados de Parkwood/St Clair. Descartada: `under` e o corte ao norte de 43,6810.
- **Modelar o castelo à mão** — perderia a volumetria real; as 100 partes do OSM já trazem torres, alturas e telhados. O gerador as segue.
- **Textura por foto nas fachadas** — proibido (nada de Google) e pesado no celular; geometria original com cores.
- **Rota B pela Wells Hill Ave/Lyndhurst Ave** — válida, mas o dobro da distância e mais setores; a Walmer Rd é a alternativa residencial natural.
- **Atalho pelos jardins do castelo** — terreno pago/privado; não entra.

## Impactos e riscos
- Dados: 18 setores viraram jogáveis; contextos vizinhos ganharam casas, árvores e calçadas; os aprovados de Parkwood/St Clair só ganharam `casaLoma`.
- Desempenho: GLB near ~930 KB (~18,6 mil triângulos), far ~235 KB (~5,1 mil); a área é residencial (casas em lote, árvores de rua).
- Relevo: a escada dos Baldwin Steps é subida pelo chão do HRDEM (8 m de grade), não degrau a degrau.
- **Ponte da Spadina Rd sobre o Nordheimer Ravine** (`LAND_SPANS` em `src/toronto-ground.js`): o HRDEM é o fundo do vale, ~14 m abaixo da rua, e a rota A mergulhava nele (121 % de inclinação). A ponte (OSM 774660127 e as calçadas 1212388655/1212388656, `bridge=yes`) vira um tabuleiro como as pontes da 0072 (mesmo `spanDecks`/`buildSpans`: laje, parapeitos, pilares), reto entre os encontros; o regrade de rua pula a via da ponte. Vale para qualquer cena da cidade, com ou sem orla.
- Testes antigos ajustados: o limite de tamanho de `toronto-city.osm.json` passou de 1 000 000 para 1 050 000 bytes (o índice de setores cresceu 4 KB); a marca `midtown` agora desce até z −2600; "Casa Loma" é nome próprio no teste de inglês (`casa` estava na lista de palavras); a malha do chão não é comparada sobre um tabuleiro de ponte.

## Resultado
- **Arquivos**: ver *Afeta*, mais `src/toronto-ground.js` (ponte), `tests/toronto-ground.test.js`, `tests/toronto-expansion.test.js`, `tests/midtown.test.js`, `tests/english-only.test.js`.
- **Dados**: 18 setores novos jogáveis (466 → 484; inclui `toronto:20:-20`, um trecho da Spadina Rd ao norte da St Clair que o eixo alcança); os setores aprovados de Parkwood e St Clair W (`21:-17` a `23:-19`) só ganharam `casaLoma: true`; os do Midtown/Eglinton ficaram idênticos (numeração própria das travessias).
- **Rotas medidas no grafo OSM**: A ≈ 0,9 km; B ≈ 1,1 km (500 m distintos pela Walmer Rd); C ≈ 0,6 km de laço com os 110 degraus. Inclinação máxima do chão ao longo de A e B < 20 % (com a ponte); a C passa de 25 % na ladeira da Walmer Rd e ~46 % nos degraus (excluídos).
- **Testes**: `npm test` → **481/481** em JS (9 novos em `tests/casa-loma.test.js`: setores e eixos, ruas de cada rota, identidade e 100 partes do castelo, LOD e Pages, colisão e âncoras livres, links `?spawn=` e descoberta só exterior, **ida e volta Parkwood ↔ Casa Loma e rotas distintas (sem a Spadina Rd a B chega, sem a Walmer a A chega) e o laço C**, inclinação, ponte do Nordheimer) e **14/14** do importador em Python.
- **Builds**: `npm run build` OK; `PAGES_BASE_PATH=/game-toronto/ npm run build` OK; `node tools/check-pages-dist.mjs`: "Pages artifact verified" (inclui `casa-loma-near.glb` e `casa-loma-far.glb`).
- **Navegador** (desktop, painel interno, dev em `:5177`): `?spawn=casa-loma:front-view`, `?spawn=casa-loma:west-view` e a ponte da Spadina Rd carregam sem erro; o castelo aparece com torres, telhados vermelhos, ameias e janelas; a ponte tem tabuleiro e parapeitos sobre o vale. Contador do jogo: 79–85 FPS diante do castelo com o painel visível (Mac de desenvolvimento); **não é medição de p95 nem de celular**.
- **Não medido**: p95 de frame, draw calls e memória por comparação com a linha de base; celular físico e Safari. Medir antes de expandir o mapa.
- **Limitações**: fachadas do castelo interpretadas (sem entalhe, sem chaminés, sem vitrais; janelas por regra); a cor da pedra é uma média; os jardins e terraços do sul só como gramado/canteiros do OSM; o Nordheimer Ravine aparece sem a mata (o OSM mapeia `natural=wood`, não desenhado nesta PR); a escada é uma rampa no chão do HRDEM, não degraus modelados; casas do bairro pelo gerador genérico de casas (sem fachada individual por referência); sem comparação aérea ou de rua contra imagens de referência.
- **Checklist manual do dono**: abrir `?spawn=parkwood-6` e andar pela rota A (St Clair → Spadina Rd → ponte → Austin Terrace); voltar pela rota B (Austin Terrace → Walmer Rd → Russell Hill Dr → Spadina Rd); trocar de rota na Castle View Ave; descer a Walmer Rd até a Davenport e subir pelos Baldwin Steps; olhar o castelo de frente (`casa-loma:front-view`), do oeste e do alto da escada; abrir o mapa; repetir no celular.

## Merge com a main (PR #72)
- A main ganhou a spec 0084 (minimapa web), então esta spec passou de 0084 para **0085**: arquivo, INDEX, notas posteriores, comentários do código e o campo `spec` do arquivo OSM arquivado. Os dados foram regenerados depois do merge.

## Revisão 1 (revisão do dono, 2026-12-20)
O dono andou pela área e apontou cinco coisas: um prédio afundado no chão, os jardins do Casa Loma, o Spadina Museum, o Sir Winston Churchill Park (um gramado vazio) e Forest Hill Village (a praça da Spadina Rd com Montclair Ave e as lojas ao norte), que estava "bem diferente".

**Decisões**
1. **Prédio afundado (77 Clarendon Ave, OSM 1317779683)**: o HRDEM registrou a escavação da obra, um buraco de ~7 m dentro do contorno. Pela regra da 0043 rev. 11 (mais de 4 m de desnível → mediana do perímetro), o prédio ficou enterrado e o telhado mal passava da rua. Entrou em `GROUND_FILLS` (o mesmo preenchimento da 0078 rev. 7 e da 0082). O plano foi ajustado por mínimos quadrados ao chão 6 m em volta do contorno, com resíduos < 1,6 m.
2. **Vestir parques e jardins a partir do OSM** (`src/park-dressing.js`, compartilhado entre gerador, colisão e testes; desenho em `tools/landmarks/park-dressing.mjs`):
   - quadras de tênis (`leisure=pitch` + `sport=tennis`): piso, linhas, rede e postes;
   - alambrados, muros de pedra (`height` ou 1 m), muros de arrimo e sebes, com uma abertura de 1,6 m onde um caminho mapeado cruza;
   - canteiros (`leisure=garden`, `landuse=flowerbed`) com arbustos e flores, arbustos em `natural=scrub`, playground, área de cães, fontes;
   - os 18 mastros de refletor (`man_made=mast`), o balanço e as duas estruturas de playground;
   - árvores **estimadas** nos gramados de referência: nem o OSM nem o inventário da Prefeitura mapeiam árvores de parque.
   Alambrados, muros a partir de 0,9 m, sebes, mastros, troncos, fontes e brinquedos bloqueiam; o resto é chão.
3. **Sir Winston Churchill Park** (landmark `churchill-park`, contorno 22485784, `walkable` e `keepGround`): o parque sobre o reservatório St. Clair, com 10 quadras iluminadas, alambrados, playground, área de cães, canteiros ao longo da St Clair Ave W e 55 árvores estimadas. Gramados, caminhos, matas e o prédio do clube continuam nos setores.
4. **Jardins do Casa Loma**: o landmark `casa-loma` ganhou como `extra` os canteiros da fachada do jardim, as duas fontes, a sebe e os muros de pedra. `dressing` é a caixa de onde vêm os caminhos que abrem os muros.
5. **Spadina House / Spadina Museum** (landmark `spadina-house`, contorno 22480718, 285 Spadina Rd): só o exterior.
   - Forma: dois andares e o terceiro sob o telhado (`building:levels=2`, `roof:levels=1`), telhado de quatro águas, chaminés, janelas de guilhotina com venezianas, porta voltada para o pátio da entrada (oeste) com pórtico e varanda na fachada do jardim (leste).
   - Referência: só o texto da Wikipedia (estilo italianizante com acréscimos vitorianos e eduardianos, *bay windows*, chaminés de tijolo, cerca de 6 acres de jardins de 1905).
   - **Estimados**: a cor (tijolo pintado creme), o acabamento, o telhado, a varanda e o espaçamento das janelas.
   - É uma descoberta (`spadina-museum`, 7 m da porta), sem salas, visitas ou ingressos.
6. **Forest Hill Village**:
   - **Montclair Avenue Parkette** (landmark `montclair-parkette`, 901401398): os dois canteiros do OSM viram jardineiras elevadas de pedra escura, com FOREST HILL VILLAGE em letras de bloco na face voltada para Montclair Ave. A foto de rua do dono foi só **observada** (jardineira de pedra com o nome da vila); nada foi copiado.
   - **Lojas da Spadina Rd ao norte de Montclair Ave**: o arquivo do Midtown terminava em 43,6885 N, então a vila acabava ali e o resto era gramado. O novo `tools/fetch_toronto_forest_hill.py` baixa 6 tiles do OSM (11 537 elementos) e as árvores da Prefeitura das alas 08 e 12 (1 754) na caixa 43,6878–43,6935 N × −79,4190 a −79,4060 O.
   - O importador mescla o arquivo **por baixo** e só acrescenta o que fica ao norte de 43,6885 (`forest_hill_keep`).
   - Resultado: a Spadina Rd ganha as lojas e os cafés até a Lonsdale Rd (+51 prédios em `toronto:21:-21`).
   - O contorno da praça + 40 m (regra dos landmarks da 0043) torna jogável `toronto:20:-21`, onde ficam as lojas do lado oeste da Spadina Rd. Total: 485 setores jogáveis.

**Alternativas descartadas**
- Esticar o eixo da Spadina Rd para o norte: testado, não muda nada, porque o setor só fica jogável pelos dados.
- Desenhar a praça e as lojas a partir de imagem de rua: proibido pelo projeto.
- Modelar o Spadina Museum com cores tiradas de foto: só texto foi lido.

**Validação**
- `npm test`: **490/490** em JS (5 testes novos: escavação preenchida, Churchill Park, jardins e Spadina House com aberturas e rotas livres, links e descoberta, Forest Hill Village).
- Importador em Python: **14/14**.
- Navegador (`:5177`), olhados:
  - os jardins do castelo, com a fonte do pátio e os canteiros;
  - as quadras com alambrado, linhas e redes;
  - a fachada do jardim do Spadina Museum;
  - a jardineira com o nome da vila;
  - as lojas da Spadina Rd até a Lonsdale Rd.
- GLBs:

  | Modelo | Triângulos | Tamanho |
  |---|---|---|
  | `casa-loma-near` | ~32 mil | 1,8 MB |
  | `churchill-park-near` | ~29 mil | 1,7 MB |
  | `spadina-house` near | ~4,4 mil | 237 KB |
  | `spadina-house` far | ~0,5 mil | 26 KB |
  | `montclair-parkette-near` | ~5 mil | 304 KB |

- Setores aprovados (Parkwood/St Clair W): só ganharam dados na borda norte (linhas `edge`, prédios novos ao norte de 43,6885). Os canteiros do Churchill Park saíram de `greens`, porque agora são do landmark. O GLB aprovado de `parkwood-6` foi mantido.

**Limitações**
- As árvores do Churchill Park são estimadas.
- As fachadas das lojas da vila vêm do gerador genérico, sem referência individual.
- A cor do Spadina Museum é estimada.
- O muro curvo de assento da praça não está no OSM e não foi desenhado.
- Desempenho em celular não medido.

## Revisão 2 (revisão do dono, 2026-12-20)
O dono testou a revisão 1 e pediu:
- o prédio de 77 Clarendon "continua afundado";
- gráficos menos quadriculados nos jardins do castelo e na praça de Forest Hill;
- o carro preto antigo do Casa Loma;
- a fachada do Second Cup "muito perfeita", porque no futuro vai dar para entrar nele;
- o trecho da estação St Clair West "perfeito": o Loblaws.

**Decisões**
1. **77 Clarendon Ave**: o preenchimento da revisão 1 tirou o buraco, mas o chão sob o contorno ainda cai 4,4 m da Clarendon (sul, 37,2 m) para o fundo (32,8 m). Pela regra da 0043 rev. 11 (mais de 4 m → mediana do perímetro), o piso ficava 2 m abaixo da rua e a frente parecia enterrada.
   - Nova lista `STREET_LEVEL` em `src/toronto-buildings.js`: o prédio mantém o piso na rua de cima (o ponto mais alto) e mostra o pavimento de fundo exposto, morro abaixo.
   - Só este prédio entra na lista: a regra geral não muda.
2. **Vegetação arredondada** (`tools/landmarks/park-dressing.mjs`):
   - arbustos, flores, copas e sebes viram "bolhas" com sombreamento suave (normais compartilhadas, leve irregularidade), não mais icosaedros facetados;
   - flores: um tufo de folhas com pequenas flores por cima;
   - copas: um volume principal e quatro menores;
   - sebes: corpo aparado e topo arredondado;
   - canteiros, playground e área de cães cobrem o polígono real triangulado (Delaunay com pontos internos para seguir o relevo), sem os degraus de 1 m;
   - fontes redondas: borda de pedra torneada (`LatheGeometry`), pedestal, bacia e véu de água transparente.
3. **Carro antigo** (`tools/landmarks/vintage-car.mjs`, `casaLomaCar` em `src/casa-loma.js`): um sedã preto do fim dos anos 1920, genérico.
   - O modelo do carro não foi identificado; ele é feito de conhecimento geral da época e é **todo estimado**.
   - Partes: capô longo, radiador cromado, para-lamas separados, estribos, rodas raiadas, faróis de tambor, estepe na traseira, bancos vistos pelo vidro.
   - Fica estacionado no corredor pavimentado do pátio (OSM `parking_aisle`), a ~12 m do porte-cochère, e bloqueia como móvel.
4. **Second Cup, 415 Spadina Rd** (landmark `second-cup`, contorno 1316550314, nós 1138448667 e 12098014921):
   - o prédio inteiro com as duas vitrines: o café na esquina da Spadina com a Lonsdale e a Apotheca ao norte;
   - tijolo, dois andares, cornija com dentículos, janelas de guilhotina em cima;
   - café: vitrine em moldura escura com rodapé e bandeira, porta dupla recuada de vidro com puxadores de latão, faixa vermelho-escura com SECOND CUP em letras creme (sem o logotipo real), toldo, luminárias pescoço de ganso, mesas de bistrô na calçada (`outdoor_seating=yes`) e cavalete;
   - pelo vidro se vê o salão: balcão, máquina de espresso, quadros de menu, pendentes e mesas;
   - a porta fica guardada em `secondCupEntrance`, para a futura ação de entrar. **Ainda não dá para entrar**;
   - âncoras: `second-cup:entrance` e `second-cup:corner`;
   - tudo além do contorno e dos nós é **estimado**; nenhuma foto foi usada.
5. **Loblaws, 396 St Clair Ave W** (landmark `loblaws-st-clair`, contorno 20344182, `layer=1`, sobre a estação):
   - Fonte: a foto de rua enviada pelo dono foi **só observada** e descrita com nossas palavras.
   - Volume: caixa baixa de painéis brancos; térreo escuro de aberturas; faixa de vidro de dois andares em grade de caixilhos brancos, com pilares largos; bloco da entrada mais alto e saliente, com o nome LOBLAWS em letras de bloco brancas sobre painel vermelho (sem o logotipo); marquise de vidro a oeste.
   - Passagem dos ônibus pelo prédio: via OSM 249217447, usada como referência.
   - Entrada norte da estação: nó 209248121, com portas de vidro e placa TTC.
   - Rampa do bonde no meio da St Clair: as duas muretas de arrimo (OSM 781163035/781163036) viram parapeitos de concreto com guarda-corpo de aço, sólidos para colisão.
   - Alturas e larguras são **estimadas**.

**Alternativas descartadas**
- Subir o limite de 4 m da 0043 para todos: mexeria em prédios aprovados.
- Aumentar a densidade dos canteiros em vez de arredondar: dobra os triângulos e continua facetado.
- Copiar logotipos ou cores da foto: proibido; só texto em letras do jogo.
- Modelar o interior do Second Cup para andar: é task futura.

**Validação**
- `npm test`: 494/494 em JS (4 testes novos e o de âncoras ampliado) e 14/14 do importador.
- Navegador, olhados:
  - a vegetação e a fonte do pátio;
  - o carro;
  - a esquina do Second Cup (`?spawn=second-cup:corner`), com as duas vitrines, o salão pelo vidro e as mesas;
  - a fachada do Loblaws;
  - a praça da Montclair.
- GLBs:

  | Modelo | Triângulos | Tamanho |
  |---|---|---|
  | `casa-loma-near` | ~73 mil | 2,3 MB |
  | `churchill-park-near` | ~81 mil | 1,9 MB |
  | `montclair-parkette-near` | ~12 mil | 0,33 MB |
  | `second-cup-near` | ~10 mil | 0,46 MB |
  | `loblaws-st-clair` near | ~8,5 mil | 0,46 MB |
  | `loblaws-st-clair` far | ~4,8 mil | 0,26 MB |

**Limitações**
- A vegetação arredondada triplicou os triângulos do castelo e do parque. Medir no celular; se pesar, reduzir a densidade dos canteiros do parque.
- O carro e o salão do Second Cup são genéricos.
- A rampa do bonde segue o relevo do HRDEM, sem o corte modelado.
- Os objetos flutuantes junto ao abrigo da estação (sul da St Clair) já existiam e não foram mexidos.

## Revisão 3 (revisão do dono, 2026-12-21)
O dono pediu as trilhas de caminhada do Churchill Park, que faltavam, gráficos melhores no parque e uma pesquisa de modelos 3D prontos.

**Decisão**
- As ruas desenham só calçadas e caminhos de superfície dura (asfalto, concreto, blocos). Por isso os caminhos de cascalho (`fine_gravel`, `gravel`), seixos e sem `surface` de um parque não apareciam.
- O importador agora guarda `highway`, `surface`, `footway` e `width` dos caminhos de cada landmark com jardim.
- `addTrails` (`tools/landmarks/park-dressing.mjs`) estende cada caminho sem pavimento sobre o relevo como faixa (juntas em meia-esquadria e um disco em cada nó), com uma borda de grama gasta por baixo.
- Largura: a tag `width`; sem ela, 2,2 m para footway e 1,6 m para path (**estimado**).
- A cor segue a superfície.
- Vale para o Churchill Park, o Casa Loma, a Spadina House e a praça da Montclair.

**Modelos prontos (pesquisa)**
- Candidatos CC0 (domínio público, sem atribuição obrigatória):
  - Quaternius *Stylized Nature MegaKit*: glTF, mais de 110 modelos (árvores, arbustos, flores, pedras);
  - Kenney *Nature Kit*.
- Baixar e adotar depende do OK do dono.

**Validação**
- `tests/casa-loma.test.js`: o parque mantém ≥ 10 trilhas sem pavimento, incluindo a 34371239 (`fine_gravel`), e nenhuma calçada entre elas.
- Olhado no jogo em 4458 E · 3585 N.
- `churchill-park-near`: ~89 mil triângulos, 2,1 MB.

## Pendências (até o OK do dono)
- Validação visual do castelo, das rotas e do bairro.
- Medir FPS/p95 em GPU real e no celular físico.

## Notas posteriores
*(append-only)*
- 2026-12-22 — [0104](0104-bishop-strachan-school.md): o campo e a praça da Bishop Strachan School usam `park-dressing.mjs` (drape/run/ribbon e a opção `trails`).
- 2026-12-22 · [0114](0114-riverdale-park-por-do-sol.md): `LAND_SPANS` ganha a passarela do Riverdale Park e o Prince Edward Viaduct; cada ponte pode ter o seu `approach` e o seu `drop`.
- 2026-12-22: a [spec 0118](0118-interior-do-apartamento-parkwood-v20.md) abre a casa de Parkwood; a menção à entrada travada deixa de valer. Casa Loma continua só exterior.
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md) (revisão 1): `GROUND_FILLS` aceita `heal`, que cobre só o buraco com uma superfície suave.
- 0187: a ponte da Spadina Rd passa a ser uma camada sobre o vale (`under`): se anda por baixo dela.
