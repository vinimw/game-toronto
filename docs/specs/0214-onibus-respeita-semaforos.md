# 0214 · O ônibus Union ↔ Coliseum respeita os semáforos

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, ui
- **Depende de:** 0204 (ônibus e o gancho `busGate`), 0203 (semáforos do mapa todo: `lightNear`, `covering`, ciclos), 0129 (viagem reaproveitada)
- **Afeta:** `src/bus/bus-signals.js` (novo), `src/bus/bus-line.js` (`busGate` passa `route`, `speed`, `blocked`), `src/main.js` (liga o gancho e a checagem de carro na saída), `tests/bus-signals.test.js`
- **Specs lidas antes de começar:** 0203, 0204, 0129, 0185

## Contexto
Pedido do dono (revisão da PR 201): o ônibus devia respeitar os faróis depois que a spec 0203 entrou. A 0204 deixou só o gancho `busGate`.

## Decisão
1. **Mesma luz dos carros.** O ônibus lê `registry.lightAt` (a mesma de `lightNear`) para o cruzamento por onde a rota passa. Os cruzamentos da rota (onde ela entra e sai do `reach` de cada um, via `covering`, então avenida larga funciona) são achados uma vez por rota (`crossingsAlong`).
2. **Frenagem.** A viagem escala a velocidade da rota por um número de 0 a 1 (`gate`). Para um vermelho o gate é `sqrt(2·a·folga) / velocidade da rota`, com a = 4 m/s²: o ônibus para com o meio a 7,5 m da borda do cruzamento (o nariz fica ~1,7 m antes). A 38 m/s a frenagem pede 180 m; olha-se 217 m à frente. A luz é lida **no instante em que ele chega** (distância / velocidade, no mínimo 7 m/s), então um verde que vai acabar já conta como vermelho.
3. **Nunca para dentro do cruzamento.** Dentro do cruzamento (ou já 3 m além da linha) atravessa. Se está rápido demais para parar na linha mesmo freando a 6,5 m/s² (só acima de 14 m/s), passa. Um verde com carro parado do outro lado (a 7 m da saída) vale como vermelho; se esperar mais de 30 s parado, ignora a checagem por 20 s (como os carros "esperou muito, vai").
4. **Junção dupla.** Avenidas divididas têm dois nós de semáforo a ~3 m, cada um com seu ciclo. Esperar os dois verdes ao mesmo tempo prendeu o ônibus 123 s em testes. Os cruzamentos separados por menos que o comprimento do ônibus (+2 m) são uma só junção: vale a luz do primeiro, e depois de entrar ele atravessa tudo sem parar no vão.
5. **Ônibus das paradas** não respeitam luz: rolam só 46 m para chegar e sair, longe de cruzamentos com luz. Fica de fora.

## Alternativas consideradas
- Parar sempre no vermelho com decisão só do estado atual: com 38 m/s o ônibus passaria no vermelho que acende perto demais ou frearia de forma brusca.
- Exigir os dois verdes na junção dupla: espera de dois ciclos (descartado).
- Tratar `lightNear` de raio 30: não cobre avenida larga nem as duas pistas (descartado a favor de `covering`).

## Impactos e riscos
- A viagem fica mais longa pelas esperas (ida e volta ~370 s em vez de ~250 s). Espera máxima de um vermelho ~34 s, mais a fila de carros.
- Depende de a rota estar dentro de uma rua que a 0203 reconhece; sem sinais carregados o gancho devolve 1 (ônibus livre).
- Não mexe nos faróis nem no tráfego geral.

## Resultado
- **Arquivos:** `src/bus/bus-signals.js`, `src/bus/bus-line.js`, `src/main.js`, `tests/bus-signals.test.js`.
- **Testes:** 12 novos (cruzamentos achados, verde livre, vermelho para na linha vindo de 38 m/s com frenagem máxima < 8 m/s² em 0,5 s, já dentro atravessa, perto demais passa, parado na linha segue o ciclo, saída bloqueada, junção dupla, rota real: 15–16 cruzamentos por sentido).
- **No jogo (Chrome headless):** ida e volta completas em tempo real; todas as paradas ficaram antes da linha (≈7 m da borda); nenhuma dentro de cruzamento; esperas de 4 a ~34 s.
- **Não medido:** FPS em celular.
