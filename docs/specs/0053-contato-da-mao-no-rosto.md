# 0053 · Contato da mão no rosto

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0051 e 0052
- **Afeta:** aproximação e retirada da mão no gesto Sono
- **Specs lidas antes de começar:** 0051, 0052

## Decisão

Levar os nós dos dedos até a lateral do olho e retirar a mão em profundidade antes de baixar o braço. Medir a folga entre vértices da mão e do rosto no GLB em pose.

## Alternativa

Ajustar apenas o enquadramento esconderia a folga sem corrigir a pose em outras vistas.

## Resultado

O punho acompanha a cabeça e avança em profundidade após a subida. A amostra do GLB no meio do gesto reduziu a separação entre as superfícies amostradas de 20,1 para 2,6 mm em espaço do modelo. O teste de regressão exige amostras a menos de 5 mm na lateral do olho.

## Notas posteriores

- [0054 · Apoio junto à pálpebra](0054-apoio-junto-a-palpebra.md). Eleva a área de contato e refina a orientação dos dedos.
