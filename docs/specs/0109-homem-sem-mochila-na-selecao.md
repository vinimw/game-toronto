# 0109 · Personagem masculino sem mochila na tela de seleção

- **Status:** implementada
- **Data:** 2026-12-22
- **Área:** personagem, seleção, entregas
- **Depende de:** 0065, 0106, 0107
- **Afeta:** tela de seleção de personagem; spec 0107 (a mochila do homem só aparece durante entregas)
- **Specs lidas antes de começar:** 0065, 0103, 0106, 0107

## Contexto
Com a mochila do personagem masculino (0107) integrada às entregas (0106), o homem já veste a mochila ao pegar a encomenda e a tira quando ela sai da mochila, com o gesto indo até o fim mesmo andando. Na tela de seleção, porém, ele aparecia com a mochila nas costas.

## Decisão
Ao terminar de carregar os avatares da seleção, o homem recebe `setBackpackWorn(false)` (estado instantâneo, sem animação). O avatar é reaproveitado no jogo, e o primeiro ajuste de cada cena (`syncBackpack`, spec 0106) já aplica o estado correto conforme a encomenda esteja ou não na mochila. A mulher permanece como está nesta spec.

## Alternativas consideradas
- Ocultar a mochila só por CSS/escala na seleção — descartado: o estado do avatar compartilhado ficaria inconsistente com `backpackWorn`.
- Tirar a mochila com a animação — descartado: na seleção não há motivo para o gesto, e atrasaria a escolha.

## Impactos e riscos
Só a seleção muda; o jogo não muda. Sem custo extra de carregamento.

## Resultado
Verificado no navegador: o homem começa sem mochila (`backpackWorn=false`), veste ao aceitar a entrega e tira ao cancelar, sem erros. Testes JavaScript e build passam.

## Notas posteriores
*(append-only)*
