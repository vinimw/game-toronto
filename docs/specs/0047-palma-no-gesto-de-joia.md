# 0047 · Palma à vista no gesto de joia

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0063 (rig), 0044 (gesto), 0045 (botão), 0046 (fechamento)
- **Afeta:** orientação do antebraço, do pulso e do polegar na animação de joia
- **Specs lidas antes de começar:** 0044, 0045, 0046

## Decisão

Usar a foto enviada como referência para a silhueta. Girar a palma para a frente da personagem, mostrar os quatro dedos juntos e recolhidos e estender o polegar para cima. Distribuir a rotação entre o antebraço e o pulso para reduzir a torção na manga. Preservar o uso da mão direita.

## Alternativas

- Virar apenas o pulso. Concentraria a rotação na junção da mão com o punho.
- Ajustar somente os dedos. Mesmo com a mão fechada, a pose anterior ainda mostraria principalmente o dorso.

## Resultado

O gesto de joia mantém a mão direita, com a palma visível, os dedos recolhidos em conjunto e o polegar mais próximo da vertical. O antebraço compartilha a rotação do pulso. O botão e a duração do gesto permanecem os mesmos.

O teste automatizado mede a orientação da palma, a direção do polegar e a posição dos quatro dedos na malha. A pose foi comparada em dois closes com a mesma câmera e gravada no jogo, com captura adicional no viewport mobile. Build e 311 testes passaram.

## Notas posteriores

- 2026-12-11 · A [spec 0048](0048-punho-natural-no-gesto-de-joia.md) ajusta os pesos e a posição do punho.
