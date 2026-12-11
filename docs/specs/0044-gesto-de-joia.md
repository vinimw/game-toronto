# 0044 · Gesto de joia da personagem

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, assets
- **Depende de:** 0038 (ciclo de repouso), 0063 (rig dos dedos e do rosto)
- **Afeta:** avatar aprovado e modo de revisão
- **Specs lidas antes de começar:** 0038, 0063

## Decisão

Animar o braço direito subindo, os quatro dedos fechando, o polegar levantando e a mão voltando ao repouso. O gesto é uma demonstração acionável no modo de revisão e tem uma saída curta quando a personagem volta a andar. A pose usa os ossos da malha aprovada e preserva os clipes e a sequência normal de repouso.

## Alternativas

- Usar o braço do aceno com os dedos estendidos. A silhueta se confundiria com o próprio aceno.
- Incluir o gesto no ciclo automático. O pedido atual é experimentar a nova animação sem alterar a sequência já aprovada.

## Resultado

O gesto dura 2,24 s. O movimento fecha os quatro dedos em ritmos próximos, estende o polegar, levanta o braço e acompanha com um sorriso leve. Começar a andar libera a pose do braço em até 0,22 s. A personagem permanece na mesma posição enquanto executa o gesto.

A prévia local é `/?review=1&gesture=thumbs-up`. Ela enquadra a personagem de frente e restaura a câmera ao terminar. No mesmo modo, `window.playCharacterThumbsUp(true)` repete com enquadramento e `window.playCharacterThumbsUp()` preserva a câmera atual.

O Chrome capturou o gesto de frente, de lado e no viewport mobile, sem erros de console. O teste automatizado valida as transições, o polegar acima do pulso, a restauração dos dedos e a interrupção ao caminhar.

## Notas posteriores

- 2026-12-11 · A [spec 0045](0045-botao-de-joia-no-hud.md) disponibiliza o gesto no HUD do jogo.

- 2026-12-11 · A [spec 0046](0046-fechamento-da-mao-no-gesto-de-joia.md) ajusta a flexão de cada dedo para fechar melhor a mão.
