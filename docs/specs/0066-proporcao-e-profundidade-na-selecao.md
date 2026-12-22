# 0066 · Proporção e profundidade na seleção de personagem

- **Status:** implementada
- **Data:** 2026-12-12
- **Área:** personagem, ui, camera, animação
- **Depende de:** 0065, 0064
- **Afeta:** 0065 (alturas e enquadramento), avatares no jogo
- **Specs lidas antes de começar:** 0065

## Contexto
Depois do merge da 0065, o usuário achou a proporção dos dois diferente na seleção e pediu que o escolhido venha para a frente e fique maior, com o outro mais atrás.

## Decisão
- **Proporção:** as alturas já eram quase iguais; a diferença era o desenho das cabeças. Entre quatro prévias, o usuário escolheu o meio-termo: cabeça do homem 1,14× e da mulher 0,89× (`headScale` no registro, aplicado no osso depois do mixer), na seleção e no jogo. Os dois ficam com cerca de 1,95 (`height` 1,91 e 2,00). Rosto, roupas e texturas não mudam.
- **Profundidade:** o escolhido vem para a frente (z 0,45) e cresce 6%; o outro recua (z −0,65), com anel, luz e sombra juntos. Os nomes ficam numa linha só. O enquadramento considera o da frente.

## Alternativas consideradas
- Manter como está — rejeitada pelo usuário.
- Mudar só uma das cabeças — concentra a distorção num personagem.
- Só aumentar o escolhido, sem profundidade — parece distorção, não um passo à frente.

## Impactos e riscos
A cabeça muda também no jogo; cabelo (molas), piscar e sorriso estão presos ao osso e acompanham. Sem custo novo de desempenho.

## Resultado
`registry.js`, `loaders.js`, os dois avatares, `framing.js`, `selection-scene.js` e o teste da seleção. `npm test` (333), build e `check-pages-dist` passam; capturas em desktop, retrato e paisagem (Chromium headless) e entrada no mundo com cada um. Não testado em celular real nem nos gestos sentados com a cabeça nova.

Correção: ao vir para a frente acenando, os pés dela ficavam presos no chão onde o aceno começou e as pernas esticavam. Na seleção o apoio dos pés por IK fica desligado (`footwork: false`); no jogo nada muda.

## Caminhada entre as duas posições
Pedido do usuário: o personagem caminha até a frente e volta (0,85 m/s, cerca de 1,3 s); o gesto começa na chegada. Ela usa o clipe `Walk` (de trás para a frente ao recuar). Ele não tem clipe de caminhada. A primeira tentativa (corrida com 40% sobre a pose parada) foi reprovada por não parecer natural; agora `man-walk.js` monta o passo com os ângulos de uma marcha humana normal (quadril, joelho, tornozelo, braços em oposição) sobre a pose parada dele, com o quadril apoiando sempre um pé no chão. A taxa vale para a seleção; o jogo está na seção abaixo. Com movimento reduzido, trocam de lugar direto. Aprovada pelo usuário, com a seção abaixo, em 2026-12-13. `npm test` (335) e `check-pages-dist` passam; capturas na seleção e no jogo (Chromium headless). Não testado em celular real; o movimento reduzido não foi exercitado no navegador.

## Andar e correr no jogo (personagem masculino)
Pedido do usuário: dentro do jogo ele estava sempre correndo, porque a 0064 usava o `run` lento como caminhada. Decisão: sem Correr/Shift toca a marcha de `man-walk.js`, com passada 25% maior que a da seleção e taxa pela velocidade (0,5× a 1,65×); com Correr/Shift toca o `run`, como o personagem feminino escolhe entre `Walk` e `Run`. Substitui, só neste ponto, o item 4 da 0064. Alternativa descartada: acelerar a marcha até a velocidade de caminhada sem limite (passos frenéticos); com o limite os pés deslizam um pouco.

## Notas posteriores

## Notas posteriores · 0107

A [spec 0107](0107-mochila-do-personagem-masculino.md) estende ao homem a mochila e as ações de tirar/colocar. Ambos compartilham o GLB, com estado/material independentes e ajuste próprio para o rig Mixamo.
