# 0133 · Exhibition Place (CNE), Coca-Cola Coliseum, BMO Field, Fort York e o terminal do Billy Bishop

- **Status:** implementada (validação do dono e FPS em celular real pendentes)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render, ui, performance
- **Depende de:** 0019, 0043, 0074, 0076, 0083, 0088, 0089, 0102, 0104, 0119, 0129 (a chegada da viagem de despedida usa a região `billy-bishop`, entrada `drop-off`)
- **Afeta:** 0076 (o aeroporto e o Western Gap continuam sem setor jogável; só a margem do continente passa a ser jogável), 0102 (a caixa jogável do sul ganha uma vizinha ao sul), 0089 (janela de lojas nova), 0129 (a região `billy-bishop` passa a existir); `tools/fetch_toronto_cne.py`, `tools/import_toronto_city.py`, `tools/toronto_corridor.py`, `tools/select_street_shops.py`, `tools/landmarks/exhibition-place.mjs`, `src/exhibition-place.js`, `src/regions.js`, `src/main.js`, `src/spawn-link.js`, `src/toronto-objectives.js`, `src/local-map.js`
- **Specs lidas antes de começar:** 0019, 0043, 0074, 0076, 0083, 0089, 0102, 0104, 0109, 0114, 0119, 0129

## Contexto
O dono pediu mais um lugar e disse que é perto do fim da expansão do mapa: a região da CNE (Exhibition Place) com o estádio da Coca-Cola e o aeroporto. O aeroporto é o fim da história: a última memória, liberada só depois de quase todas as outras (regra e texto ficam para o dono). A conversa da viagem de despedida (0129) espera uma região `billy-bishop` com a entrada `drop-off`.

## Decisão
- **Dados:** OSM (ODbL), 36 pedaços da API 0.6 na caixa 43,6285–43,6420 N × −79,4290 a −79,3880 O (`tools/fetch_toronto_cne.py`), árvores de rua da ala 10 e a 3D Massing 2025 (OGL – Toronto) para as alturas. Nada do Google Maps. O arquivo entra no importador por último (`'last'`), e só fica o que passa ao sul do arquivo da 0102 (lat 43,6372): nenhum setor aprovado muda.
- **Caixas jogáveis** `CNE_PLAY` (x 2800–4900, z 1600–2700; x 4900–5640, z 1600–2300): Dufferin a Bathurst, de Liberty Village e Fort York ao lago. A segunda caixa para em z 2300 para não tocar nas ilhas (0076). Regras de chão (`CNE_BOXES`) começam em z 1710, com numeração própria de travessias (−98000).
- **Marcos com modelo próprio** (`tools/landmarks/exhibition-place.mjs`, contornos do OSM, alturas e cores estimadas): BMO Field (concha vermelha, campo, anel de teto), Coca-Cola Coliseum (tijolo, teto em arco, letreiro), Princes' Gates (arco central, colunatas, pavilhões) e o terminal do continente do Billy Bishop (2 Eireann Quay: frente de vidro, marquise sobre o desembarque, letreiro). Enercare Centre, Better Living Centre, Horse Palace etc. seguem como prédios do OSM, com alturas da Massing.
- **Aeroporto:** o terminal de passageiros e a pista ficam na ilha, sem setor jogável (0076, não se inventa travessia). O ponto de desembarque do carro é o laço de serviço no fim da Eireann Quay, em frente ao 2 Eireann Quay, de onde saem o túnel e a balsa. A região `billy-bishop` (`regionManifest`) reabre a mesma cidade na entrada `drop-off`; ao lado há o ponto da última memória (`AIRPORT_MEMORY_SPOT`), vazio, sem texto nem regra.
- **Lojas:** janela nova em `select_street_shops.py` (estilo Forest Hill Village da PR 81): 4 prédios.
- **Descobertas** (nunca objetivos): BMO Field, Coca-Cola Coliseum, Princes' Gates e Billy Bishop. Links de teste `?spawn=bmo-field`, `coca-cola-coliseum`, `princes-gates`, `enercare-centre`, `fort-york`, `billy-bishop:drop-off`, `billy-bishop:memory`. Textos em inglês.

## Alternativas consideradas
- Região separada com dados próprios para o aeroporto — descartada: a cidade já cobre o continente; só a entrada muda.
- Ampliar a ilha e desenhar o terminal de passageiros — descartada: a 0076 decidiu não inventar travessia; a viagem termina no continente, onde o carro chega.
- Texturas para os letreiros — descartada: as letras vêm das caixas de `letters.mjs`, sem textura nova.

## Impactos e riscos
- Mais setores jogáveis ao sul de z 1710 e mais GLBs; **FPS em celular real não foi medido**.
- Os modelos dos marcos são estimados (alturas, proporção das arquibancadas, arco).
- As lojas do Exhibition Place (restaurantes dentro de pavilhões) não ganham fachada nova.
- A região `billy-bishop` carrega a cidade de novo se vier de outra região (uma vez, na chegada).

