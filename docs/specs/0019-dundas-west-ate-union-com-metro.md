# 0019 · De Dundas West até Union Station a pé, com metrô TTC e o distrito da CN Tower reservado (Toronto City Expansion V4)

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** mapa-dados, render, ui, performance, assets, build-tooling, memorias
- **Depende de:**
  - 0001: origem e projeção únicas, colisões, regiões;
  - 0005: carregamento real;
  - 0015: cena Toronto, chegada persistente;
  - 0016: portal por aura no portão;
  - 0017: arte de ruas e prédios, entorno, árvores;
  - 0018: setores de 200 m, estações Keele e Dundas West, relevo HRDEM, precedência de calçadas, mapa global.
- **Afeta:**
  - dados: `tools/fetch_toronto_sources.py` (corredor OSM em blocos, 3D Massing, Centreline), `tools/import_toronto_city.py`, `tools/import_terrain.py`; novos `public/data/toronto-sectors/*.json`, `toronto-skyline.json` e `toronto-terrain.json` maior;
  - cena: `src/toronto-scene.js`, `src/toronto-sectors.js`, `src/world.js` (só `toronto-city`), `src/world-obstacles.js` (obstáculo poligonal), `src/movement.js` (área caminhável por setores);
  - estações: `src/toronto-stations.js`, novo `src/ttc-network.js` (registro, linhas, rotas), novo landmark `src/union-station.js`;
  - interface: `src/local-map.js`, `src/main.js`, novo `src/metro.js` (portais, mapa esquemático), novo `src/settings.js` (painel Config), `src/toronto-objectives.js`, `src/game-state.js` (descobertas no progresso salvo);
  - ferramentas: `tools/check-pages-dist.mjs`, `tools/review/`.
  - O High Park, a estação High Park, Keele e Dundas West ficam como estão.
- **Specs lidas antes de começar:** INDEX, 0001, 0015, 0016, 0017, 0018

## Contexto
O pedido "Toronto City Expansion V4" estende Toronto de Dufferin até Union Station:
- Linha 2: Dufferin → Ossington → Christie → Bathurst → Spadina → St George;
- Linha 1: St George → Museum → Queen's Park → St Patrick → Osgoode → St Andrew → Union.

O mundo deve continuar contínuo e caminhável. O pedido também prevê viagem rápida pelo metrô TTC e prepara, sem construir, o distrito da CN Tower para a V5.

### Auditoria da `main` (`dbc2243`, PR #28 mesclado)
- **Implementado:**
  - High Park;
  - cena Toronto do portão até Dundas West, com 84 setores (36 jogáveis);
  - estações High Park, Keele e Dundas West, com chegadas em `progress.arrivals`;
  - mapa global e relevo HRDEM.
- **Não existe:**
  - Lansdowne e Dufferin;
  - registro de estações, MetroPortal, mapa esquemático TTC e viagem rápida. O único portal é a aura do portão do High Park, que troca de cena.
- **Escolhas do usuário** (2026-12-10):
  1. A V4 inclui o trecho Dundas West → Lansdowne → Dufferin. Sem ele, o mundo não seria contínuo.
  2. A V4 cria o sistema mínimo de metrô.
  3. Tudo vai num PR único, com commits por fase.

### Limitação da arquitetura atual
A cena jogável da 0018 é um arquivo global de 850 KB, com 1,45 km × 0,5 km. Ruas, meio-fio, pintura, mobiliário, estações e todos os obstáculos são montados de uma vez na chegada.

O corredor da V4 tem cerca de 4,3 km de Bloor e 2,7 km de centro, com prédios muito mais densos. Montar tudo de uma vez não cabe no orçamento de carga nem no do mobile.

