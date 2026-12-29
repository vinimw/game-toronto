# 0230 · Rotas no mapa da ilha: caminhos das ilhas, e a balsa na ida e na volta

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-28
- **Área:** mapa, mapa-dados
- **Depende de:** 0199 e 0216 (planejador de rotas), 0076 (Toronto Islands V10: as ilhas ligadas por trilhas reais do OSM), 0075 (ticket de ida e volta), 0183 (`nav-blocked.js`)
- **Afeta:** `src/map-navigation.js`, `src/main.js` (mensagem ao worker), `tools/build-nav-blocked.mjs`, `src/nav-blocked.js`
- **Specs lidas antes de começar:** 0073, 0074, 0075, 0076, 0199, 0216

## Contexto
O dono mandou prints dentro de Centre Island (7259 E, -3591 N e 7320 E, -3593 N) com a rota ao Centre Island Dock desenhada ("Walk 451 m") e pediu para ajustar o mapa da ilha, que ainda "não está traçando rotas".

## Decisão
1. **Causa:** as trilhas das ilhas não estavam na rede que o planejador usa. As ilhas guardam seus caminhos no arquivo da orla (`toronto-waterfront.json`: `island.walks`, `island.bridges` e os de `destinations['hanlans-point']` e `['wards-island']`), onde a cena das ilhas os lê; a rede da cidade só tinha pedaços soltos que cobrem parte de Centre Island. Por isso o Dock e os brinquedos perto dele davam rota e o Hedge Maze, o Franklin Garden, a praia, o Hanlan's Point e o Ward's Island davam "não disponível".
2. **Correção:** `src/route-island.js` entrega esses caminhos ao planejador (a via de serviço de ilha é caminho de pedestre, sem carros). `src/main.js` os manda ao worker junto com os demais. Os trechos que passam por dentro de prédio saem como na 0183: `tools/build-nav-blocked.mjs` gera `BLOCKED_ISLAND` (um trecho de 10 m no Hanlan's Point passava dentro de um prédio).
3. **As ilhas são ligadas a pé** (0076), então de qualquer ponto das ilhas a rota vai a pé a qualquer lugar delas (Centre Island ao Ward's Beach dá 2,9 km).
4. **Da ilha para a cidade:** a rota leva ao cais mais próximo ("Walk 476 m to the Centre Island Ferry Dock."), diz "Take the ferry back to the Jack Layton Ferry Terminal (your ticket brings you back)." e segue com a rota normal a partir do terminal (a pé, metrô, ônibus). **Da cidade para a ilha** (já da 0199): terminal, "Buy a ticket and take the ferry to …", "Then walk to …".
5. **Auditoria:** a lista de pontos de partida ganha um ponto em cada ilha; a verificação lê `via` (terminal ou cais) e confere só a primeira parte, até a balsa.

## Alternativas consideradas
- Criar uma ligação entre as ilhas que o planejador conheça só por balsa: as ilhas já são ligadas por trilhas reais, e a balsa só vale da cidade.
- Montar a rota da ilha com linha reta entre os pontos: nunca desenhamos rota sem caminho (0018, 0199).

## Impactos e riscos
- O planejador ganha ~900 trechos de trilha; a construção do grafo leva alguns centésimos de segundo a mais.
- A volta supõe que o ticket traz de volta por qualquer cais (0076: "uma volta por doca, sem ticket").
- Entre uma ilha e outra a rota é a pé (2 a 4 km); não há balsa entre as ilhas.

## Validação
`tests/route-audit.test.js` (de Centre Island a todas as ilhas, à cidade e da cidade à ilha) e a auditoria de rotas com pontos de partida nas três ilhas: 627 rotas sem falha. Conferido no jogo.

## Resultado
Implementada como acima.

## Notas posteriores
*(append-only)*


## Nota posterior · 0246
[0246](0246-rota-da-balsa-apos-comprar-ticket.md) faz a rota consultar o ticket atual: sem ticket leva ao balcão; após a compra leva ao portal de embarque correspondente, mesmo sem movimento, preservando o destino da ilha.
