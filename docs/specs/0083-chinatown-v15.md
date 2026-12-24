# 0083 · Chinatown (Spadina & Dundas), Baldwin Village e Street Grill Bar (Toronto V15)

- **Status:** implementada (validação manual do dono pendente; fachada do Street Grill Bar aguarda a referência preferida do dono)
- **Data:** 2026-12-20
- **Área:** mapa-dados, render, colisão, ui, performance, assets
- **Depende de:** 0019 (corredor V4: University Ave e St Patrick), 0043 (pipeline de landmarks), 0077 (fonte mesclada `under` e eixos com faixa de latitude), 0080 (links `?spawn=`), 0081 (padrão de âncoras e descoberta)
- **Afeta:** `tools/fetch_toronto_chinatown.py` (novo), `tools/data/toronto-chinatown.osm-source.json.gz` (novo), `tools/import_toronto_city.py`, `tools/toronto_corridor.py` (`AXES`, `CHINATOWN_BOX`, `LANDMARKS`), `public/data/toronto-city.osm.json`, `toronto-landmarks.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*` (31 setores novos jogáveis, 37 arquivos novos de contexto), `src/chinatown.js` (novo), `src/street-grill-bar.js` (novo), `src/toronto-buildings.js`, `src/toronto-corridor.js`, `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `src/local-map.js`, `src/spawn-link.js`, `tools/landmarks/street-grill-bar.mjs` (novo), `tools/landmarks/build-landmarks.mjs`, `tools/landmarks/letters.mjs`, `public/assets/landmarks/street-grill-bar-near.glb`, `tools/check-pages-dist.mjs`, `tools/test_import_toronto_city.py`, `tests/chinatown.test.js`; revisão 1: `src/baldwin-23.js` (novo), `tools/landmarks/baldwin-23.mjs` (novo), `public/assets/landmarks/japanese-yakitori-izakaya-near.glb` (novo); revisão 2: `src/metro.js`; revisão 3: `src/facade-setback.js` (novo), `src/world.js`, `src/spawn-link.js`; revisão 4: `src/toronto-buildings.js`, `tests/facade-setback.test.js` (novo), `tests/toronto-corridor.test.js`
- **Specs lidas antes de começar:** INDEX, 0019, 0043, 0077, 0080, 0081

## Contexto
Task V15 do board (issue #50): um Chinatown reconhecível no mesmo mundo de Toronto, com ruas reais, fachadas de lojas e restaurantes, ida e volta a pé a partir do centro/TTC, e vagas de landmark de restaurante dirigidas por dados, sem inventar quais restaurantes importam para o dono. Adendo do dono: **Street Grill Bar, 20 Baldwin St** como landmark prioritário (só exterior).

## Identificação (fontes)
- **Chinatown**: o eixo é a Spadina Ave entre Queen St W e College St e a Dundas St W entre a Kensington Ave e a Beverley St; o cruzamento Spadina & Dundas é o coração do bairro (OSM: as duas pistas da Spadina, nós 25629241/25629242, cruzam a Dundas). A Spadina é uma avenida dividida, com o canteiro do bonde no meio (`railway=tram` já vem do OSM).
- **Baldwin Village**: Baldwin St entre a Beverley St e a McCaul St (nó 29604716 na McCaul), fileira de casas de dois andares convertidas em restaurantes com pátios na frente.
- **Street Grill Bar**: o nó OSM 11800708015 tem `name=Street Grill Bar`, `addr:housenumber=20`, `addr:street=Baldwin Street`, `cuisine=barbecue;chinese`, `check_date=2026-06-07`. Ele fica dentro do contorno OSM 122168593 (traçado do Bing, 9,6 m de frente, 21,7 m de fundo), que também contém o ponto de endereço da Prefeitura nº 20 (nó 13890103718). Nome e endereço do dono conferem com o OSM; nenhuma fonte pública em conflito foi encontrada.
- **Ligação com o mundo**: a estação **St Patrick** (Line 1, University Ave & Dundas St W) já é jogável (0019). A Dundas St W vai dela para oeste até a Spadina (~800 m); a McCaul St sobe da Dundas até a Baldwin St (~350 m).
- Alturas: City of Toronto 3D Massing 2025 (já arquivado na 0019), cobre o bairro (1 275 peças). Para o nº 20: média 6,4 m.

## Decisão
1. **Dados** (`tools/fetch_toronto_chinatown.py`): 16 tiles da API do OSM na caixa 43,6480–43,6595 N × −79,4040 a −79,3875 O (Queen a College, Bellevue a University), 39 708 elementos. O importador mescla o arquivo **por baixo** dos antigos (`under`, como a 0077) e **ignora as vias que ficam inteiras a leste da McCaul/St Patrick (lon −79,3915)**: os setores aprovados da University Ave continuam com o download deles (uma edição nova do OSM dividiu a John St e ia duplicar a rua). Árvores de rua: o arquivo V4 (alas 10 e 11) já cobre a caixa.
2. **Setores jogáveis**: novos eixos em `AXES` — Spadina Ave (Queen–College), Dundas St W (Kensington–University), Baldwin St (Kensington–McCaul) e McCaul St (Dundas–Baldwin). Regra de sempre (180 m dos eixos). **451 jogáveis** (420 antes; +31), 717 setores no total.
3. **Distrito** (`CHINATOWN_BOX` = `CHINATOWN_BOUNDS` = [5150, −560, 5900, 160] m): os setores do corredor que tocam a caixa ganham `chinatown: true`. Neles:
   - a Dundas St W (secundária) vira rua de lojas como a Spadina (primária), e prédios de até 4 andares na frente delas têm loja no térreo (a regra aprovada fora do distrito não muda);
   - toda loja tem toldo, com paleta própria de faixas e toldos (vermelhos, verdes, amarelos e azuis saturados; nada copiado de uma loja);
   - `src/chinatown.js` desenha pilastras de baias estreitas nas frentes longas, **placas de bandeira** (sem letreiro) nas frentes altas e **bancas de hortifrúti** só onde o OSM mapeia um mercado (`shop=greengrocer/supermarket/convenience/…`), encostadas na fachada, fora de calçadas e meios-fios, e sólidas;
   - o passeio é de concreto do meio-fio até a fachada (12 m do eixo da Spadina/Dundas, 10 m da Baldwin St, para os pátios), como já acontece no Midtown (0077, revisão 1).
   Os nomes nas faixas das lojas são os `name` do OSM, como no resto do corredor. Nada de portal, lanternas, dragões ou outros clichês: só o que as ruas reais mostram (comércio denso, toldos, placas, bancas, o canteiro do bonde).
4. **Street Grill Bar** (landmark `street-grill-bar`, contorno 122168593; vizinhos 122168612, 122168577, 122168585 e 122168596 como `refs`, que continuam nos setores): modelo gerado `tools/landmarks/street-grill-bar.mjs`, só `near` (2 608 triângulos, 144 KB, raio 300 m). Sobrado de tijolo de dois andares com empena voltada para a rua (beiral a 6,4 m, cumeeira a 9,4 m), térreo aberto como frente de restaurante (caixilho escuro, vidro dos dois lados da porta), faixa preta com **STREET GRILL BAR** em letras claras (só o nome em inglês do OSM, `name:en`), o número 20 sobre a porta, duas janelas no andar de cima e uma na empena, pátio de piso na frente (3,6 m, até a calçada) com dois vasos. **Fachada ESTIMADA** pela tipologia da fileira da Baldwin St: nenhuma imagem de referência dessa frente foi usada; o dono deve enviar a referência que preferir.
5. **Colisão**: o contorno é sólido (regra da 0043) e os dois vasos são obstáculos; as bancas são sólidas. Calçadas, ruas, faixas de pedestre, postes e árvores vêm dos setores (OSM e inventário da Prefeitura).
6. **Âncoras** (`content: 'pending'`): `chinatown:spadina-dundas`, `chinatown:spadina-baldwin`, `chinatown:baldwin-village` (Baldwin & McCaul), `chinatown:dundas-mccaul` — vértices de calçadas de esquina mapeadas, fora de prédios e meios-fios, voltados para o cruzamento —, mais `street-grill-bar:entrance` (no pátio, diante da porta) e `street-grill-bar:street-view` (calçada oposta da Baldwin, a vista boa para câmera). Todas entram em `?spawn=`.
7. **Registro de vagas de restaurante** (`CHINATOWN_STOREFRONTS`): `street-grill-bar` preenchida (`status: 'modelled'`, conteúdo pendente para a V19) e três vagas vazias (`chinatown-restaurant-a/b/c`, `status: 'awaiting-owner'`, sem nome, endereço, posição nem landmark, `content: 'blocked'`, `blockedBy: 'owner-references-v19'`). Vaga vazia não gera marcador, descoberta, âncora, modelo nem texto no jogo.
8. **Mapa e descobertas**: distrito "Chinatown · Spadina & Dundas · Baldwin St" no mapa; descoberta de lugar **Chinatown** na esquina Spadina & Dundas (14 m) e descoberta de landmark **Street Grill Bar** na porta (7 m, por fora). Nunca objetivos. Textos em inglês, sem cardápio nem memória.

## Alternativas consideradas
- **Região separada (outra cena) para Chinatown** — Chinatown fica a 800 m da St Patrick, dentro da grade de terreno existente; uma cena nova quebraria a caminhada contínua pedida. Descartada.
- **Mesclar o arquivo novo por cima dos antigos** — trocaria elementos já aprovados (setores da University Ave). Descartada: `under` e o corte a leste da McCaul.
- **Portal, lanternas e enfeites "chineses"** — seriam clichês e não existem nesses cruzamentos. Descartada pela issue.
- **Letreiros em chinês nas placas de bandeira** — o jogo é só em inglês (`.claude/rules/english-only.md`); as placas ficam sem texto e o Street Grill Bar usa o `name:en`.
- **Vagas de restaurante com nomes ou posições provisórias** — seria inventar; as vagas ficam vazias até o dono enviar nomes e referências (V19).
- **Pátio cercado com mesas** — não há referência de que o nº 20 tenha cerca ou mobiliário; ficou só o piso e dois vasos.

## Impactos e riscos
- Dados: 31 setores viraram jogáveis; 14 que eram contexto foram reescritos como corredor; dois aprovados (`28:0`, `28:1`, Dundas St W perto da McCaul) ganharam os prédios e calçadas que faltavam no download V4 (o tile não cobria o lado oeste); cinco aprovados ganharam só a marca `chinatown` (`28:-1`, `29:-3` a `29:0`). Os demais setores aprovados não mudaram.
- O chão de execução nivela também as ruas novas (`overview.roads`, 0080); o modelo do Street Grill Bar é gerado sobre o mesmo chão nivelado (`REGRADED`).
- Desempenho: o GLB é pequeno; o distrito é mais denso em lojas (bancas e placas num único batch por setor).

## Resultado
- **Arquivos**: ver *Afeta*.
- **Testes**: `npm test` → **456/456** em JS (10 novos em `tests/chinatown.test.js`: setores e marca do distrito, cruzamentos reais, identidade do Street Grill Bar e nó OSM dentro do contorno, LOD e Pages, colisão e âncoras livres, links `?spawn=`, vagas vazias sem nada exposto, **ida e volta a pé da St Patrick até as esquinas e a porta**, bancas só em mercados e fora das calçadas, regra de lojas da Dundas só no distrito) e **14/14** do importador em Python. Os testes de metrô, balsa, ilhas e Midtown continuam passando.
- **Builds**: `npm run build` OK; `PAGES_BASE_PATH=/game-toronto/ npm run build` OK; `node tools/check-pages-dist.mjs`: "Pages artifact verified" (inclui `street-grill-bar-near.glb`).
- **Navegador** (desktop, painel interno, dev em `:5176`): `?spawn=street-grill-bar`, `?spawn=street-grill-bar:street-view` e `?spawn=chinatown:spadina-dundas` carregam sem erro de console; a fachada, o letreiro, o número, os vasos e o pátio aparecem; Spadina com toldos e calçada de concreto até as fachadas.
- **Não medido**: p95 de frame e FPS — o painel do navegador roda em segundo plano / renderização por software (2 FPS), então os números não valem. Celular e Safari não testados. Medir em GPU real e no celular antes de expandir o mapa.
- **Limitações**: fachada do nº 20 interpretada (sem referência do dono); a fileira vizinha da Baldwin usa o gerador genérico; o canteiro do bonde da Spadina aparece como trilhos no asfalto, sem bonde; as calçadas seguem o OSM (há cruzamentos sem faixa mapeada); sem comparação aérea contra imagem de referência.
- **Checklist manual do dono**: ir de metrô até St Patrick e andar pela Dundas St W até a Spadina; andar pela Spadina e pela Dundas; subir pela McCaul (ou Beverley) até a Baldwin St e o nº 20; comparar esquinas e a fachada com as referências; conferir que nenhuma vaga de restaurante aparece; voltar à St Patrick; repetir no celular.

## Revisão 1 (retorno do dono na PR #70)
O dono achou o Street Grill Bar "vazio", mandou 4 fotos próprias (só referência de observação; nada copiado do Google) e pediu: o restaurante da frente (23 Baldwin St), os restaurantes da rua iguais aos reais e vitrines com profundidade em vez de parecerem uma imagem.

- **"Vazio" — causa**: o GLB foi regerado com o dev server rodando, e o manifest de assets que o vite injeta na partida ficou velho (`AssetLoadError … street-grill-bar-near.glb`). Não é bug de produção: depois de regerar GLBs, reiniciar o dev server.
- **Street Grill Bar refeito pela foto**: caixa de um pavimento em reboco cinza com platibanda reta; placa vertical preta com letras brancas à esquerda (na foto em caracteres chineses; aqui **GRILL**, porque o jogo é só em inglês); "STREET GRILL BAR" em letras pretas na platibanda; duas vitrines escuras com portas de vidro e pilar central escuro; toldo baixo preto com lanternas vermelhas; pátio de tijolo com cerca baixa de ripas horizontais (com passagem em frente à porta) e cavalete de cardápio em branco. Colisão: 4 trechos da cerca e o cavalete (`patioFence`, `fenceObstacles`).
- **23 Baldwin St modelado** (`japanese-yakitori-izakaya`, prédio OSM 109200491, endereço `addr:housenumber=23`): nome do OSM (POI 11800668431 *Japanese Yakitori Izakaya*; a placa da foto diz "Japanese Tori Izakaya" — fica o nome do OSM) e o *Light café* (POI 5755339813) no mesmo prédio, ambos dentro do contorno. Dois pavimentos de fachada escura com cornija preta, grade branca de quadrados no andar de cima, janela redonda, toldo-barril preto sobre a porta à esquerda, térreo envidraçado, "LIGHT CAFE" na faixa, plaquinha JAPANESE / YAKITORI IZAKAYA, número 23, deck escuro de ripas com floreiras ao longo da borda. Novos `src/baldwin-23.js`, `tools/landmarks/baldwin-23.mjs`, `public/assets/landmarks/japanese-yakitori-izakaya-near.glb`; spawn `?spawn=japanese-yakitori-izakaya` (e `:street-view`).
- **Nomes da rua e arredores**: os letreiros das lojas genéricas já vêm do `name` OSM de cada ponto `storefront` — conferido: J&G Fried Chicken (24 Baldwin), Margarita's Mexican Fiesta (14), BIWON Korean Restaurant, Korean Grillhouse, The Bowl Korean Food e as Tim Hortons existem no OSM. Outros pontos da Baldwin no OSM: Omai Restaurant (21), Valens (19), Baldwin Naturals (16), Wndrlnd, Rooms Coffee. Fachadas por foto além do nº 20 e do nº 23 ficam fora desta PR.
- **Profundidade das vitrines (todas as lojas genéricas)**: em `toronto-buildings.js` o helper `storefront` recua a vitrine 0,42 m, com requadros laterais, sofito, placa do letreiro em caixa (o letreiro senta na placa), pilastras nas pontas e soleira; o toldo ganhou face inferior; a textura da vitrine ficou mais calma (8 itens, 18% de saturação). Alternativa descartada: interiores modelados por loja (custo de triângulos/draw calls em todo o mapa).
- **Letras novas** (`letters.mjs`): J, P, F e 3.
- **Testes**: `tests/chinatown.test.js` com 11 testes (novo: 23 Baldwin com nomes do OSM dentro do contorno, de frente para a Baldwin, LOD, spawn e passagem ≥ 1,2 m nas duas cercas). `npm test` → **457/457** JS e **14/14** Python.
- **Navegador** (`:5176`, reiniciado): `?spawn=street-grill-bar`, `street-grill-bar:street-view`, `japanese-yakitori-izakaya:street-view` e `chinatown:spadina-dundas` carregam; GLBs aparecem; vitrines com recuo visíveis na Spadina. FPS/p95 não medidos (renderização por software).
- **Fica como task separada**: subdivisão das fachadas em várias lojas estreitas por unidade; interiores rasos de verdade (caixas internas iluminadas); fachadas por foto dos vizinhos da Baldwin (J&G, Margarita's, Omai, Valens…); a câmera inicial de `chinatown:spadina-dundas` nasce olhando para baixo, sobre uma pilastra.

## Revisão 2 (retorno do dono na PR #70)
Pedidos do dono: (1) aura de metrô também na saída da St Patrick onde ele estava; (2) o caminho a pé dessa saída até o Street Grill Bar fiel à rua real, com todas as lojas; (3) a calçada colada nos prédios faz a câmera bater nas fachadas — precisa de um espaço razoável, em tudo; (4) branches e PRs com nome convencional de git, nunca `claude/`.

- **Aura nas 4 entradas da St Patrick** (`src/metro.js`): `PORTAL_AT_EVERY_ENTRANCE` (só `st-patrick-station`) e `stationPortals(s)`: além do portal da entrada principal, um portal em cada entrada de rua (NE, SE e 438 University Ave), 2,4 m da entrada em direção à rua mais próxima. O importador grava `toRoad` em cada entrada (`station_registry` em `tools/toronto_corridor.py`). Tocar qualquer aura abre o metrô; a viagem continua saindo pela entrada principal. As outras estações seguem com um portal só (estender a lista é task separada).
- **Spawn novo**: `?spawn=chinatown:st-patrick` — na calçada da saída principal (University Ave, canto NW com a Dundas), de costas para a entrada (`ST_PATRICK_EXIT`, conferido contra o importador).
- **Recuo das fachadas (só área da V15)**: `FACADE_CLEARANCE=1,2 m` (`src/chinatown.js`), aplicado aos setores de Chinatown e ao setor da St Patrick (`toronto:30:-2`). O obstáculo do prédio ganhou `clearance` (`src/world-obstacles.js`), e o centro da personagem fica a 1,55 m da parede, fora dos toldos de 1,35 m: a câmera atrás dela não raspa nem atravessa fachada ou toldo ao andar pela calçada. Alternativas: encolher os footprints (deforma o OSM e abre frestas entre prédios), afastar a câmera da parede (não resolve o toldo, que não é obstáculo de câmera), mudar a calçada (as calçadas do OSM já encostam no prédio, como na rua real). **O global (mapa todo, High Park) fica como task separada**: afeta pontos de chegada, vielas estreitas e âncoras de todas as áreas aprovadas, e precisa de uma varredura própria.
- **Caminho St Patrick → Baldwin 20 com as lojas reais** (dados do OSM; o Street View do dono só como referência):
  - a Dundas St W entre a University e a McCaul tinha as lojas dentro de prédios que o gerador trata como torre (o escritório de 8 andares com Café Plenty, INS Market, Yo Döner, Aaha, A1 Photo Studio…; o Village by the Grange com Subway, Gallery Sushi, I.D.A., Baskin-Robbins, Hagen Hair & Barber; CIBC e Avenue Cafe & Bistro na torre da esquina) e **não mostrava nenhuma loja**. Na área da V15 (`world.v15`) uma torre com lojas ganha um **térreo envidraçado com uma vitrine por loja** (`podium`), e a parede da torre começa acima;
  - **uma vitrine por loja do OSM** (`units`): os pontos de cada fachada viram unidades lado a lado, na ordem ao longo da parede, cada uma com seu toldo e letreiro; antes era um letreiro só por fachada (Krispy Kreme, Burger Bloc, DZO, Baldwin Naturals… sumiam);
  - **loja do outro lado da linha do setor**: o importador também grava o ponto no setor do prédio em que ele está (ou da parede mais próxima, até 3 m), e o gerador aceita um ponto na calçada a até 3 m da parede mais próxima — nunca em dois prédios;
  - **cores nomeadas do OSM** (`building:colour=grey/maroon/brown/white…`, `building:material=stone`) em tons reais na área da V15 (a igreja St. Patrick's de pedra cinza na McCaul, o Rosalie Sharp Pavilion bordô, o sobrado de tijolo marrom dos pubs).
  - Resultado: todas as lojas do OSM a até 35 m da rota têm vitrine e letreiro, menos as que ficam dentro dos marcos já modelados (Street Grill Bar, Japanese Yakitori Izakaya / Light café).
- **Testes**: `tests/chinatown.test.js` com 13 testes. Os novos cobrem as auras da St Patrick (uma por entrada, as outras estações com uma), o spawn, a regra do recuo, e uma grade de 0,5 m com os prédios inflados: da saída da St Patrick dá para chegar às 4 auras, às esquinas, à porta do Street Grill Bar e ao nº 23. As âncoras ficam fora do recuo.
- **Fica como task separada**: recuo global das calçadas; aura em todas as entradas de todas as estações; fachadas por foto dos prédios da rota (pedir ao dono: a torre de escritório da Dundas entre a St Patrick St e a University; o Village by the Grange pela Dundas; a igreja St. Patrick's; o trecho de pubs da McCaul — Village Idiot, Sin & Redemption, DZO; a fileira de Baldwin Village a leste do nº 23); a câmera inicial de `chinatown:spadina-dundas`.

## Revisão 3 (retorno do dono na PR #71)
O dono mandou um print em McCaul St, 5869 E · 388 N: a calçada encostada na fachada de tijolo, com a câmera raspando na parede e nos toldos. Ele também lembrou que tinha pedido o recuo para **todas** as calçadas.

- **Por que o recuo da revisão 2 não resolveu ali**: o ponto fica na área da V15 (setor `toronto:29:-2`, Chinatown) e o recuo de 1,2 m valia: a personagem estava a 2,35 m da parede (prédio OSM 109200476). Mas a **calçada desenhada** (a linha `footway=sidewalk` do OSM) passava a 0,6 m da parede, então o passeio continuava visualmente colado. Além disso, o recuo não cobria a quina entre duas fachadas voltadas para a rua: dava para chegar a 0,94 m da quina.
- **Regra global** (`src/facade-setback.js`, em todos os setores do corredor de Toronto e nos quarteirões da Bloor St W da primeira área do Toronto, spec 0018):
  - `facingEdges`: as paredes de 2,5 m ou mais cuja face externa olha para uma rua de carro a até 30 m. As paredes laterais e de fundo ficam de fora, então vielas e vãos entre prédios continuam abertos.
  - `setbackObstacles`: uma faixa de `FACADE_CLEARANCE = 1,6 m` ao longo de cada uma dessas paredes, mais o canto entre duas delas. O centro da personagem fica a ≥ 1,95 m da parede, fora dos toldos (1,35 m), e a câmera atrás dela não pega parede nem toldo. As portas de estação ficam livres: nenhuma faixa a menos de 2,5 m de uma `subway_entrance`, nem da entrada de uma estação da primeira área.
  - `shiftSidewalks` (corredor): a calçada desenhada vai até essa linha onde passava mais perto, sem chegar mais perto da rua do que o meio-fio permite. O vértice que a calçada divide com uma faixa de pedestres ou com outra calçada vai junto. Na primeira área (Bloor St W na High Park) o desenho da calçada não muda, só a colisão.
  - Substitui o `clearance` por setor da revisão 2, que foi removido de `world-obstacles.js`.
  - O parque High Park (cena própria) não muda: lá quase não há fachadas de rua.
- **Pontos verificados (todo o mapa)**: nenhum spawn de marco, ponto de chegada, saída de metrô ou aura de metrô cai dentro de uma faixa (teste global sobre os ~20 mil trechos). A rota da St Patrick até a Baldwin continua aberta, com as 4 auras, as esquinas e as portas do nº 20 e do nº 23.
- **Spawn por coordenada**: `?spawn=x,z[,yaw]` (por exemplo `?spawn=5869,-388,0`). O HUD mostra x E e −z N. Funciona em qualquer build.
- **Testes**: `tests/chinatown.test.js` com 15 testes. Os novos cobrem a regra do recuo (paredes de frente, vão lateral livre, porta de estação, calçada deslocada, faixa de pedestres que acompanha, meio-fio), a varredura global de spawns, chegadas e auras, a rota da St Patrick com o recuo e o ponto do print (nenhum ponto livre a menos de 1,95 m daquela parede). Também o spawn por coordenada.
- **Limitações**: na emenda entre dois setores a calçada deslocada pode dar um pequeno degrau quando um setor não enxerga o prédio do outro. Onde a calçada não tem espaço até o meio-fio ela fica onde o OSM desenhou, e a personagem caminha mais perto da rua. A câmera inicial dos spawns de esquina continua olhando para baixo (o prédio fica atrás).

## Revisão 4 (retorno do dono na PR #71)
"Ficou exatamente igual": novo print na McCaul St, 5871 E · 383 N, esquina com o Jimmy's Coffee e o Krispy Kreme. A calçada e o asfalto da esquina continuavam encostados na base dos prédios.

- **Não era cache**: a porta 5176 servia a revisão 3 (`/src/facade-setback.js` servido conferido; o servidor foi reiniciado com `--force`).
- **Medido no ponto do print** (distância da borda externa da calçada desenhada até a parede):

  | Prédio OSM | Antes | Depois |
  |---|---|---|
  | 109200430 (Jimmy's / Krispy Kreme) | 0,33 m | 3,44 m |
  | 109200438 | 0,03 m | 3,50 m |
  | 109200476 | −0,22 m (a calçada passava por cima da parede) | 3,47 m |

  Por que a revisão 3 não mudou nada à vista:
  1. A calçada só se afastava onde havia espaço até o meio-fio. Na McCaul não havia, então ela ficou onde o OSM desenha.
  2. A fachada do Jimmy's/Krispy Kreme nem contava como "voltada para a rua": a viela ao lado ficava mais perto do que a McCaul.
  3. O asfalto da viela (OSM a ~1 m da parede) era desenhado até a parede.
- **Correção (mapa todo)**:
  - `insetFacades` (`src/facade-setback.js`): a parede voltada para a rua fica `FACADE_GAP = 3,4 m` atrás da borda da calçada, ou seja, 2 m além do toldo de 1,35 m. Onde o OSM a põe mais perto, o contorno é cortado daquele lado, no máximo 4 m ou 45 % da profundidade do prédio.
  - O vão vira gramado (`setbackLawns`), por cima do piso do boulevard e por baixo da calçada.
  - Uma parede com viela ou garagem desenhada por cima ganha 1 m de folga do asfalto.
  - A fachada voltada para a rua passa a ser a que olha para a rua mais próxima **à frente** dela, e vielas e garagens (`service`) não contam como rua.
  - As lojas continuam presas ao contorno do OSM (`sourcePoints`), então nenhum letreiro se perde.
  - Prédios de estação, coberturas e prédios com porta de metrô mantêm o contorno.
  - Vale no corredor e nos quarteirões da Bloor St W da primeira área.
  - O `shiftSidewalks` da revisão 3 saiu: a calçada volta a ser a do OSM e quem recua é a fachada.
  - A faixa de 1,6 m que mantém a personagem longe da parede continua.
- **Resultado no mapa todo** (12,6 mil paredes de frente com calçada): paredes a ≥ 3,3 m da calçada passaram de 70,9 % para 95,5 %; a ≥ 2 m, de 81,1 % para 97,5 %. 2.892 dos 9.459 prédios do corredor recuaram. As que ficam abaixo são prédios rasos (limite de 45 %) ou prédios com porta de estação.
- **Testes**: `tests/facade-setback.test.js` (novo). Cobre a regra (recuo, gramado, porta de estação, prédio raso, viela) e o mapa todo: ≥ 95 % das paredes a 3,4 m, toldos a 2 m da calçada, ≥ 99 % fora da calçada, e os três prédios dos prints a ≥ 3,3 m. O teste de setor do corredor checa o contorno recuado.
- **Limitações**: prédios geminados recuam cada um pela própria calçada, e pode surgir um pequeno degrau entre vizinhos. Na emenda entre duas áreas do mapa um prédio pode recuar menos, se a calçada da frente estiver na outra área. A fachada recuada não é mais a linha exata do OSM; o contorno original fica guardado.

## Merge com a main (PR #69)
- A main ganhou a spec 0082 (fachadas da Yonge entre Eglinton e Broadway), então esta spec passou de 0082 para **0083**. Arquivo, INDEX, notas posteriores e comentários do código foram renumerados; os comentários da 0082 da Yonge ficaram como estavam.
- `src/metro.js`: os portais extras da St Patrick passaram a usar a lista `portals` da main (as duas portas da Eglinton). A St Patrick fica com `portals = [saída principal, outras entradas]` e `portalSites` substitui `stationPortals`.
- `src/toronto-buildings.js`: as vitrines da Yonge da main (`yongeShopUnits`, `frontageTools`) entram antes das vitrines por loja da revisão 2, no mesmo laço do `prism`.
- Os dados (`toronto-city.osm.json`, `toronto-overview.json`, `toronto-skyline.json`, contextos) foram regenerados com o importador já mesclado.
- O recuo de fachada da revisão 4 também vale para a Yonge da 0082: os índices das paredes não mudam, então as vitrines mapeadas continuam nas mesmas paredes.

## Pendências (até o OK do dono)
- OK do dono para as revisões 1 a 4.
- Nomes e referências dos outros restaurantes de Chinatown (vagas `chinatown-restaurant-a/b/c`): V19.

## Notas posteriores
*(append-only)*
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md) (revisão 1): coberturas (`building=roof`) não recebem mais a faixa de recuo das fachadas.
