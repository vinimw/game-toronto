# 0061 · Ações no menu Config

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** ui, personagem
- **Depende de:** 0045 e 0060
- **Afeta:** acesso aos gestos Joia e Sono
- **Specs lidas antes de começar:** 0060

## Decisão

Recolher Joia e Sono em Config → Ações. Fechar Config ao iniciar um gesto, para deixar a personagem visível durante a virada.

## Alternativa

Manter atalhos permanentes na tela ocuparia espaço do HUD e dos controles touch.

## Resultado

Config ganhou a seção recolhida Ações. Os botões Joia e Sono saíram do HUD. Selecionar um gesto fecha Config e devolve o foco ao controle que abriu o painel. A disponibilidade continua seguindo o estado da personagem.

## Notas posteriores

- [0062 · Ações ociosas aleatórias](0062-acoes-ociosas-aleatorias.md). Acrescenta Sentar e Dar tchau.

## Notas posteriores · 0103

A [spec 0103](0103-mochila-da-personagem-feminina.md) acrescenta tirar/colocar a mochila às ações da mulher, respeitando exclusão entre gestos e interrupção por movimento.
