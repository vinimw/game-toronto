# 0129 · Viagem de despedida até o aeroporto

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui, render, mapa-dados, memorias, controles
- **Depende de:** 0133 (rua e alça do aeroporto), 0118 (apartamento, `home-layout.js`/`home-actions.js`), 0126 (save e local salvo), 0123 (memórias do apartamento), 0112 (padrão de tela de viagem), 0019 (Config e acessibilidade das opções)
- **Afeta:** `src/home/` (novo ponto de uso no console), `src/main.js` (`startFarewell`, flag `metroBusy`), `src/spawn-link.js` (`?spawn=home-phone`), 0126 (o que o save guarda durante a viagem)
- **Specs lidas antes de começar:** 0118, 0120, 0123, 0125, 0126, 0112, 0108, 0019, 0074

## Contexto
O dono quer terminar o jogo com uma despedida: a personagem pede um Uber em casa, viaja de carro até a frente do aeroporto Billy Bishop e lá fica a última memória. No caminho aparecem na tela textos em primeira pessoa, escritos por ele, e a pessoa pode pausar tudo para reler. O mapa do aeroporto é de outra tarefa; as regras de liberação, os textos finais e a memória do aeroporto serão definidos depois.

## Decisão
1. **Onde se pede.** Um celular aceso sobre o console da entrada (`ANCHORS.phone`, `home-art.js`). O ponto só é oferecido quando a viagem está liberada (`farewellOpen`); antes disso não há brilho nem ação. Abre um cartão "Ride to the airport" com um botão. Não cobra nada: é uma despedida, não uma compra, e não mexe na economia (0106).
2. **Um carro de verdade no mapa 3D** (revisão 1, pedido do dono). Ao pedir, ela sai pela porta (`leaveHome`) e um sedan do próprio jogo (`parkedCarGroup`, `farewell-car.js`) percorre as ruas do mapa, da frente do prédio na Parkwood até a alça de desembarque no fim da Eireann Quay (`DROP_OFF`, mesma cidade, sem região nova). Ela vai de passageira: o avatar fica oculto e a câmera acompanha o carro por trás. O carro anda sozinho, na faixa da direita.
3. **A rota** sai de uma ferramenta, `tools/build_farewell_route.py`, que lê as vias de carro dos setores (`public/data/toronto-context`), liga as pontas cortadas entre setores, respeita mão única, evita vias expressas e prefere ruas principais. Resultado em `src/farewell/farewell-route.json`: Parkwood Ave, St Clair Ave W, Bathurst St, Eireann Quay, 6,5 km, contínua. Com o mapa do aeroporto (spec 0133) na main, a busca chega sozinha à alça de desembarque, por ruas de verdade; o trecho planejado (`TAIL`) só é usado se essas ruas sumirem dos dados.
4. **Condução** (`farewell-route.js`): curvas arredondadas (raio 9 m), faixa da direita (1,8 m), velocidade que cai nas curvas (3,2 m/s² laterais), acelera (2,4 m/s²) e freia (3,2 m/s²) e para nas duas pontas. Cruzeiro de 27 m/s (97 km/h), mais rápido que o trânsito real dessas ruas de propósito: **a viagem dura cerca de 4 min 40 s**, no lugar de uns 12 min. Subida e descida inclinam o carro.
5. **O mapa não fica para trás.** Antes de avançar, a viagem olha o setor 160 m à frente (ou 6 s de viagem); se ainda não está construído, o carro quase para e os textos esperam com ele. Por isso os textos andam com a **posição na rota** (`from`/`to` como fração do caminho), não com um relógio.
6. **Os textos** ficam num único arquivo, `src/farewell/farewell-lines.js`. Todos os textos em primeira pessoa são **rascunhos** (`draft:true`): a tela mostra a etiqueta "Draft text" e o dono troca cada um pelas próprias palavras e apaga a marca. Nada ali fala pelo dono. Se ele escrever em português ou coreano, a exceção da 0123 (`memory-texts.js`) se estende a esse arquivo, com o teste de inglês.
7. **Pausa**: `createTrip` guarda a distância percorrida, só anda sem pausa, e o `animate` zera o tempo do quadro enquanto está pausado, então carro, trânsito, pessoas, câmera e sons ficam parados e a viagem continua do mesmo ponto. Botão Pause/Resume sempre visível (44 px), atalhos Espaço, P e Escape, toque no cartão "Paused"; sair da aba pausa sozinho. O texto fica legível enquanto pausado. Durante a viagem o resto da interface do jogo fica escondido.
8. **Quando libera** (`FAREWELL_RULE`): provisória, "todas as memórias menos `missingAllowed` (1)", sem contar memórias com `final:true` (a do aeroporto, depois). Está num lugar só, para o dono trocar. **Para testar sem cumprir:** `?farewell=open` abre o celular; `?farewell=ride` já começa a viagem; `?spawn=home-phone` começa dentro do apartamento junto ao celular. Os três funcionam em qualquer build e se combinam.
9. **Chegada:** o carro para na alça de desembarque (nos últimos 70 m a faixa converge para o meio da rua, porque a alça é estreita e a roda direita subia no canteiro), espera 2,6 s com "Billy Bishop Toronto City Airport" na tela, e ela desce no calçamento atrás ou ao lado do carro, de frente para o terminal. A chegada em si (texto, progresso e `billy-bishop:drop-off`) é a da spec 0133: acontece sozinha quando ela está ali, a viagem não a grava por conta própria. A memória do aeroporto e o fim do jogo ficam para a tarefa seguinte.
10. **Fechar o jogo no meio.** Entre a porta e a chegada `currentPlace()` devolve `undefined`, então o save mantém o último lugar: o apartamento. Ao voltar, ela está em casa, nada foi cobrado nem contado, e pode pedir o Uber de novo. A viagem recomeça do início; não se guarda o ponto da viagem, para não criar um estado intermediário a sincronizar entre aparelhos (0126).

