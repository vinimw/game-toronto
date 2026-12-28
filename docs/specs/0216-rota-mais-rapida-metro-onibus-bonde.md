# 0216 · Rota mais rápida: a pé, metrô, ônibus e streetcar

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa, ui
- **Depende de:** 0199 (planejador, `route-tuning.js`, auditoria de rotas), 0204 e 0214 (ônibus Union–Coliseum, prioridade nos faróis), 0099 e 0202 (streetcars 512 e 510), 0019 (metrô)
- **Afeta:** 0199 (a regra "metrô primeiro" em metros vira "o mais rápido em segundos"; `ROUTE_TUNING` mudou), `src/map-navigation.js`, `src/map-navigation.worker.js`, `src/main.js` (mensagem ao worker), `tools/audit-routes.mjs`
- **Specs lidas antes de começar:** 0199, 0204, 0214, 0099, 0202, 0181, 0194

## Contexto
O dono traçou uma rota no mapa e o jogo mandou ir a pé quando metrô ou ônibus seria mais rápido. A 0199 só conhecia o metrô, e media em metros de caminhada; desde então entraram o ônibus Union–Coliseum e o streetcar da Spadina.

## Decisão
1. **Quem decide é o tempo, em segundos do jogo.** O planejador acha o caminho de menor tempo total, combinando a pé, metrô, ônibus e streetcar (512 e 510), com baldeações a pé entre paradas de até 400 m (Union Station e o ponto do ônibus, por exemplo). É uma busca de menor custo (Dijkstra) num grafo pequeno de paradas; as caminhadas usam a mesma rede de calçadas da 0199 e ficam em cache.
2. **Os tempos** (`src/route-tuning.js`, todos em um objeto): caminhada a 4,5 m/s; metrô 30 s para embarcar, 3 s por parada, 15 s por troca de linha e 10 s para sair; ônibus: espera média de 30 s (passa a cada 60 s) e a viagem medida na própria rota (ida 242 s, volta 195 s, sem parar nos faróis porque o ônibus dela tem prioridade, 0214); streetcar: espera média pela frota (cerca de 34 s) e corrida a 12 m/s mais 13 s por parada, os números do próprio simulador. Os dados do ônibus e dos streetcars vêm de `src/route-transit.js`, que lê as mesmas linhas do jogo.
3. **Quando ir a pé:** até 400 m (`walkOnlyMetres`) ou quando o transporte não leva pelo menos 15% menos tempo que a caminhada inteira (`transitMustBe: 0.85`). Rotas até uma estação (botão "Nearest subway") são sempre a pé.
4. **A tarifa:** o ônibus custa US$ 2; o jogo informa quanto ela tem (`money`) a cada pedido de rota e o ônibus é deixado de fora se ela não pode pagar. O metrô e os streetcars são grátis.
5. **A rota explica cada trecho:** "Walk 273 m to the Union Station bus stop.", "Take the bus from Union Station to Coca-Cola Coliseum ($2), about 5 min.", "Take Line 1 from … (4 stops).", "Take the 512 St Clair streetcar from … to …, about 4 min." O desenho no mapa continua sendo só a caminhada até a primeira parada; o resto é refeito quando ela desce, como na 0199.
6. **Resultado do planejador:** `mode: 'walk'|'transit'`, `seconds`, `legs` (cada trecho: a pé com pontos e metros, ou de metrô/ônibus/streetcar com paradas) e `steps`. O campo `metro` da 0199 saiu.
7. **Auditoria** (`tools/audit-routes.mjs`, `tests/route-audit.test.js`) passa a olhar cada trecho a pé, e o teste confere o Coliseum pela Union (de metrô e a pé) e um trecho da St Clair no streetcar.

## Alternativas consideradas
- Manter metros como custo e só somar o ônibus: o ônibus (rápido, mas com espera) e o metrô (carregamento curto) precisam da mesma unidade; segundos são o que o dono sente.
- Mostrar todos os trechos a pé no mapa de uma vez: o jogador só vê o primeiro até chegar à parada; fica para depois.
- Deixar a tarifa do ônibus de fora do cálculo: mandaria quem não tem US$ 2 para uma parada onde não pode embarcar.
- Streetcar nos dois sentidos de cada parada: a linha só corre para a frente (a volta é a segunda metade da rota); o planejador respeita isso.

## Impactos e riscos
- Cada pedido faz cerca de 20 buscas de caminhada (as paradas mais próximas de cada ponta, por tipo) e leva ~0,3 s no worker; o jogo pede de novo a cada 8 m andados. Se pesar no celular, baixe `stopChoices`.
- Os tempos do metrô são uma estimativa do carregamento do jogo; se o dono achar o metrô rápido ou lento demais, os números estão em `route-tuning.js`.
- O streetcar e o ônibus são tratados como sempre passando (o ônibus a cada 60 s; o streetcar pela frota): a espera real pode ser maior ou menor.

## Validação
`tests/map-navigation.test.js` (ônibus quando é o mais rápido e fora quando não há dinheiro, parada de streetcar e sentido único, serviço lento perde para a caminhada), `tests/route-audit.test.js` (Coliseum pela Union de metrô e a pé, St Clair no streetcar, a auditoria de amostra) e conferido no jogo: de perto da Union, a rota até o Coliseum manda andar 273 m ao ponto do ônibus, pegar o ônibus e andar 275 m.

## Resultado
Implementada como acima.

## Notas posteriores
*(append-only)*
