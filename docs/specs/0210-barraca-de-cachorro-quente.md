# 0210 · Barraca de cachorro-quente no portão do High Park

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, ui
- **Depende de:** 0106 (economia e consumíveis), 0016 (portão e placa do High Park)
- **Afeta:** 0106 (novo produto e preço), 0016 (cena da entrada)
- **Specs lidas antes de começar:** 0016, 0106, 0204

## Contexto
Pedido do dono: na entrada do High Park, uma barraca de cachorro-quente que vende por US$ 2 e dá 10 minutos de boost de velocidade ao comer.

## Decisão
- Novo produto `hot-dog` (US$ 2, política `consume`) que reaproveita o efeito `meal-boost` já aprovado: 2× de velocidade por 10 minutos, sem empilhar. Não foi criado efeito novo, porque o pedido coincide com a regra da refeição. Minutos são reais (o relógio dos efeitos), como em todo consumível.
- Nova loja `hot-dog-stand` (um produto, compra direta pela tecla de ação: "Buy hot dog ($2)").
- A barraca (`src/hot-dog-stand.js`) é um carrinho vermelho com guarda-sol listrado e placa, na grama a leste do canteiro do portão, virada para a Bloor St W. Ilustrativa, não levantada em campo. Colisão como um muro baixo.
- Link de teste: `?spawn=hot-dog-stand`.

## Alternativas consideradas
- Efeito novo de 10 min — descartado: duplicaria o `meal-boost`.
- Colocar a barraca dentro do parque (região `high-park`) — descartada: essa região não carrega lojas nem a economia do mapa da cidade; a entrada visível do portão está na cena Toronto.

## Impactos e riscos
- Um mesh mesclado e uma textura de placa: custo desprezível. A posição foi escolhida sem ver a PR 209 (High Park completo); se ela mover a entrada, ajustar `beside(24,3.2)`.
- Teste de preços em `tests/economy.test.js` atualizado para incluir `hotDog:2`.

## Resultado
Compra verificada no jogo (US$ 10 → US$ 8, "Meal boost · 2× · 09:48"). Testes: `tests/hot-dog-stand.test.js`. Arquivos: `src/hot-dog-stand.js`, `src/economy.js`, `src/shops.js`, `src/spawn-link.js`, `src/toronto-scene.js`, `src/toronto-park-sign.js` (exporta `GATE`).

## Notas posteriores
*(append-only)*
