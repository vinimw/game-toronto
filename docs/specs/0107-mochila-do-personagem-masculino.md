# 0107 · Mochila no personagem masculino

- Status: implementada
- Área: personagem, assets, render, performance, ui
- Depende de: 0064 (rig Mixamo), 0065 (seleção/handoff), 0066 (proporção e caminhada), 0103 (mochila e ações), 0106 (economia e entregas).
- Afeta: carregamento dos personagens, encaixe e ações da mochila, Config → Actions.

## Decisão e motivo

Usar no homem o mesmo GLB otimizado da mochila da mulher, com encaixe e alvos de mãos calibrados para o rig Mixamo. Reutilizar a sequência de tirar/colocar e a mesma API para os trabalhos de entrega da spec 0106. Disponibilizar as ações em Config → Actions, sem recriar o botão temporário já removido.

Compartilhar a carga e os recursos gráficos da mochila na seleção, com materiais de fade e estado independentes por avatar. Contar o download compartilhado uma única vez. Medir o corpo antes de acrescentar o acessório para preservar altura/câmera/colisões.

## Alternativas

Descartados duplicar o GLB, copiar a animação inteira ou usar as coordenadas da mulher sem adaptação. A diferença entre os esqueletos exige apenas mapeamento dos braços, ajuste do encaixe e dos alvos das mãos.

## Referências lidas

0064, 0065, 0066, 0103, 0106; README das specs e implementação atual das duas personagens.

## Resultado

- Mesmo GLB de 15.981 triângulos da spec 0103, sem cópia ou alteração do binário. O loader compartilhado faz uma decodificação e fornece as texturas aos dois personagens; o homem mantém uma cópia da geometria para ajustar as alças, e cada um mantém material de fade e estado próprios.
- Encaixe no `mixamorigSpine2`, em escala 0,30 e posição de bind `[0, 0.55, -0.12]`. Corpo medido antes do acessório, preservando a escala 1,91 m e o enquadramento.
- Mapeamento dos braços Mixamo para o controlador comum; alvos das mãos ajustados à altura masculina, cotovelos baixos e mão direita seguindo a alça real para não esticar a regata.
- Ações em Config → Actions e API `removeBackpack()` / `wearBackpack()` compatíveis com os futuros trabalhos de entrega. A ação termina mesmo durante caminhada/corrida; reset explícito e sombras por qualidade preservados. Não há botão temporário na tela.
- Seleção conta os bytes da mochila uma única vez. Ao descartar o personagem não escolhido, geometria/texturas compartilhadas do escolhido permanecem vivas.
- Não altera geografia, missões, inventário ou assets fonte.

## Validação

- 35 testes direcionados passaram durante a adaptação: mochila, personagens, caminhada e seleção, incluindo escala, cancelamento, isolamento de material e descarte do personagem não escolhido.
- Revisão visual frontal/lateral/traseira e momentos de tirar/colocar; calibração dos cotovelos refeita após observar estiramento da regata na primeira pose.
- Smoke test real por Config → Actions em desktop e viewport mobile: tirar e recolocar concluídos, zero erros JavaScript.
- Seleção dos dois personagens → jogo com o homem: uma única requisição da mochila, zero erros JavaScript, jogo visível. Evidências locais em `artifacts/reviews/man-backpack-0106/`.
- **566 testes JavaScript passaram** (`node --test --test-concurrency=4 tests/*.test.js`); `npm run build` e `node tools/check-pages-dist.mjs` passaram. Não foi repetida a reimportação geográfica, pois não há mudança de geografia.

Após incorporar a main com a correção da superfície da St Clair: os 35 testes direcionados de personagem/mochila, build e verificador Pages foram repetidos e passaram. Spec renumerada para 0106 para evitar o ID 0105 já integrado pela outra PR.

## Revisão · Altura e alças no homem

Após avaliação do dono, elevar a mochila de y=0,49 para 0,55 em espaço do modelo (cerca de 11,5 cm no jogo) e aproximá-la das costas (z de −0,15 para −0,12). As alças do scan estavam achatadas contra a mochila vazia: `backpack-fit.js` adapta apenas o arco dianteiro delas, abrindo espaço para o tronco, ajustando altura/largura e o contorno sobre ombros/peito.

A geometria ajustada passa a ser própria do homem; texturas, material fonte e GLB continuam compartilhados. O corpo da mochila, UVs e número de triângulos são preservados. A geometria feminina e o asset fonte não são alterados. Sem tiras sobrepostas ou nova mochila procedural.

Validação do encaixe revisado: 28 testes direcionados passaram, incluindo preservação da geometria fonte/feminina e do corpo da mochila. Build e verificador Pages passaram. Vistas frontal/lateral/traseira e smoke test das ações em desktop/mobile concluídos sem erros; evidências em `artifacts/reviews/man-backpack-0106-fit/`.

Após incorporar os merges paralelos de Sherwood Park/Bishop Strachan da main, resolver apenas o índice das specs preservando todas as entradas; 28 testes direcionados, build e verificador Pages passaram novamente.

## Revisão · Concluir a mochila durante movimento

Por pedido do dono, **andar ou correr não cancela mais tirar/colocar a mochila**, tanto no homem quanto na mulher. Uma ação iniciada termina e confirma o estado desejado enquanto a locomoção continua; os braços voltam gradualmente à animação de caminhada/corrida. Mantém-se a restrição de iniciar o gesto parado, impedir gestos sobrepostos e restaurar o último estado concluído em reset/teleporte explícito.

Esta decisão substitui, apenas para a mochila, a regra anterior de cancelamento por movimento registrada na spec 0103. Para entregas futuras, `backpackBusy` só libera ao concluir a sequência em movimento; reset/teleporte ainda exigem conferir `backpackWorn`.

Validação desta regra: 36 testes direcionados passaram, incluindo início de caminhada/corrida em 0,35 s, 1,2 s e 2,3 s de tirar e colocar, nos dois avatares. Build e verificador Pages passaram. Smoke test real pelo teclado: homem e mulher caminharam cerca de 6 m durante cada ação e concluíram com `backpackBusy=false` e estado correto, sem erros JavaScript (`artifacts/reviews/backpack-movement/`).

## Integração com a main · Economia e entregas

Spec renumerada para **0107**, pois a 0106 passou a identificar a economia já integrada. Incorporar `hasBackpack`, `setBackpackWorn` e a opção `whileMoving` da nova main também no homem: a mochila segue a posse da encomenda nos dois personagens, com estado inicial instantâneo e animações ao pegar/entregar/cancelar. A opção permite iniciar um gesto de entrega andando; qualquer gesto já iniciado termina ao andar/correr, conforme aprovado nesta PR. O encaixe e as alças masculinas permanecem preservados.

Conflitos resolvidos mantendo os testes de entrega da main e os testes de encaixe/movimento desta PR. Substitui a indicação anterior de que entregas eram somente futuras: as regras de inventário e missão continuam sendo as da spec 0106, sem novas recompensas ou alteração de progresso.

Validação final antes do merge aprovado: **627 testes JavaScript passaram**, build e verificador Pages passaram. Smoke test real da integração: aceitar e cancelar entrega andando, com homem e mulher; ambos terminam o gesto e assumem o estado correto da mochila, sem erros JavaScript (`artifacts/reviews/backpack-delivery-merge/`).
- 2026-12-22: spec 0110 — na tela de seleção o homem aparece sem a mochila; ela só aparece durante entregas.
