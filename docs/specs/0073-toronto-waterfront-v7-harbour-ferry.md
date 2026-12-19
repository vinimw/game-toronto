# 0073 · Waterfront leste: Harbour Square, Love Park e Jack Layton Ferry Terminal (City Expansion V7)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-18
- **Área:** mapa-dados, render, colisão, ui, performance, ferry (fundação)
- **Depende de:** 0072 (waterfront V6, PR aberto; esta spec empilha sobre ele), 0018 (grade de 200 m), 0019 (corredor e metrô), 0043 (CN Tower), 0065 (início no portão do High Park)
- **Afeta:** `tools/toronto_waterfront.py`, `tools/toronto_harbour.py` (novo), `toronto-waterfront.js`, `toronto-harbour.js` (novo), `ferry.js` (novo), `toronto-corridor.js` (telhados), `main.js`, `toronto-objectives.js`, setores `toronto_33..36_5..7`
- **Specs lidas antes de começar:** INDEX, 0072, 0019, 0043, 0065, 0068 (metrô)

## Contexto
O V6 termina em x≈6780 (York St). O V7 leva o mundo contínuo para leste até a Harbour Square: Love Park, Jack Layton Ferry Terminal e a ligação com Lower Simcoe, Queens Quay W, York St e Bay St. Não inclui V8, Toronto Islands nem viagens de balsa.

## Decisão
1. **Dados.** Nova caixa `BOX_V7 = (6780, 1100, 7400, 1600)` (x, z em metros locais; origem 43.65235, −79.465) ao lado da caixa do V6; a fonte OSM do V6 já cobria a área (sem novo download). O lago continua um sistema único (margem OSM 22952597, mesmo material de água). 24 setores do waterfront, 208 jogáveis; setores 33–36 × 5–7 refeitos. Dados em `toronto-waterfront.json` (`harbour`).
2. **Love Park** (way 35893783): lagoa em forma de coração, grama, caminhos do OSM (footway fechada 1290753869), bancos curvos com 4 aberturas, postes, árvores, canteiros; colisão `harbour:pond` com borda de pedra. A lagoa não existe no OSM: tamanho e centro **ESTIMADOS** (maior coração que cabe no espaço livre, evitando o canteiro redondo).
3. **Harbour Square.** Promenade da beira d'água com bancos, vasos e postes (poucos, espaçados 24 m), reaproveitando bolardos e deck do V6, estendidos até x<7700.
4. **Jack Layton Ferry Terminal** (relação 2248865, 9 Queens Quay W): cobertura (aba) com furo, fascia, postes (colisão só nos postes), letreiro, 4 portões fechados, cerca de embarque visível (guarda-corpos, sem parede invisível), bancos de espera, plataformas de madeira por berço. Alturas, plataformas, filas e o trecho da cerca a leste dos portões são **ESTIMADOS**.
5. **Telhados (`building=roof`).** Em todo o corredor passam a ser atravessáveis: só os postes dos cantos são sólidos, e postes sobre um caminho mapeado são omitidos. Corrigiu o bloqueio do trajeto terminal → Love Park (guichê/cobertura em 7197, 1328). Teste de colisão de prédios ignora telhados.
6. **Fundação de balsa (`src/ferry.js`).** `FERRY_TERMINAL_ID`, destinos `centre-island`, `wards-island`, `hanlans-point` (relações OSM), âncoras de interação (raio 4,5 m), pontos de embarque/chegada (berths), rotas em config. **Todos desabilitados**: botões cinza, "Ferries to the Toronto Islands are not running yet." `ferryTrip` recusa destino desconhecido, desabilitado ou região não carregada (nunca teleporta para região descarregada). Geometria, colisão, interação e transporte em módulos separados; reaproveita o vocabulário do metrô (estações/entradas).
7. **Jogo.** Descobertas `love-park`, `harbour-square`, `jack-layton-ferry-terminal` (texto em inglês). Sem memórias novas.

## Alternativas consideradas
- Modelo 3D de balsa e interior do terminal: fora do escopo (V8); só a fundação.
- Lagoa a partir de foto/satélite: proibido/dependente de licença; ficou paramétrica e rotulada ESTIMADA.
- Telhados sólidos com buracos nos caminhos: frágil; postes sólidos são mais fiéis e simples.
- Cerca invisível no cais: rejeitada (barreiras visíveis).

## Impactos e riscos
- +6 setores jogáveis a leste; carregamento por distância (zona `harbour` 480/640 m).
- A cerca de embarque ficou a leste dos portões como linha estimada; se o usuário notar que o terminal real difere, ajustar `FENCE_EAST`.
- Safari iOS e Chrome Android reais **não foram testados** (só perfis emulados no Chrome desktop).

## Resultado
- `npm test`: 368 passam (13 novos em `tests/harbour.test.js`: âncoras por ida e volta WGS84, reprojeção, lagoa/colisão, caminhos livres, berços/portões/cerca, margem, setores e lago único, grafo de pedestres nos dois sentidos, descobertas, balsa desabilitada, regressão V6, carga/descarga/dispose da zona); importador Python 14 OK.
- Build: `npm run build` e `PAGES_BASE_PATH=/game-toronto/` OK; `check-pages-dist` OK.
- Caminhada no navegador (Chrome, `tools/review/waterfront-walk.mjs`), ida: Harbourfront Centre → Love Park (544 m) → Harbour Square (329 m) → terminal (137 m); volta: terminal → Harbour Square (170 m) → Love Park (356 m) → Harbourfront Centre (548 m). Todas passaram.
  - desktop-balanced: 60 FPS, p99 17 ms, 0 travadas (12 travadas/3 replanos no trecho terminal→Harbour Square, resolvidos).
  - mobile-low: 57–60 FPS, p99 17 ms, 0–8 travadas, 124–239 chamadas de desenho, ~0,7–0,8 M triângulos.
  - Linha de base V6 (spec 0072): desktop 60 FPS; mobile-low 58 FPS, p99 17 ms. Sem regressão mensurável.
- Capturas (7 vistas, `tools/review/waterfront-views.mjs`, vistas 15–21): transição V6→V7, Love Park aérea e na altura do jogador, promenade da Harbour Square, entrada e docas do terminal, ligação com o waterfront existente.
- Não verificado: dispositivos móveis reais; trajeto do cais até o fim dos berços (cerca fecha o acesso à água, por projeto); detalhe visual do interior do terminal (só a geometria do OSM + cobertura).

## Notas posteriores
*(append-only)*

- 2026-12-18 (teste do usuário): o chão da Harbour Square aparecia marrom liso com só alguns trechos de tábua. Agora todo o solo aberto a até 42 m da margem (fora de parques, jardins e gramados) é deque de madeira com a textura de tábuas (`boardwalk` em `toronto-waterfront.js`, lote `walkBoards` assentado no relevo, abaixo das ruas e dos caminhos de pedra). As praças de madeira do setor (cor chapada) passam a ser ignoradas nessa caixa (`toronto-corridor.js`). Extensão ESTIMADA.
- 2026-12-18 (V8, spec 0074): os destinos deixaram de estar todos desligados. Centre Island está ativo (ida e volta); Ward's Island e Hanlan's Point seguem desabilitados. `ferryRegistry(city,{regions:[]})` reproduz a fundação do V7 (os testes do V7 passam a usar esse modo) e `FERRY_DESTINATIONS` ganhou `toronto` (a volta).