## Alternativas consideradas
- Salvar o instante da viagem e retomá-la — descartado: cria um estado novo para sincronizar entre aparelhos e, por ser uma cena curta, o recomeço é mais simples e justo.
- Janela de carro desenhada em canvas (primeira versão desta PR) — substituída: o dono quer ver o carro percorrer as ruas do mapa de verdade.
- Dirigir o carro na mão do jogador — descartado por ora: o pedido é o carro percorrer o caminho; a condução automática garante que a viagem sempre chegue e case com os textos.
- Cortes (fade) para pular trechos longos — descartado: a rota é contínua; o que encurta a viagem é a velocidade de cruzeiro.
- Um item no menu ou no mapa para pedir o Uber — descartado: o dono pediu que se peça "da casa"; um objeto no apartamento mantém o jogo dentro do mundo.
- Textos já escritos por mim — descartado: são do dono; rascunhos marcados evitam que palavras minhas pareçam dele.
- Dependência nova de áudio ou vídeo — descartado (AGENTS.md); a viagem é silenciosa por ora, o som do carro pode vir depois pelo `audio-output.js`.

## Impactos e riscos
- **Celular/FPS:** é o mapa inteiro sendo percorrido a 27 m/s (um setor de 200 m a cada ~7 s). O streaming já olha à frente pela velocidade, e o carro espera o setor; **medir em aparelho real** (AGENTS.md), principalmente em Bathurst St, que é a rua mais cheia.
- **Acessibilidade:** texto em região `aria-live`, botão com rótulo, atalhos que não conflitam com o jogo (a tela captura as teclas), movimento reduzido apaga os fades.
- **Trânsito e pessoas** do mapa não enxergam o carro da viagem (não há colisão); ela é uma cena guiada.
- **Save:** nenhum campo novo antes da chegada; depois dela só `progress.arrivals`. Compatível com 0126.
- **Colisões de número:** a spec 0127 já existe em outra branch (Kream); esta usa 0129.
- **Depende da spec 0133** (mapa do aeroporto): as ruas do último trecho e a alça `drop-off` (`exhibition-place.js`, mesmo ponto `DROP_OFF`).

## Resultado
Implementado e verificado: `npm test` (inclui `tests/farewell.test.js`: regra de liberação, flags, textos em ordem e como rascunho, rota contínua do portão ao drop-off, linha dirigida suave, faixa da direita, limites de aceleração e freio, duração entre 3 e 7 min, pausa, carro retido pelo mapa, não salvar lugar). No navegador (Chromium sem GPU, muito lento, então o carro foi levado por `farewellReview.seek`): celular no console, `?spawn=home-phone&farewell=ride` leva até a rua, o carro aparece na Parkwood, anda pela faixa da direita na Bathurst, a pausa congela a distância exatamente e a chegada na alça mostra a personagem ao lado do carro. Arquivos: `src/farewell/` (`farewell-route.js`/`.json`, `farewell-trip.js`, `farewell-lines.js`, `farewell-car.js`, `farewell-screen.js`, `.css`), `tools/build_farewell_route.py`, `src/home/home-{layout,actions,art,scene}.js`, `src/spawn-link.js`, `src/main.js`, `tests/farewell.test.js`. **Revisão no Mac do dono (com GPU):** viagem completa de 5 min 10 s sem paradas, 58 a 60 FPS (mínimo 53); a pausa congela os 165 carros do trânsito e o bonde (o relógio da cena `toronto-scene.js` passou a obedecer `setFrozen`); o carro reduz atrás de outro carro na St Clair (`carAt`) e não espera quadras que não existem (`sectorExists`); a câmera começa perto, atrás do carro; na ponte da Bathurst o carro desce o degrau real e a câmera acompanha por um ponto suavizado que nunca fica abaixo da rua. Ficou de fora: som da viagem, memória e fim do aeroporto, os textos do dono, a regra final de liberação, FPS em celular real e o carro em velocidade real num computador (não visto em movimento contínuo).

## Notas posteriores
*(append-only)*
