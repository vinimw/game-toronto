# 0179 · Colisão no jardim da Casa Loma: canteiros e muros baixos bloqueiam

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** colisao, mapa-dados
- **Depende de:** 0085 (Casa Loma e seu jardim), 0154 (memória 10)
- **Afeta:** `dressingObstacles` (Casa Loma); caminhos e âncoras do Casa Loma
- **Specs lidas antes de começar:** 0085, 0154, 0178

## Contexto
Na Austin Terrace, diante da Casa Loma, a personagem atravessava os canteiros com arbustos e o muro baixo de pedra que os cerca (print do dono, 2026-12-26).

## Decisão
O modelo desenha arbustos nos canteiros (`leisure=garden`, `landuse=flowerbed`) e muros baixos (0,5 m), mas a colisão só cobria muros de 0,9 m ou mais, cercas, sebes e fontes. Novo conjunto `SOLID_GARDENS` (só `casa-loma`): seus 12 canteiros viram obstáculos e todo muro, de qualquer altura, bloqueia. Os caminhos mapeados continuam cortando os muros (vãos de 1,6 m) e nenhum canteiro cobre um caminho; o teste confere.

## Alternativas consideradas
- Tornar sólidos os canteiros de todos os landmarks — descartada: o pedido é só a Casa Loma; Churchill Park, Bishop Strachan e Montclair têm canteiros planos parecidos (Churchill também tem arbustos `scrub`) e ficam para outra task.
- Só os canteiros do print — descartada: o muro de 0,5 m e os demais canteiros têm o mesmo defeito.

## Impactos e riscos
Mais ~20 polígonos de colisão no jardim. Se um canteiro cobrisse um caminho, bloquearia a passagem; o teste de caminhos evita isso.

## Resultado
`src/park-dressing.js`, `tests/casa-loma.test.js`. Testes da Casa Loma passam; falta o dono validar no jogo.

## Notas posteriores
*(append-only)*
