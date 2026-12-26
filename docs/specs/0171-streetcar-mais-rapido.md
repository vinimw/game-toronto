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
Medido na simulação (St. Clair, um carro, 600 s): a média real incluindo paradas era 6,4 m/s, igual ao passo a 2x (3 m/s x 2 = 6; correr a 2x dá 11). Por isso só subir a velocidade máxima não bastava. Novos valores: cruzeiro 11 para 28 m/s, aceleração 1,15 para 3,5, freio 1,3 para 3,5, freio forte 3,5 para 6, curvas 4,2 para 5; a estimativa de espera usa 12 m/s. Média incluindo paradas passa a 10,2 m/s (12 m/s seria o passo a 4x; paradas, curvas e carros à frente limitam o resto). Os dois trilhos (St. Clair e Spadina) compartilham o simulador, então ambos mudam.

## Alternativas consideradas
- Só subir a velocidade máxima — descartada: com aceleração baixa o carro mal chegaria ao máximo entre paradas curtas.
- Velocidade proporcional ao multiplicador do jogador — descartada: complexidade e comportamento estranho.

## Impactos e riscos
Frenagem mais firme nas paradas; a margem de segurança ao avatar usa freio forte, que também subiu. Testes de simulação cobrem paradas, portas e cruzamentos.

## Resultado
Constantes ajustadas (cruzeiro 28 m/s, média 10,2 m/s contra 6,4 antes) em `src/streetcar-line.js`; teste ajustado para a nova velocidade. Verificado com a suíte de testes.

## Notas posteriores
*(append-only)*