## Decisão
1. **Fontes e precedência**
   - **OSM** (ODbL), baixado em blocos de cerca de 400 m pela API 0.6 ao longo do corredor (`osm-corridor`), sem metadados de contribuidor.
     - O Overpass recusou este cliente, por isso a API 0.6, a mesma do pipeline atual.
     - O OSM é a fonte da geometria: ruas, calçadas, travessias, contornos de prédio, entradas de estação e pontos de rua.
   - **Toronto 3D Massing 2025** (Open Government Licence – Toronto): só a **altura** dos prédios. Cada contorno OSM recebe a altura do polígono do Massing que mais se sobrepõe a ele (sobreposição ≥ 50 %).
     - Precedência da altura: Massing, depois `height` do OSM, depois `building:levels`, depois a tipologia.
     - O contorno continua sendo o do OSM, para que prédios e ruas venham da mesma fonte, sem misturar coordenadas.
   - **Toronto Centreline** (OGL – Toronto): só validação de topologia. Cada via de carro do OSM no corredor é comparada com a Centreline. A contagem de vias sem par e de nomes divergentes vai para o relatório do importador. A geometria do OSM é a que se usa.
   - **Sidewalk Inventory** e **Street Tree Data**: como na 0018. Precedência das calçadas: geometria OSM, depois tags OSM, depois inventário.
   - **HRDEM**: o mesmo MNT e o mesmo zero do High Park, num recorte maior, de 8 m.
2. **Área jogável por setores**
   - A área nova é o conjunto de setores de 200 m que ficam a até 180 m dos eixos OSM de:
     - Bloor St W (de Dundas West até Avenue Rd);
     - Queen's Park e Queen's Park Crescent;
     - University Ave;
     - Front St W (de University até Bay).
   - O corredor vem dos dados, não de uma linha inventada.
   - O recorte jogável da 0018 continua como está. A área nova começa onde ele termina, sem sobrepor.
   - O entorno (setores de contexto) vai até 500 m do corredor.
   - Os setores do distrito da CN Tower ficam com estado `reserved` (V5).
3. **Setores jogáveis completos**
   - Cada setor novo tem um arquivo próprio (`public/data/toronto-sectors/<id>.json`) com prédios (contorno, partes, altura), ruas e calçadas recortadas, pontos de rua, áreas verdes e árvores.
   - Ao carregar o setor, a cena monta:
     - asfalto, calçadas, pintura, esquinas e meio-fio, com os mesmos construtores da 0017/0018;
     - mobiliário, árvores, prédios e o chão do setor.
   - Ao carregar, o setor também **registra a colisão**: polígonos de prédio, troncos e mobiliário. Ao descartar, ela é removida.
   - A área caminhável é o recorte da 0018 mais os setores jogáveis.
     - Não se anda para dentro do contexto. A borda do mundo é uma calçada real que termina, não uma parede no meio da rua.
   - Um setor jogável ainda não montado (falha ou atraso) bloqueia a passagem até ficar pronto. A personagem nunca anda por cima de um prédio sem colisão.
4. **Nível de detalhe**
   - Prédios de até 300 m da personagem: fachada completa.
   - Prédios além disso: silhuetas. Um arquivo leve (`toronto-skyline.json`) traz os prédios altos (≥ 30 m) de todo o corredor e do entorno como prismas simples, num lote único sempre visível.
     - Isso mantém o skyline do centro de longe e não custa colisão.
   - O plano distante da câmera vai de 1600 m para cerca de 4000 m, só na cena Toronto.
   - A névoa continua escondendo a borda do chão.
   - **Floating origin:** não entra. O ponto mais distante (Union, cerca de 6,8 km da origem) dá precisão de cerca de 0,5 mm em float32, sem tremor visível.
5. **Estações** (13 novas): Lansdowne, Dufferin, Ossington, Christie, Bathurst, Spadina, St George, Museum, Queen's Park, St Patrick, Osgoode, St Andrew e Union.
   - Posição e entradas vêm dos nós OSM `railway=subway_entrance` e dos prédios de estação. A ordem e os nomes são conferidos no site do TTC.
   - Cada entrada tem uma estrutura reconhecível (pavilhão, escada com cobertura ou porta em prédio), virada para a calçada pela via OSM que chega nela.
   - Cada estação tem placa TTC, colisão sólida e um ponto de chegada seguro do lado de fora.
   - Estações com arquitetura própria ganham peça específica (pelo menos St George e Union). As outras reaproveitam o sistema modular, sempre na posição real.
