# 0060 · Gestos voltados para a câmera

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, camera
- **Depende de:** 0038, 0045 e 0059
- **Afeta:** preparação e retorno de Joia e Sono
- **Specs lidas antes de começar:** 0038, 0059

## Decisão

Virar o corpo visual para a câmera com a duração e os passos do aceno. Começar Joia ou Sono depois da virada e voltar à direção inicial no final. Manter a orientação de locomoção e a posição da personagem durante o giro.

## Alternativa

Girar a câmera ou a raiz da personagem mudaria o enquadramento ou a direção dos controles.

## Resultado

Os dois botões colocam o gesto em espera até o fim da virada, com até 1,3 s e os mesmos passos no lugar do aceno. Após o gesto, a personagem se vira de volta. Iniciar movimento cancela a preparação ou encerra o gesto com transição. O teste com o GLB verifica os dois gestos, o retorno, o cancelamento e a direção e posição de locomoção.

## Notas posteriores

- [0061 · Ações no menu Config](0061-acoes-no-menu-config.md). Os dois gestos passam a ser acionados em Config → Ações.
