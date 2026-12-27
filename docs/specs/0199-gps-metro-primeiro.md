# 0199 · GPS: a rota sempre existe, o metrô vem primeiro e o mapa acha o metrô mais próximo

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa, ui, mapa-dados
- **Depende de:** 0183 (rotas sem atravessar prédio, `nav-blocked.js`), 0181 (objetivo principal e rota), 0194 (rota própria da dica), 0019 (rede do metrô)
- **Afeta:** `src/map-navigation.js`, `src/toronto-walk-graph.js` (quem chama `route()` continua igual), `index.html`, `src/main.js` (mapa grande), 0183 (mesma regra de prédio, agora também medida de fora para dentro)
- **Specs lidas antes de começar:** 0018, 0019, 0183, 0181, 0194

## Contexto
O dono tentou traçar a rota até a Casa Loma a partir da St. Clair Avenue West (3976 E, 3496 N, a 779 m da estação St Clair West) e recebeu "A connected walking or subway route is not available for this destination". A rota do objetivo do streetcar (St Clair Station) também dava "não disponível" a mais de 4 km. Além disso, se existe caminho a pé a rota ignora o metrô (mandava andar 3346 m até o Coca-Cola Coliseum), e o mapa aberto não tem como achar o metrô mais próximo.

## Decisão
1. **Causa da falha: não era o filtro da PR 182** (`nav-blocked.js`). Confirmado ligando e desligando o filtro: a rota falha dos dois jeitos. A porta da Casa Loma (4476,9; -2899,6) está num **trecho isolado de 13 nós** (os caminhos do jardim), a 20 m da calçada mais próxima e a 24 m da rede principal. O planejador ligava cada ponta ao **único nó mais próximo** (o do jardim, sem saída) e, como o jardim não encontra a rede, devolvia "sem rota". A rede de caminhos tem 643 pedaços soltos.
2. **Correção geral** (`src/toronto-walk-graph.js`): cada ponta se liga ao nó mais próximo **de cada pedaço** da rede (até 3 pedaços, no máximo `maxJoinMetres` = 64 m) e a rota passa pelo pedaço que tem as duas pontas, escolhendo a menor. O caminho mais curto agora é A* com fila (a busca de 100 mil nós ficava lenta com várias rotas por pedido) e a busca do nó mais próximo usa uma grade de 32 m. A ligação a mais de 32 m foi aceita (era 32 m) porque o BMO Field tem a porta a 47 m do primeiro caminho, do outro lado do estádio.
3. **Metrô primeiro** (`src/map-navigation.js`, números em `src/route-tuning.js`, em metros de caminhada, fáceis de ajustar): até **600 m a pé** o destino é só andando (`walkOnlyMetres`). Acima disso, a rota é: andar até a estação, andar de metrô, andar da estação até o lugar, escolhida entre as 6 estações mais próximas de cada ponta pelo menor custo (caminhadas + 300 m de espera + 170 m por parada + 350 m por baldeação). O metrô só é usado se custar **no máximo 90%** da caminhada inteira (`metroMustBe`); se não ajuda (o destino já está ao lado da estação de saída, ou a estação mais próxima dele fica longe), a rota é a pé. Rotas "até uma estação" (`walkOnly`) são sempre a pé. A rota diz também quantas paradas tem cada trecho.
4. **Ilhas**: o ferry não era rota (os lugares das ilhas nunca tiveram caminho). Agora a rota leva ao Jack Layton Ferry Terminal (a pé ou de metrô) e diz "Buy a ticket and take the ferry to <ilha>" e "Then walk to <lugar>".
5. **Ligação que faltava** (`src/route-links.js`): uma trilha reta de 61 m da porta do BMO Field ao caminho mais próximo que a alcança sem cruzar prédio. A lista cresce quando a auditoria achar outra porta solta.
6. **Mapa aberto: "Nearest subway"** (`#map-nearest-metro`, no cabeçalho do mapa, também no celular): escolhe a estação aberta mais próxima de onde ela está e traça a rota a pé até lá (centraliza o mapa nela). Some dentro de casa.
7. **Auditoria automática** (`tools/audit-routes.mjs`, `tools/route-world.mjs`, `tests/route-audit.test.js`): rotas de muitos pontos da cidade (e de cada estação, memória e lugar) até todos os alvos do jogo (122: lugares, estações, as 14 dicas de memória, o objetivo do streetcar): a rota existe, termina a menos de 64 m do lugar, não passa 4 m seguidos dentro de um prédio (fora os 14 m das pontas), tem passos claros. A execução completa são cerca de 15 000 rotas (`node tools/audit-routes.mjs`, alguns minutos); o teste roda uma amostra.

## Alternativas consideradas
- Tirar o filtro da PR 182: não era a causa e voltaria a rota por dentro de prédios.
- Ligar as pontas ao nó mais próximo de qualquer pedaço, sem testar se há caminho: foi o bug.
- Juntar à força os 643 pedaços soltos da rede: criaria atalhos por dentro de prédios; só os que alguém precisa alcançar são ligados pelo destino.
- Limite do metrô em tempo (minutos): os custos em metros dão o mesmo resultado e leem-se melhor.
- Ônibus e streetcar na rota: ficam para outras specs (não entram aqui).

## Impactos e riscos
- A rota passa a ter dois tipos (`mode: 'walk'|'metro'`); o desenho no mapa continua sendo só a caminhada até a estação (a do fim aparece quando ela sai do metrô e a rota é refeita).
- O planejador faz até 12 buscas por pedido (A* com fila, cerca de 80 ms em média no Node); roda no worker.
- Muitos destinos ainda têm caminhos a pé longos por falta de ligação no mapa (o Coliseum fica a 4,5 km a pé da estação mais próxima): o metrô ajuda pouco ali. O ônibus da Union ao Coliseum (outra tarefa) resolve.
- O limite de 600 m e os custos podem ser ajustados em `src/route-tuning.js` sem mexer no planejador.

## Validação
`tests/map-navigation.test.js` (metrô primeiro, perto a pé, metrô não ajuda, `walkOnly`, limites em um objeto, trecho solto, ferry), `tests/route-audit.test.js` (Casa Loma a partir da St Clair, todos os alvos, ligações sem prédio, botão no HTML e no `main.js`), `tools/audit-routes.mjs` completo e conferido no jogo (desktop e celular): do ponto da St Clair West a Casa Loma dá 1008 m a pé; "Nearest subway" no mesmo ponto traça 74 m até a St Clair West.

## Resultado
Implementada como acima.

## Notas posteriores
*(append-only)*