6. **Metrô TTC (sistema mínimo, novo)**
   - **Registro** (`ttc-network.js`): as 17 estações, de High Park a Union, com linha, ordem e entrada principal.
   - **Grafo:** Linha 2 e Linha 1, com baldeação em St George. Spadina e Bloor–Yonge ficam marcadas como baldeações futuras, sem trecho novo.
     - Uma rota de Dufferin a Union passa por Linha 2 → St George → Linha 1. Nunca existe ligação direta.
   - **MetroPortal:** a aura azul da 0016, reaproveitada, perto da entrada principal real. Ao tocá-la, abre o mapa esquemático TTC.
     - O mapa esquemático é separado do mapa geográfico e não distorce coordenadas.
     - Destinos possíveis: estações implementadas e já **descobertas**, a pé ou de metrô. As outras aparecem, mas indisponíveis.
   - **Viagem:** é uma transição curta dentro da mesma cena, sem troca de cena:
     1. carrega os setores em volta do destino;
     2. coloca a personagem na chegada segura do lado de fora da entrada, virada para a rua.
   - **Persistência:** a descoberta fica em `progress.arrivals` (os ids da 0018 continuam valendo). Nada vai para o álbum nem para as memórias.
7. **Union Station**
   - Fachada histórica pela geometria do contorno OSM, com colunata, janelas, pedra clara e entradas principais na Front St W. É uma peça procedural em Three.js, mais detalhada que um prédio comum.
     - O Blender não está instalado nesta máquina, por isso não há GLB.
   - As entradas do metrô TTC são distinguidas do terminal ferroviário: o portal fica numa entrada TTC verificada no OSM.
   - Não há interior.
   - **Objetivo "Chegar à Union Station":** é cumprido ao chegar a pé na aproximação externa.
     - Registra a descoberta, habilita a Union como destino, mostra uma mensagem discreta e deixa a personagem do lado de fora.
8. **Distrito da CN Tower (reservado para a V5)**
   - Contornos e posições OSM de CN Tower, Bremner Blvd, SkyWalk, Rogers Centre, Ripley's Aquarium, Metro Toronto Convention Centre, Roundhouse Park e ferrovia entram só como dados de setor `reserved`.
   - A CN Tower aparece apenas como **silhueta provisória** leve na posição real, para o skyline, e é documentada como placeholder.
   - O distrito não é caminhável nem aparece como concluído no mapa.
9. **Mapa global**
   - Passa a mostrar o corredor inteiro, as estações novas, os limites de distrito e a Union como destino principal.
   - A CN Tower aparece como marco futuro.
   - O mapa enquadra a área perto da personagem, para não virar uma faixa ilegível de 7 km.
10. **Evidências**
    - O Review Export da V4 traz capturas, as caminhadas com o `PlayerController` real (leste de Dundas West → St George → Union → volta), uma viagem de metrô e as métricas de FPS e triângulos nos perfis desktop e mobile emulado.

## Alternativas consideradas
- **Ampliar o arquivo global da 0018.** Descartada: dezenas de MB e uma montagem inicial de segundos, sem caber no mobile.
- **Usar a geometria do 3D Massing como prédio.** Descartada: misturaria contornos da Prefeitura com ruas do OSM, que não batem ao centímetro. A regra é não misturar sistemas de coordenadas.
- **Usar a Centreline como fonte das ruas.** Descartada: as calçadas, travessias e tags do OSM dependem do traçado do OSM.
- **Floating origin.** Descartada nesta escala (ver decisão 4).
- **Viagem de metrô como troca de cena.** Descartada: o mundo é um só, e a troca de cena quebraria a continuidade pedida.
- **Liberar todos os destinos sem descoberta.** Descartada: o pedido manda habilitar a Union como destino ao chegar nela. Destinos por descoberta são consistentes com isso.

