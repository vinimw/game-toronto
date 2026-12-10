# 0037 · Inclinação lateral mais gradual

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0035 e 0036
- **Afeta:** intensidade e cadência da inclinação lateral do tronco e da cabeça
- **Specs consultadas:** 0035 e 0036

## Decisão

Aplicar a inclinação lateral no relógio do clipe reversível. Distribuir a entrada e a saída da inclinação por mais tempo, com amplitude de 0,28 radiano. Reduzir a contraposição da cabeça. A inclinação para a frente durante a flexão permanece na pose original.

Aplicar a correção depois da trajetória amostrada e restaurar a posição e a orientação globais dos dois ombros. Assim, os alvos já aprovados da mão no chão e das mãos no colo são preservados. Quadril e pernas continuam vindo das poses originais.

## Alternativa considerada

Alterar a inclinação dentro do cálculo do apoio moveria a posição dos ombros e exigiria recalibrar a mão. Ajustar apenas a duração de todo o gesto também mudaria o abaixar já aprovado.

## Validação

Com o GLB aprovado em três pisos, a inclinação lateral máxima do tronco caiu de 26,4° para 16,0°. O maior ritmo de giro passou de aproximadamente 353°/s para 50°/s na medição a 60 Hz. As duas mãos, o quadril e as pernas mantiveram os mesmos pontos e orientações, dentro da precisão numérica. A gravação em High Park e o teste com toque emulado confirmaram a continuidade do gesto.

## Notas posteriores
*(append-only)*
