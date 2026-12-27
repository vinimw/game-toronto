# 0211 · Barraca de cachorro-quente dentro do High Park

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, ui
- **Depende de:** 0106 (economia e consumíveis), 0016 (portão e placa do High Park)
- **Afeta:** 0106 (novo produto e preço), 0016 (cena da entrada)
- **Specs lidas antes de começar:** 0016, 0106, 0204

## Contexto
Pedido do dono: no High Park (dentro do mapa do parque, não na rua), uma barraca de cachorro-quente que vende por US$ 2 e dá 10 minutos de boost de velocidade ao comer.

## Decisão
- Novo produto `hot-dog` (US$ 2, política `consume`) que reaproveita o efeito `meal-boost` já aprovado: 2× de velocidade por 10 minutos, sem empilhar. Não foi criado efeito novo, porque o pedido coincide com a regra da refeição. Minutos são reais (o relógio dos efeitos), como em todo consumível.
- Nova loja `hot-dog-stand` (um produto, compra direta pela tecla de ação: "Buy hot dog ($2)").
- A barraca (`src/hot-dog-stand.js`) é um carrinho vermelho com guarda-sol listrado e placa, na grama ao lado da trilha principal, uns 40 m para dentro do portão norte (−11,6 ; −80 em metros locais), com o balcão virado para a trilha. Ilustrativa, não levantada em campo. Colisão como um muro baixo.
- Entra como setor do streaming do parque (`high-park:hot-dog-stand` em `src/high-park-streaming.js`): carrega só quando ela chega perto. Foi removida da cena de Toronto.
- A loja é registrada na região `high-park` (`setupWorldInteractions` em `src/main.js`), com o brilho dourado e a tecla de ação.
- Link de teste: `?spawn=hot-dog-stand` abre o High Park direto na frente do balcão.

## Revisão 1: seis barracas e entregas no parque
Pedido do dono: mais 5 barracas espalhadas pelo caminho, que aparecem no mapa do High Park para traçar rota, e trabalhos simples de entrega no parque (um ao lado da primeira barraca, mais dois espalhados).
- `STANDS` (`src/hot-dog-stand.js`): seis barracas (a do portão e cinco ao longo da West Road e da Spring Road, a 4 m do eixo do caminho OSM, balcão virado para ele), cada uma com seu setor de streaming, sua loja (`shops.js`) e sua clareira de árvores (`world.js`).
- No mapa aberto do parque, as barracas entram na lista de lugares e ganham o selo de comida (`hotDogStandPlaces`, `map-icons.js`, `local-map.js`); tocar numa delas traça a rota pela rede de caminhos do parque.
- `PARK_JOB_POINTS` (`src/job-points.js`): três pontos de entrega no parque, fora de `JOB_POINTS` para não mexer nas auditorias de Toronto. Distâncias a pé em `src/park-job-routes.js`, gerado por `tools/build-park-job-routes.mjs` (rede de caminhos do parque, 380 a 660 m). Os três oferecem trabalho (o primeiro a ~8 m da barraca do portão) e qualquer um recebe. O mesmo `createJobs` serve a cidade e o parque, com a lista completa de pontos, então uma entrega aceita no parque não se perde ao ir à cidade (só se conclui no parque).
- Links de teste: `?spawn=hot-dog-stand` a `?spawn=hot-dog-stand-6`.

## Alternativas consideradas
- Pontos de entrega dentro de `JOB_POINTS` — descartado: as auditorias e rotas de Toronto (`job-points-audit`, `JOB_ROUTES`) assumem a rede da cidade.
- Efeito novo de 10 min — descartado: duplicaria o `meal-boost`.
- Deixar a barraca na calçada do portão, na cena de Toronto (primeira versão da PR) — descartada: o dono pediu dentro do mapa do High Park. Para isso a região `high-park` passou a registrar essa loja.

## Impactos e riscos
- Um mesh mesclado e uma textura de placa: custo desprezível. A posição é uma constante só (`hotDogStand`); o dono pode pedir outro ponto do parque.
- Teste de preços em `tests/economy.test.js` atualizado para incluir `hotDog:2`.

## Resultado
Seis barracas e três entregas verificadas no jogo (selo e rota no mapa, compra, "?" no parque). Compra verificada no jogo, dentro do parque (US$ 10 → US$ 8, "Meal boost · 2× · 09:48"). Testes: `tests/hot-dog-stand.test.js`. Arquivos: `src/hot-dog-stand.js`, `src/economy.js`, `src/shops.js`, `src/spawn-link.js`, `src/high-park-streaming.js`, `src/main.js`.

## Notas posteriores
*(append-only)*