## Impactos e riscos
- **Tamanho dos dados:** o OSM bruto do corredor é arquivado comprimido em `tools/data/`. O Pages recebe só os arquivos de setor, que precisam de teto por arquivo no `check-pages-dist`.
- **Mobile:** sem montagem parcial, um setor do centro pode ter centenas de prédios.
  - Mitigação: etapas por tarefa como na 0018, fachadas simples além de 300 m e o skyline em lote único.
- **Colisão por setor:** se um setor falhar, a passagem fica bloqueada (decisão 3). Isso é preferível a atravessar prédios.
- **Progresso salvo:** os ids novos de chegada só se somam aos que já existem; nenhum muda.
- **Câmera e personagem:** o controle, a câmera e a animação não mudam.
- **High Park:** não carrega nada do centro (são cenas separadas).

## Resultado
Implementado no branch `feat/toronto-union`, em commits por fase (dados; corredor jogável com estações e Union; metrô, objetivo e mapa; evidências).

**Dados** (`import_toronto_city.py`, `toronto_corridor.py`, `fetch_toronto_sources.py`)
- 352 setores: 163 jogáveis (131 do corredor V4, os outros da 0018), 165 de contexto, 21 `reserved` (distrito da CN Tower e marcos da V5).
- 5.089 prédios no corredor: altura do 3D Massing em 4.444, `height` OSM em 11, só `building:levels` em 634; 1.836 partes (`building:part`). Uma parte vai para o setor do prédio que a contém (a colunata e os salões da Union cruzam três setores).
- Centreline: 97,5 % dos metros de via de carro do OSM têm par (64.023 de 65.676 m); a lista de nomes divergentes fica no relatório do importador (`corridor.centreline`).
- Registro de 13 estações (`corridorStations`), com as entradas OSM e o ponto de chegada a 2,4 m da entrada principal, na direção da via de carro mais próxima.
- `toronto-overview.json` (ruas e calçadas do mapa) e `toronto-skyline.json` (2.290 prédios ≥ 30 m e o placeholder da CN Tower) são arquivos próprios; o `toronto-city.osm.json` fica em cerca de 0,9 MB.
- Os arquivos dos setores ficam em `public/data/toronto-context/` (o mesmo lugar da 0018, com `playable: true`), não numa pasta `toronto-sectors/` nova como dizia a decisão 3: o manifesto e o `check-pages-dist` já os aprovam.

**Cena**
- Setor jogável do corredor (`toronto-corridor.js`): chão do setor, ruas, meio-fio e esquinas (uma esquina é desenhada só pelo setor que contém o ápice), pintura, mobiliário, verdes, trilhos, prédios (Massing; cívicos em pedra clara; escritórios altos com fachada de vidro), casas, árvores (OSM e City, espaçadas a 5 m, longe de ruas e coisas) e entradas TTC. Colisão poligonal dos prédios, do terreno ferroviário, de troncos e mobiliário entra ao montar e sai ao descartar; o mesmo com os obstáculos da câmera.
- Postes de iluminação: os mapeados no OSM; onde o setor não tem nenhum, postes ilustrativos a cada 36 m nas duas calçadas das vias principais.
- Área caminhável: a caixa da 0018 ou um setor jogável do corredor **montado**. Um setor ainda não montado bloqueia.
- Chão: um ladrilho por setor (os triângulos de `at()`) e um chão distante grosso (32 m) logo abaixo.
- Skyline: um mesh por setor, escondido enquanto o setor está montado em detalhe (a decisão 4 dizia "lote único sempre visível": com um lote só, o prisma e o prédio detalhado se sobrepõem). Plano distante 4.200 m e névoa até 3.600 m só com o corredor.
- Estações: pavilhão no contorno OSM (`train_station`), porta com moldura e placa na fachada quando a entrada está no contorno de outro prédio, e escada com cobertura de vidro na calçada nas outras. Placa TTC e nome; colisão sólida.
- Union Station (`union-station.js`): contorno OSM 14744491 e suas partes (24 colunas, salões com altura, marquises); calcário claro, janelas, cornija, entablamento e nome no friso voltado para a Front St. As paredes do contorno geral param na colunata e onde um salão mapeado já tem parede. O portal TTC fica na escada da Front St (nó 3694497652), não numa porta do terminal ferroviário.
- CN Tower: silhueta provisória sem colisão na posição OSM, 553 m, marcada `placeholder-v5`.

