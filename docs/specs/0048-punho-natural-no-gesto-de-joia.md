# 0048 · Punho natural no gesto de joia

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0030 (mão e apoio), 0063 (rig), 0047 (palma à vista)
- **Afeta:** deformação da mão direita e da manga no gesto de joia
- **Specs lidas antes de começar:** 0063, 0046, 0047

## Decisão

Tratar durante o gesto os vértices da costura do punho que também seguem quadril ou coxa. Reutilizar a compensação de volume do avatar. No joia, reduzir gradualmente a influência de quadril, coxa e coluna nos vértices do punho que seguem principalmente o braço. A regra de distribuição usada ao sentar continua separada. Ajustar a flexão do polegar entre suas juntas para manter a transição da palma mais natural.

## Alternativas

- Rodar o pulso para ocultar a costura. Mudaria a pose pedida e deixaria a deformação visível de outros ângulos.
- Mudar a escala da mão. Afetaria todas as vistas e animações.

## Resultado

A inclinação do antebraço foi ajustada para se aproximar da direção do pulso. A flexão na base do polegar foi distribuída entre suas juntas. A mão continua fechada com a palma à vista. A compensação de volume acompanha a execução e retorna ao valor neutro ao fim.

A comparação visual usa as mesmas câmeras, de frente e de lado. A build e os 311 testes passaram, incluindo o teste que mede a compensação do punho, a orientação da palma e o fechamento dos quatro dedos.

## Notas posteriores

- [0051 · Gesto de sono](0051-gesto-de-sono.md). A elevação mais alta do gesto Sono aplica uma correção adicional de pesos na manga direita.
