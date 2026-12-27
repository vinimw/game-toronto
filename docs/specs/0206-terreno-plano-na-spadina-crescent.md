# 0206 · Terreno plano na ilha da Spadina Crescent

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render
- **Depende de:** 0018, 0072, 0138
- **Afeta:** `src/toronto-ground.js` (nova etapa depois do regrade das ruas), prédios, gramados e caminhos dentro da ilha
- **Specs lidas antes de começar:** 0018, 0072, 0138, 0174

## Contexto
Pedido do dono, com um print da Spadina Crescent: o prédio de pedra no meio da rotatória está "quebrado" com as ruas, e ele quer o terreno plano para tudo encaixar. No relevo do HRDEM (grade de 8 m) a ilha tem calombos e buracos de 2 a 3 m (degraus, muretas, restos de árvores): o prédio ficava meio enterrado, o gramado subia em volta dele e o asfalto e os caminhos subiam o morro e terminavam cortados.

## Decisão
1. `src/spadina-crescent.js` nivela o chão dentro do anel da Spadina Crescent: um único plano, ajustado por mínimos quadrados ao chão ao longo do próprio anel (já com o regrade da 0072), então o plano encontra a rua na altura dela. A inclinação sai da rua (menos de 1 %).
2. A pista, a faixa de estacionamento e as calçadas ficam como estão: o plano só começa a 11 m do eixo da rua e entra suavemente (smoothstep) em 10 m. Fora do anel nada muda.
3. A etapa roda depois do regrade das ruas e antes dos cortes e dos viadutos, na mesma linha de `levelMidway` (0174): o prédio, o gramado, os caminhos e as árvores já pegam o chão novo, sem mexer em nenhum deles.

## Alternativas consideradas
- Um degrau de `GROUND_FILLS` (preencher só o que está abaixo do plano): não tira os calombos, só os buracos.
- Altura única (sem inclinação): criaria um degrau de até 0,8 m contra a rua no lado mais alto.
- Mexer só no prédio (plinto mais fundo): o gramado e os caminhos continuariam subindo.

## Impactos e riscos
- Só a grade de 8 m dentro do anel muda; os trilhos e o streetcar da Spadina (0138, PR do 510) correm na rua, fora da área nivelada.
- Sem custo em tempo de execução além de um laço sobre cerca de 200 células na carga.

## Resultado
- `levelCrescent` em `src/spadina-crescent.js`, chamado por `torontoGround`.
- `tests/spadina-crescent.test.js`: ilha dentro de 0,25 m do plano, plano com menos de 2 % de inclinação, nada de degrau entre meio-fio e gramado, sem desnível sob o prédio.
- Imagens no Chromium com `tools/review/spadina-crescent.mjs`.
- **Link de teste:** `?spawn=5113,-831,1.57`.

## Notas posteriores
*(append-only)*
