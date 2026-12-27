# 0204 · Ônibus entre a Union Station e o Coca-Cola Coliseum

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, ui, camera
- **Depende de:** 0129 (viagem de carro ao aeroporto: rota, viagem, câmera e tela), 0106 (economia: preços e `debit`), 0183 (cartão de dica "falta dinheiro"), 0133 e 0175 (Exhibition Place e Manitoba Dr), 0019 (Union Station)
- **Afeta:** `src/farewell/*` (a rota ganhou a opção `narrow`, a tela aceita rótulos, a viagem do ônibus usa o mesmo `farewellRide` do `main.js`), 0099 e 0173 (só por vizinhança: a faixa de informação do bonde e a do ônibus são irmãs), 0185 (carros ambiente saem da faixa do ônibus como saem da do carro de despedida)
- **Specs lidas antes de começar:** 0129, 0099, 0106, 0183, 0133, 0175, 0074, 0185, 0171, 0173

## Contexto
O dono pediu um ônibus que vai da Union Station ao Coca-Cola Coliseum: ao interagir paga US$ 2, entra no ônibus, a câmera fica como na viagem de carro ao aeroporto e o ônibus dirige um pouco rápido até o Coliseum; há também a volta, e o ônibus passa a cada 1 minuto. Cada ponta precisa de um ponto próprio, com placa e abrigo, marcado no mapa.

