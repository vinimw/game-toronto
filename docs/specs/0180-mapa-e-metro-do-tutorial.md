# 0180 · Tutorial, parte 2: mapa do metrô (estações cinza e visitadas) e dicas 9, 10, 12 e 14

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, mapa-dados, memorias
- **Depende de:** 0111 (diagrama do metrô), 0126 (jornada salva), 0173 (tutorial, dicas e estado)
- **Afeta:** `src/metro.js`, `src/metro-map.js`, `src/styles.css`, `src/game-state.js`, `src/tutorial/*`, `src/main.js` (mapa em casa, viagem de metrô, descida do streetcar)
- **Specs lidas antes de começar:** 0019, 0111, 0123, 0126, 0173

## Contexto
PR 2 de 3 do tutorial. O dono quer que o diagrama do metrô mostre em cinza a estação que ainda não foi visitada (mas está aberta para viajar) e na cor de hoje a que já foi, e que quatro dicas expliquem isso: 9 e 10 (primeira abertura do mapa), 12 (depois da memória da cama) e 14 (primeira vez que o diagrama de viagem abre). Nenhuma estação construída fica bloqueada.

## Decisão
- **Três estados no diagrama:** *visitada* (visual de antes: nome em negrito, anel escuro), *aberta e não visitada* (cinza, ainda clicável, texto "… · not visited yet") e *ainda não existe no jogo* (mais apagada). A viagem não muda: cinza não é bloqueio. A configuração "Subway to every station" continua valendo.
- **O que conta como visita:** `progress.arrivals` (quem já andou até a estação, então saves antigos não perdem cor nem viagem), mais `progress.stationsVisited`, novo, gravado ao parar no portal da estação, ao chegar de metrô e ao descer do streetcar em St Clair ou St Clair West. Fica à parte de `arrivals` para não mudar objetivos nem avisos de chegada. Vai junto com a jornada (autosave e nuvem).
- **Mapa durante o tutorial:** em casa o mapa normal não abre. Enquanto há dica do tutorial, o botão Mapa (M) abre o diagrama do metrô, só para ver (sem viagem, sem "you are here", sem missões). Como a cidade ainda não foi construída, as estações abertas vêm da rede TTC menos três ainda não construídas (`NOT_BUILT_YET`: Summerhill, Lawrence, York Mills).
- **Dicas de uma vez só** (`MAP_TIPS`, `METRO_TIP`, `AFTER_BED_TIP` em `tips.js`), lembradas em `progress.tutorial.seen`: 9 e 10 sobre o mapa do tutorial, uma por vez; 14 na primeira abertura do diagrama de viagem; 12 em casa, quando a memória da cama já foi aberta e nada está aberto na tela (nunca no replay). A 12 já cita as dicas pagas, como aprovado; o recurso em si vem depois. Os textos são os aprovados, sem contrações, igual ao resto das dicas.
- Os cartões dessas dicas ficam acima da camada de modais (`z-index` 11).

## Alternativas consideradas
- Mostrar só o metrô no mapa local da cidade: descartado, em casa a cidade nem existe e o mapa local ficaria sem dados.
- Gravar a visita em `progress.arrivals`: descartado, dispararia a lógica de objetivos e avisos de chegada.
- Bloquear estações não visitadas: descartado pelo dono, cinza só indica "ainda não visitada".

## Impactos e riscos
- Saves antigos: nada é perdido; quem já andou até uma estação a vê colorida, as outras ficam cinza e abertas.
- `NOT_BUILT_YET` é uma lista manual: se uma dessas estações for construída, a lista precisa sair.
- A dica 5 diz "Pick any place and I will draw the way there": no tutorial o mapa é só o diagrama; o texto aprovado foi mantido.

## Resultado
Arquivos: `src/metro.js`, `src/metro-map.js`, `src/styles.css`, `src/game-state.js`, `src/tutorial/{tips,tutorial,tutorial-ui}.js`, `src/tutorial/tutorial.css`, `src/main.js`, `tests/metro-map.test.js`, `tests/tutorial.test.js`. `node --test tests/*.test.js` passa. Falta: poses específicas para as dicas 10 (piscando) e 12 usam as poses existentes (`thumb`).

## Notas posteriores
*(append-only)*

- 0239 torna o lembrete após a cama explícito sobre a lâmpada e o preço; tocar no botão dispensa o lembrete antes do fluxo real para evitar sobreposição.

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.
