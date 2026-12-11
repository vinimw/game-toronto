# 0045 · Botão de joia no jogo

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, ui, controles
- **Depende de:** 0063 (rig), 0044 (gesto de joia)
- **Afeta:** HUD e acionamento do gesto
- **Specs lidas antes de começar:** 0038, 0063, 0044

## Decisão

Oferecer o botão Joia no HUD durante o jogo normal. No desktop ele fica junto às ações do cabeçalho. Em telas com controles touch ele fica acima da corrida. O botão usa o gesto já existente e fica indisponível durante movimento, outro gesto, pose sentada, mapa, modais ou carregamento.

## Alternativas

- Integrar o gesto à ação contextual. Isso compartilharia o comando com portais e memórias.
- Exigir um atalho de teclado ou parâmetro de prévia. Isso não atende ao acionamento na tela.

## Resultado

O botão Joia ficou no cabeçalho desktop e acima do botão de corrida no HUD touch. O estado do botão acompanha a disponibilidade do avatar e destaca o gesto em execução. A câmera e o ciclo ocioso seguem a lógica existente.

A build de produção foi testada com clique, Enter e toque em 1280 × 720, 390 × 844, 844 × 390 e 320 × 667. O botão ficou dentro da tela e livre de sobreposição com os controles testados. O gesto completou e o botão voltou a ficar disponível. O build e os 311 testes passaram.

## Notas posteriores

- [0051 · Gesto de sono](0051-gesto-de-sono.md). Sono compartilha o espaço de gestos do HUD e a disponibilidade com Joia.
