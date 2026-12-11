# 0055 · Eixos de flexão do rig da mão

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0063, 0052, 0054
- **Afeta:** flexão das falanges no gesto Sono
- **Specs lidas antes de começar:** 0054

## Decisão

Derivar o eixo de flexão de cada falange da direção do segmento do dedo e da palma no bind pose. Guiar a oposição do polegar em direção à base do indicador. Preservar os controles de Euler dos gestos existentes e verificar a mão isoladamente antes de revisar o gesto.

## Alternativa

Um eixo fixo comum a todos os dedos ignora os ângulos distintos da escultura original.

## Resultado

O rig agora expõe flexão por falange em ambas as mãos. Sono utiliza os eixos calibrados, incluindo a oposição do polegar. O teste isolado aplica a pose e mede o retorno das pontas em coordenadas da palma. O teste integrado verifica também a proximidade junto ao olho. Os pesos do GLB foram preservados, assim como os canais usados em Joia e na mão de apoio. A dobra da manga ainda aparece no alcance alto.

## Notas posteriores

- [0056 · Sono com mão aberta](0056-sono-com-mao-aberta.md). Usa os mesmos eixos para uma flexão leve durante o gesto.
