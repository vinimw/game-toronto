# 0130 · Mapa: ícones por tipo de lugar e a rota some ao chegar

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui
- **Depende de:** 0019, 0108, 0116
- **Afeta:** `src/local-map.js`, `src/map-icons.js`, `src/main.js` (`updateNavigation`, `updateMinimap`)
- **Specs lidas antes de começar:** 0018, 0019, 0108, 0116

## Contexto
Ao escolher um destino no mapa e chegar nele, a rota azul, o círculo no minimapa e o cartão de instruções continuavam na tela. Além disso, os lugares eram quadrados vermelhos, pontos verdes ou triângulos, difíceis de reconhecer.

## Decisão
1. **Chegada:** `updateNavigation` (chamada a cada quadro) limpa a navegação quando a personagem está a até `max(10 m, arrivalRadius)` do destino. Rotas de entrega (`target.job`) não entram, pois a entrega controla a própria marcação.
2. **Ícones:** `src/map-icons.js` escolhe o tipo pelo `id`/nome do lugar (metrô, balsa, praia, parque, brinquedo, escola, igreja, comida, casa, cívico, prédio, marco) e desenha um selo redondo colorido com um glifo branco. Lugares novos ganham ícone sem trabalho extra; sem regra, usam o ponto verde-azulado. Selos de lugares já visitados ficam um pouco mais claros.
3. O minimapa mostra os selos dos lugares a até 260 m, em tamanho pequeno. O mapa grande mantém os rótulos e o anel do próximo objetivo.

4. **Legenda:** a legenda lateral desenha os mesmos selos do mapa (um por tipo, via `renderPlaceKey`), em vez de bolinhas lisas.
5. **Anel do objetivo:** o círculo vermelho em volta do próximo objetivo virou um anel dourado tracejado, fora do selo, e entrou na legenda como "Next objective". O losango de viagem não é desenhado sobre um selo de lugar.

## Alternativas consideradas
- Emojis no canvas — variam de aparência por sistema e fonte; descartado.
- Campo `kind` em cada lugar — exige editar cada nova PR de lugares; as regras por id evitam isso.

## Impactos e riscos
Sem custo no mapa base (os selos ficam fora do cache). No minimapa, cerca de 10 selos a cada 125 ms.

## Resultado
Rota, círculo e cartão somem ao chegar; selos por tipo no mapa e no minimapa. Teste em `tests/map-icons.test.js`.

## Notas posteriores
*(append-only)*
- 2026-12-24: spec 0137 gira o minimapa com a câmera; os selos continuam na vertical.
