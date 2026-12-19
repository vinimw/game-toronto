# 0074 · Balsa jogável e Centre Island (City Expansion V8)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-18
- **Área:** mapa-dados, render, colisão, ui, performance, streaming, transporte (balsa)
- **Depende de:** 0073 (V7, fundação da balsa; PR #42 aberto, esta spec empilha sobre ela), 0072 (waterfront e lago), 0019 (metrô: convenção de interação e chegada validada), 0018 (grade de 200 m), 0043 (CN Tower), 0065/0066 (personagem salvo, não alterado)
- **Afeta:** `tools/fetch_toronto_islands.py`, `tools/extend_terrain_islands.py`, `tools/toronto_islands.py` (novos), `tools/import_toronto_city.py`, `ferry.js`, `ferry-route.js`, `ferry-transport.js`, `ferry-vessel.js`, `ferry-service.js`, `centre-island.js`, `centre-island-build.js` (novos), `toronto-waterfront.js`, `waterfront-geo.js`, `toronto-ground.js`, `toronto-scene.js`, `main.js`, `index.html`, `styles.css`, dados em `public/data/` (terreno, waterfront, 11 setores)
- **Specs lidas antes de começar:** INDEX, 0073, 0072, 0019, 0043, 0065

## Contexto
O V7 deixou o terminal e os destinos desligados ("not running yet"). O V8 liga o primeiro destino: Centre Island, com a travessia animada de ida e volta, um estado de transporte robusto e uma primeira área jogável na ilha. Prioridade pedida: laço de transporte completo e jogável + Centre Island inicial bem acabada, sem expandir demais. (`TORONTO_CITY_EXPANSION_BRIEF.md` e `WORLD_STREAMING.md` não existem no repositório; as specs são a fonte.)

## Decisão
1. **Geografia.** Mesma origem WGS84 (43.65235, −79.465), X leste / Z sul, mesma projeção (`latLonToLocal`/`localToLatLon`/`reprojectLocal`). Caixa documentada da ilha `BOX = (6650, 3150, 7350, 3700)` (700 × 550 m, ao sul do porto, ~2 km de lago). OSM de 2 tiles `-79.3890,43.6150,-79.3690,43.6270` (campos pessoais removidos) → `tools/data/toronto-islands.osm-source.json.gz`; contorno da ilha = relação 11005098; doca = nó 89162403 + prédio 1175136270; rota = way 10427160 (22 pontos, terminal→doca). 11 setores jogáveis `toronto:33..36:15..18` (219 no total). Além da caixa a costa real continua e o mundo termina em água/margem natural (sem muro).
2. **Terreno.** `toronto-terrain.json` ganha 224 linhas ao sul (588 → 812), mesma grade de 8 m e datum, HRDEM 2 m promediado; sem dado → lago 75,0 m. Metadado `islandExtension`. `maxCells` do chão sobe para 900 000.
3. **Água.** O mesmo sistema de água do V6: a ilha é um **furo** no lago (`createWater` aceita `data.islands`; `contains` exclui a ilha, `shoreDistance` conta a margem da ilha) e a malha do lago é triangulada com o furo. Sem renderizador separado.
4. **Ilha jogável** (`centre-island.js`, puro): `shoreAt` (ponto e normal da margem), `dockPlan` (píer de madeira de 30 × 5,2 m perpendicular à margem, berço do lado da água aberta, passarela, âncora de interação, aura), `planIsland` (+ candidatos de chegada em terra, mirante a ~36 m, árvores com sementes), `mainlandDock` (berço do lado do terminal, ao longo da rota). `centre-island-build.js` desenha trilhos, defensas, bolardos, postes, bancos, letreiros ("CENTRE ISLAND FERRY DOCK", "DOWNTOWN TORONTO VIEW") nos lotes compartilhados da zona; colisão registrada uma vez. Vegetação: o `plant()` do V6/High Park; bancos, lixeiras, postes e lojas vêm do OSM nos setores. Zonas por distância agora dependem de x **e** z (`zoneOf(x,z)`); nova zona `island` (480/640 m) com distância própria.
5. **Balsa** (`ferry-vessel.js`): casco loftado, convés principal e superior com trilhos, janelas, passadiço, duas chaminés (simétrica, dupla proa), entrada de embarque, bancos e fileiras de assentos, botes. Original (caixas e um casco), sem dependência nova. 3 níveis de LOD (0–170 m / –520 m / silhueta), 2 materiais compartilhados, ≈ 3,5 mil triângulos no nível 0, esteira (170 pontos, uma baforada a cada 1,6 m). Uma única balsa na cena, atracada na última ponta que alcançou.
6. **Máquina de estados** (`ferry-transport.js`, sem DOM): `idle → selecting → boarding → travelling → arriving → disembarking → completed → idle`, e `error` → recuperação → `idle`. Rota é dado (`{id, path, seconds}`): nova rota não duplica código. `start()` recusa se ocupado (interação duplicada), `close()` só na seleção, `tick(dt)` limita dt a 0,1 s e pausa com a aba oculta, `skip()` acelera ×8 e ainda pré-carrega o destino. Pré-carregamento do destino a 55 % do trajeto (`primeSurroundings`); a chegada espera o carregamento.
7. **Integração** (`main.js`, `ferry-service.js`): auras azuis (as do portão) nos dois terminais; interação E/botão móvel com rótulo "Ferry · …"; modal com as classes do metrô (Centre Island ativo, Ward's Island e Hanlan's Point "not running yet", fecha com ✕/Esc sem viajar); embarque com fade, avatar posto no convés (ponto da balsa, com balanço), controles bloqueados (`ferryBusy`), câmera orbitável, barra de progresso e "Skip crossing"; atraque, pouso validado (`canWalk`, setor pronto, altura finita — candidatos como as saídas do metrô), `gameState.save()`, fade de volta. Falha em qualquer etapa → `recover`: posição válida no terminal, balsa atracada, aviso, `idle`. Ida e volta pela mesma implementação. Duração configurável (`FERRY_TRAVEL_SECONDS = 60`; real 15 min).
8. **Skyline.** Sem código novo: a camada distante do V6/V7 (CN Tower, Rogers Centre, centro) já aparece da ilha e da travessia (verificado nas capturas 04 e 07); não se carrega o centro inteiro.
9. **Dados do V7 preservados.** `FERRY_DESTINATIONS` ganha `toronto` (volta); com `regions: []` o registro volta ao comportamento do V7 (testes do V7 ajustados para esse modo).

## Alternativas consideradas
- Renderizador de água separado para a ilha: rejeitado (pedido: estender o sistema existente).
- Ilha como mundo/região separada com carregamento próprio: rejeitado; o mesmo `SceneManager` e o streaming por setores já fazem carregamento regional independente e descarte, e o salto seria só um teleporte com fade.
- Várias balsas ou balsa pilotável: fora do escopo.
- Câmera cinematográfica automática: ficou a câmera de órbita normal (o jogador olha ao redor).
- Pilares com colisão do casco: a balsa não tem colisão; o avatar é carregado no convés.

## Impactos e riscos
- +11 setores, +224 linhas de terreno (~0,9 MB), +1 arquivo OSM de fonte (~0,3 MB, fora do bundle). Carregamento inicial +~0,5 s (terreno maior).
- **Estimado (rotulado):** comprimento/largura do píer, lado e posição do berço, mirante, posição e copa das árvores, dimensões e cores da balsa, berço do continente, duração da travessia.
- Só Centre Island; Ward's Island e Hanlan's Point seguem desabilitados.

## Resultado
- `npm test`: **383 passam, 0 falham** (15 novos em `tests/ferry.test.js`: fundação WGS84/caixa/projeção, ilha como furo e colisão da margem, terreno estendido, docas e berços, terminais/destinos/modal, configuração da rota, pontos de chegada, conteúdo da ilha, máquina de estados completa, interação duplicada, fechar sem viajar, aba oculta/dt/skip, recuperação de erro em 4 etapas, descarte do navio, viagens repetidas; 2 testes do V7 ajustados).
- Build: `npm run build` e `PAGES_BASE_PATH=/game-toronto/ npm run build` OK; `check-pages-dist` OK.
- **Medido no navegador** (Chrome, GPU Metal, `tools/review/ferry-views.mjs` e `ferry-bench.mjs`, dados em `docs/references/centre-island-v8.json`):
  - Ida e volta completas, 3 rodadas consecutivas (6 travessias, com "Skip"), 0 erros de console, 0 recusas de pouso. Geometrias na GPU estáveis entre rodadas (452 após a ida, 468 após a volta, em todas as 3 rodadas), texturas 33–34, chamadas de desenho idênticas: sem vazamento medido. A heap JS oscila (506–862 MB) por coleta de lixo: inconclusiva.
  - Travessia completa sem skip: 62,7 s no total (60 s de viagem). Embarque (clique → viajando): 83 ms.
  - Desktop 1280×720 balanced, 5 s de amostra: **60 FPS, p99 16,8 ms** em todas as vistas (continente, ilha, na travessia, no mirante; limitado pelo vsync).
  - V8 × V7 nas mesmas vistas do continente (desktop-balanced): chamadas de desenho +1 a +3 (272 × 269 no terminal), triângulos +2,1 % a +3,1 % (1 364 696 × 1 323 443 no terminal), tempo até pronto +0,4–0,5 s (4,57 s × 4,07 s no terminal; 4,90 × 4,44 s em Love Park). mobile-low (4× CPU): 60 FPS, p99 16,8 ms em ambos; triângulos +5 % (639 885 × 606 334); pronto 21,4 × 19,2 s.
  - Na ilha: 174–183 chamadas, 0,83–0,87 M triângulos (desktop); 116–117 chamadas, 0,47 M triângulos (mobile-low).
  - Tempo de carregamento do destino na ida com skip: 8,3 s desktop / 9,3–9,9 s mobile-low; volta 10,6 s / 19–20 s (inclui fade, pré-carga de setores e 3 s de espera).
- Capturas (8, `docs/references/centre-island-v8/`): 01 interação no terminal (aura + botão), 02 seleção de destino, 03 partida, 04 skyline na travessia (CN Tower e centro), 05 chegada em Centre Island, 06 caminhos de pedestre da ilha, 07 mirante com skyline, 08 volta.
- **Não executado / não verificado:** dispositivos móveis reais, Safari; FPS acima de 60 (a captura é limitada pelo vsync da GPU, então não há medida de folga); medição de memória do processo (só contadores da GPU e heap JS); o joystick móvel e o teclado durante o embarque só foram exercitados pelas funções do jogo, não por toque real; interior da balsa só visto de fora (assentos modelados, mas a câmera não entra); ondulação/rastro em telas `low` não comparados em separado.
- **Problemas conhecidos:** a balsa troca de ponta de forma instantânea ao partir da ilha (é simétrica, imperceptível); a esteira são pontos suaves, não espuma; o vão entre o píer e o casco é de ~0,3 m; Centreville, Ward's e Hanlan's não existem; a ilha termina em costa/água natural logo após a caixa.

## Notas posteriores
*(append-only)*

### Revisão após teste manual (mesma PR, mesma spec)
Dois defeitos relatados pelo usuário e corrigidos:
1. **Terminal: câmera sem espaço.** O ponto OSM do bilhete (7194,5; 1326,5) fica colado à parede do edifício e sob o toldo: a sonda de câmera (`window.cameraProbe`, só em review) mostrou o braço da câmera colapsando a 0 m com pitch 1,56 (personagem escondido). Decisão: o ponto de interação e a aura passam para o deque aberto ao lado (`terminalStandpoint`, deslocamento fixo `TICKET_STANDOFF` = [5,5; 3,5], dentro do alcance do bilhete; câmera a 7 m, pitch 0,23). A chegada da volta usa pontos em torno desse ponto. URL de teste: `?city=7200,1330,0`.
   - Defesa geral: (a) `resolveCamera` não deixa mais um volume em que a âncora já está dentro segurar a câmera (a região colapsada caiu de ~40 pontos para 3 encostados na parede); (b) o pouso de balsa só escolhe pontos em que a câmera tem espaço (`excessiveProximity` falso), como as saídas do metrô.
2. **Viagem: câmera dentro da cabine.** Ela fica na proa (11,6 m à frente do centro) e a câmera orbitava 7 m atrás, dentro da cabine (paredes internas cinzas). Agora: a câmera olha de um dos lados do casco (flanco sul, de frente para o skyline), distância de 11 m durante a viagem (restaurada ao desembarcar ou recuperar), acompanha a proa quando o barco vira, e, se o jogador orbitar para dentro do casco, é elevada acima do teto (`keepCameraOutOfBoat`).
- Verificado no navegador: spawn visível com aura; viagem completa com personagem, barco e skyline; chegada na ilha; volta com skip pousando visível no deque. `npm test`: 384 passam (1 teste novo). Não verificado: toque real em celular.
