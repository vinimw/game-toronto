# 0208 · Corte reto das vias ao correr rápido e carros sem pista

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, controles
- **Depende de:** 0018 (blocos carregados por distância), 0101 (espera na borda de um bloco em construção), 0185 (carros de ambiente)
- **Afeta:** `src/toronto-sectors.js`, `src/toronto-scene.js`, `src/player-controller.js`, `src/main.js`, `src/ambient-sim.js`, `tests/pace-towards-unbuilt.test.js`, `tests/ambient-traffic.test.js`
- **Specs lidas antes de começar:** 0018, 0101, 0185, 0191, 0205

## Contexto
O dono mandou uma foto da Spadina Rd (4695 m L, 2394 m N), olhando para o norte com a Casa Loma ao fundo: a pista e as calçadas terminavam num corte reto, depois só gramado, prédios escuros sem detalhe e um táxi andando sem rua, embora o minimapa mostrasse as ruas.

## Causa
Os dados estão completos: todos os blocos de 200 m dessa região (x 3200 a 6200, z -4400 a -1400) existem em `public/data/toronto-context/` e são jogáveis, com ruas, calçadas e prédios. O corte é o bloco seguinte (z -2600 a -2400) ainda não construído. A foto foi tirada com o multiplicador de teste em 8× (vai até 15×): a 40 m/s ou mais ela cruza um bloco em cerca de 5 s e a fila de construção (um bloco por vez, quadro a quadro) não acompanha, então ela chega ao limite do que está construído. Parada ali, o bloco abre em seguida (confirmado em 1×: a rua aparece sozinha). O táxi era um carro de ambiente (spec 0185) que já corria por uma rua de bloco construído e seguiu para o bloco vizinho, ainda sem pista: o carro só era retirado fora da vista.

## Decisão
- **Freio suave antes do bloco que falta** (`paceTowardsUnbuilt`, `src/toronto-sectors.js`): olhando a direção em que ela anda, um ponto a cada 8 m até 70 m à frente; se o primeiro bloco jogável ainda em construção está a *d* metros, ela mantém *d*/70 do ritmo (piso de 12%). Assim ela chega à borda devagar e o bloco abre antes, em vez de bater num corte. `PlayerController.move` aceita `pace` e `torontoCityArt` expõe `pace`. Só blocos jogáveis (corredor) contam; fora deles vale a regra de fim de mapa de sempre.
- **Carros param onde a pista acaba** (`src/ambient-sim.js`): cada carro olha `4 + v²/14` m à frente na sua rua; se ali não há pista construída (`drivable`), freia até parar; parado por 8 s sai da cena, mesmo à vista. Um carro cuja posição já não tem pista também sai na hora, à vista ou não.

## Alternativas consideradas
- Limitar o multiplicador de teste a 4×: tira a ferramenta que o dono usa para atravessar o mapa.
- Carregar mais blocos à frente ou construir dois por vez: pesa no FPS de celular (regra do AGENTS.md) e só adia o problema para velocidades maiores.
- Refazer as ruas dessa região no importador: os dados já estão certos; seria trabalho jogado fora.

## Impactos e riscos
Com o multiplicador em 1× quase nada muda: só se o bloco da frente estiver em construção ela desacelera nos últimos 70 m. A espera pode ser mais longa em aparelho lento; o aviso "This block is still loading" da spec 0101 continua valendo na borda. Os carros de ambiente que esperam no corte somem após 8 s e nascem de novo noutra rua.

## Validação
`tests/pace-towards-unbuilt.test.js` (ritmo, direção contrária, piso, controlador) e um teste novo em `tests/ambient-traffic.test.js` (carro à vista nunca passa do fim da pista; falha sem a correção). No navegador, a 15× a rua da Spadina aparece inteira ao norte do ponto da foto. FPS em celular real e a volta no ponto da foto a 8× ficam com o dono.

## Resultado
Implementada; validação do dono pendente.

## Notas posteriores
*(append-only)*