## Decisão
1. **Uma linha, duas pontas, uma parada em cada.** `src/bus/bus-line.js` guarda tudo o que é puro: as paradas (`union`, `coliseum`), a tarifa (`PRICES.bus`, US$ 2, em `economy.js`), a tabela de horários, a rota e a viagem. Nada ali toca a cena, a tela ou o save.
2. **Rota por ruas reais, gerada por ferramenta.** `tools/build_bus_route.py` lê as vias dos setores (como `build_farewell_route.py`), mas um ônibus não usa vielas nem expressas, **nunca dá meia-volta** (a busca guarda a via de onde veio) e cada parada fica sobre um trecho de via com sentido: o ônibus sai e chega sempre **do lado do meio-fio da parada**. Resultado em `src/bus/bus-route.json`: **ida** Front St W, Bathurst St, Fort York Blvd, Fleet St, Manitoba Dr (4,6 km: passa pelo Coliseum, dá a volta pelo laço Nova Scotia Ave, Nunavut Rd, Princes' Blvd, Canada Blvd e chega pelo lado do Coliseum); **volta** Manitoba Dr, Fleet St, Fort York Blvd, Bathurst St, Front St W (3,4 km). Um trecho de OSM que viraria o ônibus no cruzamento da Bay St (way 189607532) fica de fora (`BANNED`). Não toca na Bremner Blvd (outra tarefa corrige ali).
3. **Condução** é a da viagem de carro (`createRoute`/`createTrip`): curvas arredondadas (raio 10 m), faixa da direita (1,7 m), freia e acelera, para nas duas pontas. `createRoute` ganhou `narrow` (padrão `true`, o da despedida): com `false` o ônibus mantém a faixa até a parada e a média de suavização é simétrica nas pontas. Cruzeiro de 24 m/s (86 km/h), "um pouco rápido": **ida ~4 min 40 s, volta ~3 min 15 s**.
4. **A parada** (`bus-stops.js`): poste com tabuleiro (nome, "to …", "every 1 min"), abrigo de vidro com banco, lixeira e piso pálido, no lado do meio-fio da faixa do ônibus; obstáculos mantêm a personagem fora dos postes, do fundo do abrigo e do banco. Halo dourado do jogo (`world-markers`) no lugar onde ela espera, e um selo de ônibus vermelho no mapa e no minimapa (`map-icons.js`, `local-map.js`, com o nome no mapa grande).
5. **O ônibus que passa a cada minuto** (`bus-service.js`, `busAt`): em cada parada um ônibus chega (9 s), fica 24 s de portas abertas e sai (9 s); o ciclo é de 60 s e as duas paradas são defasadas em 30 s. O relógio da linha anda com o tempo da cena, então a pausa da viagem também o para. Perto da parada, uma faixa diz "Union Station · Next bus in 37 s" ou "Bus at the stop · doors open" (`#bus-info`, mesmo estilo da faixa do bonde).
6. **Embarque.** O botão de ação "Take the bus · $2 · to …" só aparece com o ônibus parado e ela a até 6,5 m do ponto de espera. A tarifa só é cobrada ao entrar (`economy.debit`, razão `bus`). **Sem dinheiro**: nada é cobrado nem começa; o cartão de dica do jogo (o do Kream) diz "You need $N more for the bus", que uma entrega paga US$ 10 e oferece "Mark it on the map" com o trabalho mais próximo (`pinPickup`). Se já há uma entrega em andamento, só um aviso.
7. **A viagem** reaproveita o `farewellRide` do `main.js` (`kind:'bus'`): ela fica oculta, a câmera segue o ônibus por trás como no carro (mais afastada: 11 m), a tela de pausa é a mesma (`createFarewellScreen` recebeu rótulos), a faixa à frente é limpa de carros, o ônibus reduz atrás de outro carro e espera o mapa à frente ser construído. O resto da interface fica escondido (`farewell.css` agora também esconde `.hud-top`, `.hud-left`, `.hud-menu`, `.move-hud`, `.hud-footer`, que vieram depois da 0129 e a viagem de carro também ficava com eles à vista). A viagem **não salva o lugar** (como a de despedida).
8. **Desembarque.** Ela sai no meio-fio da parada de chegada, num lugar livre do calçamento (`freeSpot`), de frente para o abrigo; o ônibus de viagem segue pela própria rota por 9 s e some, e a parada daquele ciclo não mostra um segundo ônibus.
9. **Semáforos depois.** `setBusGate(fn)` em `bus-line.js` é o único ponto de ligação: `fn({way,distance,pose})` devolve 0 a 1 (0 = sinal fechado à frente) e o ônibus reduz até parar; sem função definida a pista está sempre livre, então esta PR não depende de os semáforos existirem.
10. **Links de teste.** `?spawn=bus-union` e `?spawn=bus-coliseum` (qualquer build) põem a personagem na parada; `?wallet=20` dá dinheiro (só em desenvolvimento, como as outras flags de teste). Dev: `window.busReview` (serviço, embarque e ônibus de saída) e `farewellReview().seek()` para pular na rota.

## Alternativas consideradas
- **Uma só rota, ida e volta pela mesma linha** — descartado: Front St W tem duas pistas de mão única diante da Union e Manitoba Dr é de mão dupla com retorno em laço; a volta pelo mesmo traçado exigiria meia-volta em via. Cada sentido tem a sua rota calculada.
- **Parada nos dois lados da rua (quatro pontos)** — descartado: dobra o mobiliário e o mapa sem ganho; cada ponta é um terminal com um ponto só, no lado do prédio.
- **Passar pela via de serviço/laço do Coliseum** — descartado: vias `service` ficam de fora; a ida chega pela Manitoba pela direita do sentido, em frente à bilheteria e à memória 14.
- **Reescrever a viagem em vez de reaproveitar `farewellRide`** — descartado: o laço de quadro, a pausa, a faixa limpa, a espera do mapa e a câmera já estão testados; só mudam o veículo, a rota e o fim.
- **Cobrar ao chegar ou ao confirmar um cartão** — descartado: o pedido é pagar ao interagir; a cobrança só acontece se a viagem de fato começa.
- **Horário real por relógio do sistema** — descartado: o relógio da linha anda com o tempo da cena (pausa e esperas respeitadas).

## Impactos e riscos
- **FPS/celular:** dois ônibus de ~1,6 mil triângulos cada, desenhados só a menos de 260 m da personagem, e o mobiliário das paradas é um `Batch` por parada. A viagem percorre 4,6 km a 24 m/s como a do aeroporto (27 m/s): o `streaming` já olha à frente pela velocidade e o ônibus espera o setor (`ease`). **Medir em aparelho real** (AGENTS.md).
- **Fechar o jogo no meio da viagem:** ela volta ao último lugar salvo (antes de embarcar) e a tarifa já foi paga; o jogo não guarda estado de viagem (como a 0129).
- **Rota e dados:** a rota segue as vias OSM dos setores; se o mapa mudar, rodar `python3 tools/build_bus_route.py` de novo. O teste `tests/bus.test.js` falha se a rota perder continuidade ou voltar a ter meia-volta.
- **Trânsito ambiente:** os carros saem da faixa do ônibus (`setClearLane`), como no carro de despedida; não há colisão com outros veículos fora dela.
- **`farewell-route.js`:** `narrow` e a média simétrica só valem para o ônibus; a rota de despedida não muda (os testes da 0129 passam iguais).

## Resultado
Entregue: linha Union Station ↔ Coca-Cola Coliseum (ida 4,62 km, volta 3,40 km) por ruas reais, gerada por `tools/build_bus_route.py` em `src/bus/bus-route.json`.

- Uma parada em cada ponta (poste com placa, abrigo de vidro, banco, lixeira), um ônibus por parada a cada 60 s, com o tempo até o próximo na HUD.
- Embarque cobra US$ 2 só ao entrar (`economy.debit` idempotente). Sem dinheiro, aparece o cartão de dica do jogo com o trabalho mais próximo.
- Viagem reutiliza a câmera da viagem de carro (spec 0129), com ônibus mais rápido (24 m/s de cruzeiro) e desembarque em ponto livre.
- Paradas marcadas no mapa (ícone `bus`) e com brilho dourado no mundo; links `?spawn=bus-union` e `?spawn=bus-coliseum`.
- Gancho `busGate` pronto para semáforos, sem depender deles.
- Rua Bremner não foi tocada.

Validação: `tests/bus.test.js` (12 testes), testes de farewell, suíte completa, e uma ida e uma volta no navegador (cobrança, tip sem dinheiro, desembarque).

Fora de escopo / riscos: a tarifa se perde se o jogo fechar durante a viagem; FPS em celular real não medido.

## Notas posteriores
*(append-only)*

**Revisão do dono (PR 201):**
- Som: `src/bus/bus-sounds.js` (motor que sobe com a velocidade e ronco dos pneus, alto por dentro; sigilo dos freios e portas quando um ônibus chega ou sai de uma parada próxima). Usa a saída de áudio e o volume de som do jogo.
- Velocidade de cruzeiro de 24 para 38 m/s (32 na primeira revisão, 38 a pedido do dono).
- Meia-volta: a parada do Union passou para o lado da mão da ida (pista que segue para oeste na Front St W). A ida sai direto para oeste (4,38 km) e a volta chega ao ponto sem retorno (3,65 km). Teste novo garante que as duas saídas não fazem laço.
- Colisão: o ônibus do jogador espera na fila (a 16 m de centro a centro) atrás de qualquer ônibus de parada que esteja na faixa à frente; o ônibus que chega à parada de destino fica fora de cena enquanto ela rola até lá.
- Semáforos: `busGate` continua sendo o único ponto de ligação; o comentário em `bus-line.js` mostra como usar `lightNear` da spec dos faróis depois do merge dela, sem depender dela agora.
