# 0057 · Ritmo e manga do gesto Sono

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0055 e 0056
- **Afeta:** tempo do gesto e rotação do antebraço direito
- **Specs lidas antes de começar:** 0056

## Decisão

Dar mais tempo à subida e à descida, reduzir o arco junto ao olho e manter a rotação do antebraço contínua ao cruzar ±180°. A medição do rig encontrou dois saltos de sinal próximos desse limite. A rotação do antebraço também deforma a manga.

## Alternativa

Apenas desacelerar o gesto deixaria os saltos de rotação visíveis.

## Resultado

O gesto passou de 2,68 para 3,28 segundos. O antebraço mantém uma rotação contínua ao cruzar o limite angular. O teste com o GLB amostra a rotação do antebraço a 60 Hz desde a subida até a volta ao repouso. O tecido ainda tem uma dobra estática na região de união com o tronco.

## Notas posteriores

- [0058 · Sono apenas facial](0058-sono-apenas-facial.md). Mantém o ritmo, retirando a animação do braço deste gesto.
