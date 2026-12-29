# 0075 · Centre Island: Centreville, jardins e praia (City Expansion V9)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-19
- **Área:** mapa-dados, render, colisão, ui, performance, streaming, transporte (balsa), inventário
- **Depende de:** 0074 (V8, balsa e Centre Island; PR #59 já em `main`), 0073 (V7, terminal), 0072 (água e lago), 0019 (metrô: convenção de interação), 0018 (grade de 200 m), 0043 (landmarks/discoveries)
- **Afeta:** `tools/toronto_islands.py`, `tools/fetch_toronto_islands.py`, `tools/extend_terrain_islands.py`, `tools/import_toronto_city.py`, `ferry.js`, `ferry-counter.js`, `ferry-service.js`, `inventory.js`, `toronto-waterfront.js`, `waterfront-geo.js`, `toronto-objectives.js`, `main.js`, `toronto-harbour.js`
- **Specs lidas antes de começar:** INDEX, 0074 (V8), 0073, 0072, 0019, 0043

## Contexto
Task V9 do board (issue #44): estender a Centre Island do V8 até Centreville, os jardins centrais e a Centre Island Beach, e alinhar o terminal da balsa ao contrato do dono: **um ticket vale uma ida e volta**, o portão **bloqueia de verdade** sem ticket e, no V9, só o portal da Centre Island funciona (Ward's Island e Hanlan's Point ficam visíveis e fechados até o V10).

## Decisão
### A. Contrato do terminal e do ticket (supera os itens 3 e 4 da revisão de tickets da spec 0074)
1. **Um ticket por viagem de ida e volta, no máximo um.** `inventory.js`: `ferry-ticket` tem `max: 1`. `ferry-ticket.js` (puro, sobre o estado de jogo) guarda o item no inventário geral e um status em `progress.ferryTicket`: `valid` (comprado) → `outbound` (embarcou; o mesmo ticket é a volta) → expira ao chegar de volta ao continente (`completeReturn`, idempotente). Comprar de novo é recusado enquanto houver ticket (ativo ou em uso); sem ticket novo não se embarca de novo.
2. **O ticket não é gasto no portão**: `board` só muda `valid` → `outbound`. Uma viagem que não acontece (erro, cancelamento) volta a `valid` (`undoBoard`), sem perder nem cobrar duas vezes. Um jogo novo sempre começa no continente: um ticket que ficou `outbound` num save expira ao carregar (`reconcileOnLoad`).
3. **Portão físico.** Cada um dos três portões tem uma **barreira** (braço vermelho + colisão sólida, 3 m) atravessando o vão da cerca. Ela abre (some e deixa de colidir) só com ticket `valid` e rota em operação (`syncGateBarriers` em `main.js`, `ferry-service.js` desenha o braço). Sem ticket, o jogador não passa e o E no portal avisa: "The gate is closed. You need a ferry ticket: get one at the ticket counter."
4. **Portais depois do portão.** O portal azul (aura) fica 2,6 m **além** da barreira, no lado do embarque; o modal do portal é só daquela rota (`gateMarkup`, botão "Board the ferry"). Contador e modal do balcão não escolhem destino.
5. **Rotas no V9:** `OPEN_ROUTES = ['centre-island']` (`ferry-counter.js`, um só interruptor para o V10). Hanlan's Point e Ward's Island continuam com portão, placa ("… · CLOSED", cinza) e portal sem aura, barreira sempre fechada, e o E avisa "… ferries are not running yet." Não se viaja a região não construída. Os pousos nos cantos (`planIsland().corners`) seguem no plano para o V10, fora do registro.
6. **Volta:** a rota `toronto` (dock da ilha → terminal) não pede ticket; ao pousar no continente o ticket e o direito de volta expiram juntos. Interação direta, duplo clique e recarga não contornam: `travelFerry` valida `board()` antes de iniciar, o estado é salvo a cada mudança.

### B. Geografia e dados
7. **Caixa da ilha:** `BOX = (6650, 3150, 7700, 4260)` (V8: 7350 × 3700). Fonte: OSM (ODbL) por tiles da API 0.6 em `tools/data/toronto-islands.osm-source.json.gz` (6 tiles, 13 764 elementos; `fetch_toronto_islands.py`). Mesma origem WGS84, X leste / Z sul, mesma projeção do importador (nenhuma coordenada copiada entre origens). Centreville inteira (relação 11005099) fica dentro.
8. **A terra ao sul da lagoa** é outro contorno OSM (relação 1740345 "Centre Island"): `tools/toronto_islands.py` encadeia as quatro vias da margem (lago: 100974759, 104628121, 772005754; lagoa: 1479085273) e recorta a uma janela `SOUTH_WINDOW = (6980, 3600, 7700, 4260)` (Sutherland–Hodgman). **Os cortes oeste e leste da janela são margens artificiais** (inferido, não é a margem real); ficam longe do percurso e o jogador as vê como água. O recorte entra como o segundo furo do lago (`data.islands[1]`); `land_sectors` aceita vários contornos (11 → 25 setores da ilha, 232 setores jogáveis no total).
9. **Terreno:** `toronto-terrain.json` vai de 812 para 880 linhas (HRDEM 2 m promediado a 8 m, mesmo datum; água = 75,0 m), até z ≈ 4430; `maxCells` 900 000 → 1 000 000 (904 640 células).
10. **Camadas novas em `data.island`** (todas do OSM, sem scraping): `beaches` (relação 1463388 Manitou Beach e vias `natural=beach`), `gardens` (48 canteiros `leisure=garden`), `rides` (30 atrações: roda-gigante, carrossel, montanha-russa, log flume, xícaras, scrambler, jatos, barcos, torre, carrinhos, bate-bate, labirinto, golfe, parquinhos, splash pad, fazendinha, trem), `fences` (cercas e sebes, 112 vias), `places`, `bridges` (9 passarelas `bridge=yes`). `data.places` ganha 8 lugares (dock, roda-gigante, carrossel, montanha-russa, fazendinha, labirinto, jardim Franklin, praia) para o mapa; `TORONTO_ARRIVALS` registra cada um como descoberta (sem objetivo). Prédios que o OSM também mapeia como atração (base da roda, pavilhão do carrossel…) saem dos setores: o construtor próprio desenha.

### C. Cena
11. **`centreville.js`** (plano puro, semente fixa 75): atrações por tipo (`RIDE_TYPES`), centro/tamanho/orientação, canteiros com flores, praias, cercas, marcos de mapa (`islandLandmarks`) e mobiliário de praia (guarda-sóis, toalhas, torres de salva-vidas).
12. **`centreville-build.js`:** silhuetas originais (nada copiado de modelos de terceiros): roda-gigante (aro, raios, gôndolas, pernas), carrossel (plataforma, cavalinhos, teto vermelho), montanha-russa (trilho que sobe e desce com suportes), log flume (canal, colina de elevação), xícaras, scrambler, jatos, barcos, torre de queda, pista de carrinhos, bate-bate, labirinto de sebes (andável, entrada ao sul), golfe, parquinho, splash pad, fazenda com celeiro, trilho do trem e estação; cercas de aço e sebes com colisão nos segmentos; **toda atração com maquinário é cercada por inteiro (barreira visível, sem parede invisível)**; canteiros com borda e flores; praia com areia, guarda-sóis e torres; placas "CENTREVILLE AMUSEMENT PARK" e "CENTRE ISLAND BEACH" (posição **estimada**). Tamanhos e cores são estimados (o OSM só mapeia o contorno).
13. **Streaming da ilha em três zonas** (`island`, `centreville`, `island-south`), cada uma construída só perto do jogador e descartada ao sair (mesma regra LOAD/RELEASE das zonas do continente), em vez de uma malha única. Hastes e trilhos usam um prisma de 4 lados (um terço dos triângulos).
14. **Passarelas e água:** `createSurfaces` aceita as passarelas da ilha (`data.island.bridges`): a Avenue of the Islands cruza a lagoa e o jogador anda sobre ela; a água continua bloqueando fora delas.

## Alternativas consideradas
- Reutilizar a relação 11005098 (Middle Island) como único contorno: deixa Centre Island Beach no lago; descartado.
- Fechar o contorno sul com a relação inteira: as vias da margem oeste e leste estão fora do download e as extremidades se cruzam longe da área jogável; o recorte por janela é mais simples e honesto (cortes documentados).
- Barreira do portão só como interação (E): o dono pediu bloqueio natural; descartado.
- Cobrar o ticket no embarque (V8): contradiz "um ticket por ida e volta"; trocado.
- Modelos 3D de terceiros para as atrações: exige licença e peso; usei silhuetas procedurais próprias, no mesmo estilo do resto do jogo.
- Brinquedos jogáveis, vendas de ingresso de brinquedos, natação, interiores: fora do escopo (dito pela task).

## Impactos e riscos
- **Desempenho:** a ilha em três zonas soma ≈ 143 mil triângulos de malha sólida + 32 mil de chão quando as três estão carregadas (antes das otimizações, a malha única passava de 440 mil). Em desktop: p95 do quadro 6,3–7,1 ms (≈ 140–155 FPS, janela de 1052 px; sem medida em celular real).
- Save: `inventory` continua array de ids; `progress.ferryTicket` é novo e opcional; saves antigos com mais de um ticket são reduzidos a um ao carregar.
- Terreno 904 640 células: +8 % de memória de terreno; `maxCells` documentado.
- Os cortes artificiais da janela sul e a posição das placas são estimativas; a margem real continua além.
- Numeração: a `main` já tem outra 0074 (agentes por tarefa, PR #43); esta é a 0075.

## Resultado
*(preencher após a validação manual)*
- Verificado no navegador (desktop): compra do ticket no balcão (um só), portão do meio abre só com ticket, portões fechados de Hanlan's e Ward's (aviso e barreira sólida), viagem de ida (ticket mantido, barreiras fechadas), passeio de Centreville aos jardins e à praia, volta (ticket gasto, 0 no inventário), terminais conferidos nas capturas.
- Testes: 399 passam (`tests/ferry-ticket.test.js`, `tests/centreville.test.js` novos; testes do V8 ajustados). Conectividade a pé: flood fill de 1 m sobre a colisão real do mundo (água, passarela, cercas, atrações, prédios) a partir do pouso: alcança a roda-gigante, o carrossel, a montanha-russa, o log flume, o labirinto, o jardim Franklin, a praia, a ponte da lagoa e a fazenda; o interior das atrações cercadas e a água ficam inalcançáveis.
- Não verificado: celular real e Safari, toque, FPS em dispositivos fracos, memória em três ciclos de ida e volta (rodada, ver notas), sprint contínuo do dock à praia com teclado.

## Notas posteriores
*(append-only)*
- Spec 0076 (V10): o contorno sul passa a ser a relação 1740345 inteira (os cortes artificiais da janela `SOUTH_WINDOW` deixam de existir), `OPEN_ROUTES` abre as três rotas e a ilha ganha as zonas de Hanlan's Point e Ward's Island. O contrato do ticket não mudou.
- 2026-12-22: spec 0106 (V16–V18) — o ticket de ida e volta passa a custar $2; máximo de 1 mantido.


## Nota posterior · 0246
[0246](0246-rota-da-balsa-apos-comprar-ticket.md) faz a rota consultar o ticket atual: sem ticket leva ao balcão; após a compra leva ao portal de embarque correspondente, mesmo sem movimento, preservando o destino da ilha.