**Metrô** (`metro.js`, `ttc-network.js`)
- O registro tem 16 estações (3 da 0015/0018 e 13 da V4), não 17 como dizia a decisão 6.
- Aura de portal na calçada em frente à entrada principal de cada estação; tocá-la oferece "Metrô · <estação>".
- Mapa esquemático (Linha 2 de oeste para leste, Linha 1 de St George até a Union), com a baldeação marcada. A rota aparece como "Linha 2 até St George · Linha 1 até Union".
- **Iteração (pedido do usuário, 2026-12-10):** o metrô leva a qualquer estação construída, mesmo sem descoberta a pé. Isso é a flag `metroAllStations` (ligada por padrão) no novo painel **Config** (botão ⚙ no topo, `settings.js`), salva em `toronto-live-settings-v1`, separada do progresso. Desligada, volta a regra da decisão 6: só estações já descobertas. O painel é o lugar das próximas flags desse tipo.
- A viagem fica na mesma cena: escurece, monta os setores num raio de 260 m da saída, coloca a personagem na chegada segura (ou no ponto livre mais próximo, até 6 m) virada para a entrada e clareia.

**Objetivo e mapa**
- As 12 estações intermediárias da V4 são descobertas no caminho (mensagem curta). O objetivo depois das estações da 0018 é "Chegar à Union Station". Tudo fica em `progress.arrivals`; nada vai para o álbum.
- O mapa tem dois enquadramentos: 1,6 km em volta da personagem ou o corredor inteiro (botão). Mostra os setores jogáveis, o distrito da CN Tower hachurado, os três grupos de distrito, as estações, a Union com estrela e a CN Tower como marco futuro.

**Divergências registradas**
- O shapefile "WGS84" do 3D Massing 2025 está em Web Mercator (EPSG:3857, como diz o `.prj`). É convertido para WGS84 antes do uso.
- As páginas de estação do TTC não listam a ordem da linha. A ordem vem das relações de rota OSM 102386 (Linha 2) e 102388 (Linha 1).
- Osgoode: o TTC lista uma entrada no canto nordeste que o OSM não tem. Valem as entradas do OSM.
- Spadina: na rede real também é baldeação (Linha 1). Fica registrada como baldeação inativa; a única ativa aqui é St George.

**Evidências** (`tools/review/union-walk.mjs`, controle real, sem teletransporte):
- mobile-low, St George → Union a pé: passou. 3,7 km em 426 s, 57 fps, p99 17 ms, 1,07 M triângulos, 25 setores ativos, 136/123/0 cargas/descargas/falhas, build máx. 486 ms, 0 travamentos, 0 erros.
- desktop-high, Dundas West → St George → Union → volta: travou em 1,3 km (Bloor, entre uma lixeira e a esquina de um prédio). A colisão estava certa; o roteiro do teste seguia um ramo sem saída do OSM. Corrigido no planejador (`c5298ac`); a nova rodada e as 12 capturas estavam em andamento quando o PR foi aberto.
- Correções que vieram das rodadas: só os trilhos são sólidos e abrem onde ruas e calçadas cruzam (a área ferroviária do OSM fechava a calçada da Bloor); árvores a 1,1 m de lixeiras e postes.
- `npm test`: 279/0. `npm run build` e `check-pages-dist`: ok.

