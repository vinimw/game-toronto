# 0059 · Pausa de olhos fechados no gesto Sono

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0049, 0050 e 0058
- **Afeta:** duração do gesto facial Sono
- **Specs lidas antes de começar:** 0058

## Decisão

Manter as pálpebras totalmente fechadas por cinco segundos entre o fechamento e a reabertura gradual. Preservar a interrupção ao iniciar movimento.

## Alternativa

Cinco segundos de duração total deixariam menos tempo com os olhos fechados por causa das transições.

## Resultado

As pálpebras ficam fechadas do segundo 1,20 ao 6,20. A reabertura termina em 7,09 s. O teste com o GLB mede o intervalo de fechamento completo com resolução de 1/60 s e confirma o repouso dos braços e a interrupção por movimento.

## Notas posteriores

- [0060 · Gestos voltados para a câmera](0060-gestos-voltados-para-a-camera.md). A virada acontece antes da expressão facial.
