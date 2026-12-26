# 0171 · Streetcar mais rápido

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** mapa, jogo
- **Depende de:** 0099
- **Afeta:** `src/streetcar-line.js` (St. Clair e Spadina usam o mesmo simulador), tempo de espera nas paradas
- **Specs lidas antes de começar:** 0099, 0138

## Contexto
O dono notou que, com a velocidade do jogador em 2x, andar a pé é mais rápido que o streetcar. Pediu algo próximo do passo a 4x.

## Decisão
Velocidade de cruzeiro de 11 para 16 m/s (≈ 4x o passo de 3 m/s, abaixo da corrida a 4x), aceleração 1,15 para 2, freio 1,3 para 2, freio forte 3,5 para 4, curvas 4,2 para 5. A estimativa de espera usa 12 m/s. Como os dois trilhos (St. Clair e Spadina) compartilham o simulador, ambos mudam.

## Alternativas consideradas
- Só subir a velocidade máxima — descartada: com aceleração baixa o carro mal chegaria ao máximo entre paradas curtas.
- Velocidade proporcional ao multiplicador do jogador — descartada: complexidade e comportamento estranho.

## Impactos e riscos
Frenagem mais firme nas paradas; a margem de segurança ao avatar usa freio forte, que também subiu. Testes de simulação cobrem paradas, portas e cruzamentos.

## Resultado
Constantes ajustadas em `src/streetcar-line.js`; teste ajustado para a nova velocidade. Verificado com a suíte de testes.

## Notas posteriores
*(append-only)*
