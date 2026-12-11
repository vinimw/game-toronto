# 0039 · Intervalos de cinco segundos no ciclo ocioso

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0038
- **Afeta:** pausa antes das ações automáticas da personagem
- **Specs consultadas:** 0038

## Decisão

Usar cinco segundos tanto antes do primeiro aceno quanto depois do fim de cada ação no ciclo acenar, sentar e levantar. Reutilizar a duração padrão do primeiro intervalo para as repetições. A substituição de cada duração permanece disponível em desenvolvimento.

## Alternativa considerada

Contar cinco segundos entre os inícios das ações encurtaria a pausa conforme a duração da animação. A contagem após a conclusão dá a mesma pausa em todas as poses.

## Validação

Os testes verificam os cinco segundos na primeira espera, nas repetições e após atividade do jogador.

## Notas posteriores
*(append-only)*

- [0062 · Ações ociosas aleatórias](0062-acoes-ociosas-aleatorias.md). Preserva a pausa de cinco segundos e substitui a sequência fixa pelo sorteio.
