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

## Alternativas consideradas
- Efeito novo de 10 min — descartado: duplicaria o `meal-boost`.
- Deixar a barraca na calçada do portão, na cena de Toronto (primeira versão da PR) — descartada: o dono pediu dentro do mapa do High Park. Para isso a região `high-park` passou a registrar essa loja.

## Impactos e riscos
- Um mesh mesclado e uma textura de placa: custo desprezível. A posição é uma constante só (`hotDogStand`); o dono pode pedir outro ponto do parque.
- Teste de preços em `tests/economy.test.js` atualizado para incluir `hotDog:2`.

## Resultado
Compra verificada no jogo, dentro do parque (US$ 10 → US$ 8, "Meal boost · 2× · 09:48"). Testes: `tests/hot-dog-stand.test.js`. Arquivos: `src/hot-dog-stand.js`, `src/economy.js`, `src/shops.js`, `src/spawn-link.js`, `src/high-park-streaming.js`, `src/main.js`.

## Notas posteriores
*(append-only)*
