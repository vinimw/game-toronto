# 0187 · Passagem por baixo da ponte da Spadina Rd sobre o Nordheimer Ravine

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** mapa-dados, render, camera
- **Depende de:** 0085 (a ponte como tabuleiro), 0072 (`spanDecks`/`buildSpans`, andador do Gardiner), 0134 (decks e `clearUnderDecks`), 0178 (volumes de câmera)
- **Afeta:** `src/toronto-spans.js`, `src/toronto-ground.js`, `src/toronto-corridor.js`, `src/world.js`, `src/toronto-scene.js`, `src/park-camera.js`, `tests/bridge-underpass.test.js`
- **Specs lidas antes de começar:** 0085, 0072, 0134, 0144, 0095, 0178

## Contexto
Em 4382 m E · 3348 N a trilha de cascalho do Nordheimer Ravine termina num paredão de grama sob a Spadina Rd. A rua é a ponte OSM 774660127 (`bridge=yes`, `layer=1`) sobre o vale; o dono pediu que ali fosse uma ponte e que se passasse por baixo.

## Decisão
O chão do jogo tem uma altura só por ponto, e o tabuleiro da 0085 entrava nela (37 m contra 24 m do vale). O gramado e a trilha, desenhados sobre esse chão, subiam o lado do tabuleiro como um paredão, e a personagem não passava.

O tabuleiro vira uma camada (`under: true` no vão da Spadina, em `LAND_SPANS`), como o Gardiner:
- `ground.at` continua com o tabuleiro (rua, calçadas e carros), e `ground.standOn` devolve o vale sob ele (`spans.overhead`, com 3 m de vão livre).
- Um andador (`spans.walker`, `world.city.bridgeWalker`) leva a personagem para o tabuleiro ao pisar nele pelas pontas e a mantém entre os parapeitos só no trecho com parapeito desenhado; por baixo nada do tabuleiro atrapalha. Os parapeitos deixam de ser obstáculo no chão; os pilares passam a ser sólidos.
- Gramado e áreas verdes do setor ficam no vale (`land`); a trilha sob o tabuleiro é mantida (`clearUnderDecks` marca `ground:'land'`, em vez de cortar) e as trilhas do parque (`world.js`) usam `standOn`, menos as de `bridge`.
- Câmera: o piso da câmera é o vale enquanto ela não está no tabuleiro (`stats.cameraTerrain`), e a laje é volume de câmera, para o braço não subir pelo tabuleiro.

## Alternativas consideradas
- Abrir um túnel no tabuleiro/ravina (`trenches`): não resolve, o tabuleiro seguiria como chão.
- Chão em camadas para todo o mapa (0144): grande demais; o mesmo mecanismo serve às próximas pontes (`under: true`).
- Tirar o tabuleiro: a Rota A para a Casa Loma voltaria a mergulhar no vale (0085).

## Impactos e riscos
- Só este vão usa `under`; as outras pontes (Mount Pleasant, Imperial St etc.) seguem como antes. Candidatas parecidas (não alteradas): Lola Rd, Hillsdale Ave W, Chaplin Cres, Imperial St e Eglinton Ave W sobre a Beltline/Allen Rd.
- Teleporte para a rua sobre o vão (`?spawn=` no tabuleiro) põe a personagem no vale: é o mesmo limite do Gardiner; a rota a pé funciona.
- Não mexe em `toronto-overview.json` (a PR 184, dos carros, regrava esse arquivo).

## Validação
- `tests/bridge-underpass.test.js` (altura sob o tabuleiro, trilha sem degrau, subida pelas pontas e parapeitos, trilha mantida) e a suíte (954 testes).
- Capturas no jogo: antes, paredão sob a ponte; depois, vão aberto com a trilha por baixo.

## Resultado
Ver Decisão. Arquivos: `src/toronto-spans.js` (camada `under`, andador, pilares e laje de câmera), `src/toronto-ground.js` (`standOn`), `src/toronto-corridor.js` (trilha e verde no vale), `src/world.js` (andador, trilhas do parque, piso da câmera), `src/toronto-scene.js`, `src/park-camera.js`.

## Revisão 1 (teste do dono)
- Ainda havia uma faixa clara subindo do chão até o tabuleiro, e a mesma faixa na rua sobre a ponte. Era a trilha do Churchill Park, que vem gravada no modelo `churchill-park-near.glb`: o gerador (`tools/landmarks/build-landmarks.mjs`) a assentava no chão com o tabuleiro (`at`). O gerador agora usa `standOn` (o vale sob o tabuleiro) para tudo que o modelo desenha no chão, e o modelo foi refeito (`node tools/landmarks/build-landmarks.mjs churchill-park`). Só a trilha sob o tabuleiro muda.

## Notas posteriores
*(append-only)*
