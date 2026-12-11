# 0046 · Fechamento da mão no gesto de joia

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0063 (rig), 0044 (gesto), 0045 (botão)
- **Afeta:** pose da mão direita no gesto de joia
- **Specs lidas antes de começar:** 0063, 0044, 0045

## Decisão

Calibrar as três articulações de cada dedo para que as pontas se recolham em direção à palma. Usar os pontos da malha aprovada para validar o fechamento em vista próxima, mantendo o polegar separado e o movimento já aprovado do braço.

## Alternativas

- Aumentar todos os ângulos igualmente. Os dedos têm comprimentos e curvaturas de repouso diferentes.
- Reduzir a escala da mão ou dos dedos. Isso deformaria a personagem.

## Resultado

A pose usa flexões maiores nas juntas próximas à palma e aproxima os dedos externos. O indicador, que antes terminava à frente do nó da mão, agora se recolhe junto dos demais. O limite de rotação dos dedos admite a flexão necessária. O polegar e o movimento do braço conservam a pose anterior.

As capturas no jogo com câmeras iguais comparam a pose original com o fechamento em close frontal e lateral. O teste usa vértices reais da ponta dos quatro dedos para conferir que eles passam para trás da primeira junta e param junto à palma. Build e 311 testes passaram.

## Notas posteriores

- 2026-12-11 · A [spec 0047](0047-palma-no-gesto-de-joia.md) vira a palma para a frente e estende o polegar conforme a referência.
