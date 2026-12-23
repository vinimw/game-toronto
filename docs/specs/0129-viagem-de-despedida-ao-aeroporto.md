# 0129 · Viagem de despedida até o aeroporto

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui, render, memorias, controles
- **Depende de:** 0118 (apartamento, `home-layout.js`/`home-actions.js`), 0126 (save e local salvo), 0123 (memórias do apartamento), 0112 (padrão de tela de viagem), 0019 (Config e acessibilidade das opções)
- **Afeta:** `src/home/` (novo ponto de uso no console), `src/main.js` (`startFarewell`, flag `metroBusy`), `src/spawn-link.js` (`?spawn=home-phone`), 0126 (o que o save guarda durante a viagem)
- **Specs lidas antes de começar:** 0118, 0120, 0123, 0125, 0126, 0112, 0108, 0019, 0074

## Contexto
O dono quer terminar o jogo com uma despedida: a personagem pede um Uber em casa, viaja de carro até a frente do aeroporto Billy Bishop e lá fica a última memória. No caminho aparecem na tela textos em primeira pessoa, escritos por ele, e a pessoa pode pausar tudo para reler. O mapa do aeroporto é de outra tarefa; as regras de liberação, os textos finais e a memória do aeroporto serão definidos depois.

## Decisão
1. **Onde se pede.** Um celular aceso sobre o console da entrada (`ANCHORS.phone`, `home-art.js`). O ponto só é oferecido quando a viagem está liberada (`farewellOpen`); antes disso não há brilho nem ação. Abre um cartão "Ride to the airport" com um botão. Não cobra nada: é uma despedida, não uma compra, e não mexe na economia (0106).
2. **A viagem** é uma tela própria sobre o jogo (como o metrô, 0112): a janela lateral do carro, desenhada em canvas 2D (`farewell-scene.js`), sem asset novo. Noite, lua, dois skylines em paralaxe, a CN Tower, casas e pinheiros nas primeiras ruas, o lago e as luzes da pista no fim, postes e faixas. A rota é só ilustrativa: nomes de ruas (`ROUTE`) e nada de mapa real; ela dura `RIDE_SECONDS` (84 s).
3. **Os textos** ficam num único arquivo, `src/farewell/farewell-lines.js`, com `from`/`to` em segundos. Todos os textos em primeira pessoa são **rascunhos** (`draft:true`): a tela mostra a etiqueta "Draft text" e o dono troca cada um pelas próprias palavras e apaga a marca. Nada ali fala pelo dono. Se ele escrever em português ou coreano, a exceção da 0123 (`memory-texts.js`) se estende a esse arquivo, com o teste de inglês.
4. **Pausa** (`createTrip`): um relógio da viagem que só anda sem pausa. Cena, texto, fade dos textos e a barra seguem esse relógio, então pausar congela tudo e continua do mesmo ponto. Botão Pause/Resume sempre visível (44 px), atalhos Espaço, P e Escape, toque na caixa "Paused"; sair da aba pausa sozinho. O texto fica legível e a tela escurece um pouco enquanto pausada.
5. **Quando libera** (`FAREWELL_RULE`): provisória, "todas as memórias menos `missingAllowed` (1)", sem contar memórias com `final:true` (a do aeroporto, depois). Está num lugar só, para o dono trocar. **Para testar sem cumprir:** `?farewell=open` abre o celular; `?farewell=ride` já começa a viagem; `?spawn=home-phone` começa dentro do apartamento junto ao celular. Os três funcionam em qualquer build e se combinam.
6. **Chegada** (`ARRIVAL`, `arrivalIn`): a região e a entrada do aeroporto são um dado. Enquanto a região `billy-bishop` não existir em `regionManifest`, a viagem termina com ela de volta ao apartamento e um aviso, e **nada é gravado**. Quando existir, a chegada marca `billy-bishop:drop-off` como lugar alcançado (`markArrival`), sai do apartamento e carrega a região. A memória do aeroporto e o fim do jogo ficam para a tarefa seguinte.
7. **Fechar o jogo no meio.** Durante a viagem `currentPlace()` devolve `undefined` (o mesmo `metroBusy` das viagens de metrô), então o save mantém o último lugar: o apartamento. Ao voltar, ela está em casa, nada foi cobrado nem contado, e pode pedir o Uber de novo. A viagem recomeça do início; não se guarda o ponto da viagem, porque assistir de novo não custa nada e evita um estado intermediário a sincronizar entre aparelhos (0126).

## Alternativas consideradas
- Salvar o instante da viagem e retomá-la — descartado: cria um estado novo para sincronizar entre aparelhos e, por ser uma cena curta, o recomeço é mais simples e justo.
- Dirigir o carro em 3D pelas ruas reais — descartado: o mapa do caminho (Parkwood até Eireann Quay) é grande, pesa no celular e nada nele foi importado; a janela desenhada é leve e não afirma ser o mapa de Toronto.
- Um item no menu ou no mapa para pedir o Uber — descartado: o dono pediu que se peça "da casa"; um objeto no apartamento mantém o jogo dentro do mundo.
- Textos já escritos por mim — descartado: são do dono; rascunhos marcados evitam que palavras minhas pareçam dele.
- Dependência nova de áudio ou vídeo — descartado (AGENTS.md); a viagem é silenciosa por ora, o som do carro pode vir depois pelo `audio-output.js`.

## Impactos e riscos
- **Celular/FPS:** canvas a no máximo 30 quadros/s e escala de pixel ≤ 1,5; skylines desenhados uma vez; a cena do jogo continua desenhando por baixo, como na tela do metrô. Medir em aparelho real antes de ampliar (AGENTS.md).
- **Acessibilidade:** texto em região `aria-live`, botão com rótulo, atalhos que não conflitam com o jogo (a tela captura as teclas), movimento reduzido apaga os fades.
- **Save:** nenhum campo novo antes da chegada; depois dela só `progress.arrivals`. Compatível com 0126.
- **Colisões de número:** a spec 0127 já existe em outra branch (Kream); esta usa 0129.

## Resultado
Implementado e verificado: `npm test` (779 testes, incluindo `tests/farewell.test.js`: regra de liberação, flags, textos em ordem e como rascunho, pausa, oferta do celular, alcance e spawn, chegada condicionada ao mapa, não salvar lugar na viagem). Visto no navegador: celular no console, `?spawn=home-phone&farewell=ride` abre a viagem, Espaço pausa e continua, rascunhos com etiqueta. Arquivos: `src/farewell/` (novo), `src/home/home-{layout,actions,art,scene}.js`, `src/spawn-link.js`, `src/main.js`, `tests/farewell.test.js`. Ficou de fora: som da viagem, memória e fim do aeroporto, o mapa do aeroporto, os textos do dono, a regra final de liberação.

## Notas posteriores
*(append-only)*
