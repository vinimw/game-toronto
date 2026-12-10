# 0030 · Contato progressivo dos dedos no chão

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0027 e 0029
- **Afeta:** ordem de chegada dos dedos, apoio da palma e retirada da mão direita
- **Specs consultadas:** 0027, 0029

## Decisão

Fazer as articulações dos dedos responderem à altura e à inclinação da palma. A base dos dedos se acomoda primeiro, seguida pelas pontas e pelo polegar. Ao levantar a palma, reduzir a flexão dos dedos para que não se dobrem para perseguir o chão. Antecipar a rotação da palma no início da subida e estender ligeiramente a janela de apoio.

Perto do ponto em que a rotação deixa de alterar a altura do dedo, aplicar uma inversão amortecida para evitar uma troca brusca de sentido. Limitar o deslocamento angular em função do tempo e usar a última pose confirmada como base para todos os candidatos de contato daquele quadro.

## Alternativa considerada

Aplicar uma flexão fixa seria mais simples, mas repetiria a mesma curvatura da mão independentemente de altura e inclinação. Um novo rig por dedo exigiria autoria do asset. Esta mudança usa os três ossos calibrados na spec 0029.

## Validação

Os testes cobrem correção contínua perto da mudança de sentido e o relaxamento antes de chegar ao chão. A gravação com câmera fixa permite comparar quadro a quadro a aproximação e a retirada da mão. O contato continua amostrado e os quatro dedos compartilham duas articulações.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0031](0031-apoio-simples-no-ritmo-do-gesto.md) simplifica a abertura dos dedos e amplia o trecho de retirada da mão.
