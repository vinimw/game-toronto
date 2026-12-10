# 0029 · Articulação dos dedos no apoio

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0025, 0027 e 0028
- **Afeta:** articulação da mão direita durante o apoio no terreno
- **Specs consultadas:** 0025, 0027 e 0028

## Decisão

Acrescentar três ossos em tempo de execução à mão direita do modelo aprovado. Dois formam a cadeia de base e ponta dos quatro dedos e o terceiro articula o polegar. Reaproveitar a malha e os pesos existentes, transferindo apenas parte da influência da mão para esses ossos na região calibrada no espaço de bind. Preservar a geometria, os materiais e os clipes originais.

A sequência assenta primeiro a região sob as falanges, aproxima as pontas e ajusta o polegar separadamente. Os ângulos são limitados e dependem da superfície amostrada. A verificação de folga inclui a transformação dos ossos extras. Esses ossos ficam neutros fora do apoio, inclusive no repouso das mãos sobre a calça.

## Alternativas consideradas

Ajustar mais o ângulo do pulso continuaria movendo palma e dedos juntos. Um novo rig com cada dedo independente exigiria revisão da malha e pintura manual de pesos, pois os dedos compartilham uma malha contínua.

## Validação e limites

O teste com o GLB real transferiu pesos de 1.683 vértices, comparou 130 deles na pose neutra e encontrou um desvio máximo inferior a 0,000001 unidade do modelo. Também foi verificado o gesto no Chromium com toque emulado. O polegar e os quatro dedos são articulados separadamente entre si como grupos. Os quatro dedos ainda compartilham a mesma cadeia e o contato usa pontos amostrados.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0030](0030-contato-progressivo-dos-dedos.md) vincula o movimento dos dedos à aproximação e à retirada da palma, com limite angular por quadro.