## Notas posteriores

- A [0084](0084-minimapa-web.md) reutiliza esta cartografia no minimapa e amplia o diálogo aberto pela tecla M.
*(append-only)*

- 2026-12-22 · [0111](0111-mapa-das-estacoes-de-metro.md) — O mapa esquemático em lista da decisão 6 vira um diagrama SVG da rede (Linhas 1, 2 e 4). A viagem e as regras de destino não mudam.

- 2026-12-10 · [0041](0041-acabamento-de-cruzamentos.md) — Os setores do corredor recebem o acabamento atualizado pelo gerador compartilhado de vias.
- 2026-12-10 · [0043](0043-distrito-da-cn-tower.md) — A decisão 8 é substituída: os setores `reserved` do distrito da CN Tower passam a jogáveis, o placeholder da torre sai do skyline e do mapa, e a Union deixa de ser a última chegada (a seguinte é `cn-tower`). Caminhos sobre o deck de um marco (`overhead`) não abrem mais a ferrovia por baixo; os demais cruzamentos continuam como antes.

- Nota (2026-12-10, spec 0043, revisão 5): volumes OSM repetidos não são mais desenhados em duplicidade (`trimNested`), volumes elevados (`building:min_level`/`min_height`) começam na altura deles e o plano próximo da câmera no corredor passa a 0,3 m (paredes piscando). Decisões desta spec mantidas.
- 2026-12-17 — Spec 0072: os setores das linhas 7–8 entre o Music Garden e a York St passaram a jogáveis (waterfront) e o relevo cresceu 45 linhas para o sul.
- 2026-12-19: spec 0077 (V11) estende a rede: Line 1 em U até St Clair West e Eglinton, Line 2 até Bloor–Yonge (baldeação ativa); Eglinton e St Clair West são destinos jogáveis; o terreno cresce ao norte (`northRows`).

- 2026-12-20 — [0083](0083-chinatown-v15.md): novos eixos do corredor (Spadina Ave, Dundas St W, Baldwin St, McCaul St) levam o corredor a Chinatown a partir da St Patrick; os setores aprovados da University Ave não mudaram (só `28:0`/`28:1` ganharam prédios que faltavam no download e alguns ganharam a marca `chinatown`).
- 2026-12-22: a [spec 0113](0113-union-station-sem-travar-e-carros-na-front.md): o exterior da Union (decisão 7) ganha o corpo atrás das colunas, a loggia e o nome voltado para a Front St.
- 2026-12-22 — [0112](0112-tela-de-viagem-do-metro.md): a viagem de metrô ganhou tela própria, escrita para a origem e o destino. A escolha da estação e a chegada não mudaram.
- 2026-12-22 · [0114](0114-riverdale-park-por-do-sol.md): a Linha 2 segue até Broadview (Sherbourne e Castle Frank só no mapa); Riverdale Park é uma área destacada, e o corredor ganha `OPEN_PARKS` e uma faixa de skyline a leste.
- 2026-12-23: [0120](0120-sons-da-casa.md) acrescenta "Sounds" e "Volume" ao Config.
- [0123](0123-postcard-da-memoria-da-cama.md): o jogo passa a começar em casa, na Parkwood; o primeiro objetivo é o lugar não visitado mais próximo.

- 0238 substitui o interruptor metroAllStations por viagem sempre liberada a todas as estações construídas/conectadas; preferência antiga false é ignorada.


## Nota posterior · 0248
[0248](0248-acesso-e-sinalizacao-dos-portais.md) habilita os três acessos mapeados de St Clair West, ajusta o afastamento dos dois adicionais e de quatro entradas adicionais de Sheppard–Yonge e reforça a indicação de interação do metrô. Portas OSM, chegada principal e regras da introdução são preservadas.
