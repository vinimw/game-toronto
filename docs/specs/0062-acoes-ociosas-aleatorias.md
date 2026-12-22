# 0062 · Ações ociosas aleatórias

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem, UI
- **Depende de:** 0038, 0039, 0060 e 0061
- **Afeta:** seleção de ações durante repouso e menu Config → Ações
- **Specs lidas antes de começar:** 0038, 0039, 0061

## Decisão

Acrescentar Sentar e Dar tchau ao menu. Sortear entre Joia, Sono, Sentar e Dar tchau após cinco segundos de repouso, excluindo a última ação executada, inclusive a acionada manualmente. A próxima espera começa após o fim da ação. Sentar mantém a pose por cinco segundos e levanta antes de retomar o sorteio. Movimento interrompe a espera ou a ação em andamento.

## Alternativa

Sortear durante uma animação poderia sobrepor gestos ou encurtar a pausa de Sono.

## Resultado

O sorteio usa as quatro ações disponíveis para o avatar aprovado. A escolha anterior continua excluída mesmo após movimento. Depois de sentar, a personagem usa a subida existente antes de iniciar outra espera. Os testes verificam os intervalos, a exclusão da ação anterior e a suspensão do sorteio enquanto um gesto está ativo.

## Notas posteriores · 0103

A [spec 0103](0103-mochila-da-personagem-feminina.md) acrescenta tirar/colocar a mochila às ações da mulher, respeitando exclusão entre gestos e interrupção por movimento.
