# 0051 · Gesto de sono

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, ui, controles
- **Depende de:** 0038, 0063, 0045, 0048, 0049 e 0050
- **Afeta:** ações do HUD e composição de gestos com a piscada
- **Specs lidas antes de começar:** 0038, 0063, 0045, 0048, 0049, 0050

## Decisão

Reproduzir a pose em pé da referência acionada pelo botão Sono. A mão direita fecha suavemente e sobe até o olho. A cabeça inclina, as pálpebras fecham quase por completo e a boca se entreabre. O braço esquerdo fica solto. Após esfregar o olho, a personagem retorna à pose inicial. Se o jogador voltar a andar, o gesto se desfaz suavemente. O painel de gestos compartilha a disponibilidade com Joia e respeita as áreas de toque existentes.

## Alternativas

- Usar um clipe genérico de bocejo. A mão e a expressão ficariam sem o posicionamento pedido na referência.
- Acionar o gesto pelo ciclo ocioso. A ação pedida é controlada pelo botão.

## Resultado

O botão Sono aciona um gesto de 2,68 s usando o rig em tempo real. A mão acompanha a cabeça inclinada durante o movimento curto junto ao olho. O fechamento dos olhos é combinado com a piscada automática já existente. A manga recebe redistribuição local de pesos enquanto o braço sobe. A união da manga ao tronco na malha original ainda deixa uma dobra visível no alcance alto.

O gesto e Joia são mutuamente exclusivos. Voltar a andar encerra o gesto com uma transição de 220 ms. Um teste com o GLB verifica os dedos, a posição do pulso, o fechamento dos olhos, o retorno à pose de repouso e a interrupção com caminhada. O Chrome verificou o botão por clique e toque emulado em telas vertical e horizontal. Capturas e vídeo locais ficam em `artifacts/character-v3/sleepy/`. Testes e build passaram.

## Notas posteriores

- [0052 · Punho do gesto de sono](0052-punho-do-gesto-de-sono.md). Reposiciona o punho e refina a dobra dos dedos.