## Resultado
Importador rodado: 1.686 setores jogáveis (+61), 1.885 no total; só dois prédios antigos saíram dos setores (o terminal virou marco e uma loja virou modelo de fachada). A busca de setores do importador parava na latitude 43,6370 (`TERRAIN_BBOX`); agora desce até z 2700 quando o arquivo da CNE existe. Quatro modelos de marcos (48–290 KB) e quatro lojas no estilo Forest Hill Village.
Rota de carro: uma busca nas vias de carro dos setores jogáveis liga 6 Parkwood Ave ao `drop-off` (~7,6 km, Bathurst/Spadina, Fort York Blvd, Eireann Quay); o caminho está em `/mnt/project-files/cne-airport/route-parkwood-to-drop-off.json` para a viagem de despedida (0129). Testes: `tests/exhibition-place.test.js`; ajustados `tests/midtown.test.js` (caixa nova marcada como Midtown) e `tests/toronto-expansion.test.js` (36 chegadas). Capturas com `tools/review/cne.mjs` (terminal, BMO Field, Coliseum, Princes' Gates).
Links de teste: `?spawn=billy-bishop:drop-off`, `bmo-field`, `coca-cola-coliseum`, `princes-gates`, `enercare-centre`, `fort-york`, `billy-bishop:memory`.
Fora: Woodbine Beach (outra tarefa), interior de qualquer prédio, o terminal da ilha, a memória do aeroporto e o texto da despedida.

## Notas posteriores
*(append-only)*
- Revisão 1 (conferência no Mac com GPU): o BMO Field, o Coliseum e o Princes' Gates estavam deslocados e com colisão errada. Causas e correções:
  - a caixa orientada (`obb`) trocava os eixos do jeito errado quando o lado maior era o segundo; agora vive em `src/exhibition-place.js` (`orientedBox`) e é usada pelo modelo e pela colisão;
  - o contorno do BMO vem no sentido oposto ao dos outros marcos e a parede ficava virada para dentro (muro invisível que ainda bloqueava): os anéis são reorientados e as paredes de concreto, tijolo e terminal passam a ser de dois lados;
  - seis prédios genéricos do OSM dentro do BMO (`extra` do marco) deixam de ser desenhados nos setores;
  - o Enercare Centre (way 227711309) cobre o Coliseum no OSM: passou a ser `extra` do Coliseum e é desenhado pelo mesmo modelo, sem prédios sobrepostos;
  - o Princes' Gates deixou de ser um sólido de 93×12 m: a colisão são só os dois pilares, as colunatas e os pavilhões, então o arco se atravessa a pé;
  - terminal: janelas nas outras paredes, totem mais largo e postes nos postes de luz.
- Revisão 2 (segunda conferência no Mac): o campo do BMO estava girado 90° (o eixo maior do contorno não é o do campo; agora o campo corre ao longo do eixo menor, norte-sul, com os tetos a leste e oeste); o Coliseum e o Enercare Centre tinham paredes no mesmo lugar (a parede de tijolo do Coliseum saiu e o Enercare, na mesma altura, faz a fachada); a barreira invisível em frente ao Coliseum era o recuo de fachada de um abrigo de ônibus (`building=roof`), que não é fachada e saiu da lista de `facing` em `src/toronto-corridor.js`; o letreiro do aeroporto passou para a faixa da cobertura, visível de quem chega; BMO, Enercare e terminal ganharam faixas de janelas (e "BMO FIELD" nas paredes longas), só no modelo de perto.
- Revisão 3 (terceira conferência no Mac): o campo do BMO foi aproximado do centro mapeado (way 22952579) para não sumir sob a arquibancada; "BMO FIELD" também na parede norte (paredes de 40 m ou mais); letreiro do aeroporto menor para caber na tela no ponto de chegada. Pendentes (leves): borda branca das arquibancadas que pisca, árvore sobre o telhado do Enercare, falhas nos meios-fios do aeroporto.
- Revisão 4: a faixa branca das arquibancadas do BMO (coplanar com o assento, piscava) saiu; o importador não planta mais árvores do inventário dentro do BMO, do Coliseum e do Enercare; o Enercare ganhou o nome e entradas de vidro com marquise. Fort York: os prédios do forte são edifícios sem nome no OSM (o contorno "Fort York National Historic Site" é só a área), então seguem como prédios do OSM, sem modelo próprio. Os meios-fios do aeroporto vêm do desenho das ilhas no OSM e ficam como estão.
- Revisão 5 (quarta conferência no Mac): o campo do BMO ficou menor (92×60 m) e a abertura das arquibancadas maior, para as duas pontas aparecerem; "BMO FIELD" mais baixo, para caber na tela na chegada; as entradas do Enercare vão do chão ao topo do vidro e a marquise desceu sob o nome; os pontos de chegada do Coliseum e do Enercare passaram para a frente do letreiro.
- Revisão 6: pontos de chegada do BMO, do Coliseum e do Enercare afastados da parede e virados para o letreiro (posições testadas no Mac).
- 2026-12-25 · [0147](0147-universidade-de-toronto-st-george.md): novos `?spawn=` do campus da Universidade de Toronto (`src/uoft-campus.js`).
- 2026-12-26 · [0174](0174-cne-midway.md): o midway da CNE (roda-gigante, brinquedos, barracas) ao norte do Coliseum; novos `?spawn=cne-midway`, `cne-superwheel`, `cne-games`, `cne-food-row`.
