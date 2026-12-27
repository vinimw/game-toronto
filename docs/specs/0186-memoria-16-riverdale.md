# 0186 · Memória 16: sentar no mirante do Riverdale Park

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, personagem, ui, mapa-dados
- **Depende de:** 0152, 0153, 0114 (memórias por interação), 0145 (memórias seladas), 0175 (cartão `scene`), 0182 (cartão de dica do tutorial, PR 178 ainda não mergeada)
- **Afeta:** 0152, 0153, 0183 (memória 15, Kream, também mexe em `src/memories.js`, `memory-art.js`, `texts.json.enc` e na memória de demonstração), 0182 (personagem ganha `sitPhase` e `canPlaySit`)
- **Specs lidas antes de começar:** 0114, 0145, 0175, 0182, 0183

## Contexto
A memória 16 é diferente das outras: ao chegar ao mirante do Riverdale Park (colina leste, pista de corrida, skyline com a CN Tower), aparece uma dica pedindo para sentar. Ela/ele senta na grama olhando a vista e isso desbloqueia a memória.

## Decisão
- **Brilho (revisão 1, pedido do dono):** a memória brilha no ponto onde ela interage (`OFFER_AT`, 5 m atrás do assento) com o destaque de proximidade da spec 0152 (tela, chão, cartão flutuante, zumbido), mesmo abrindo por interação. `sitOnly` impede que o E abra a memória ali: só o botão "Sit down" da dica a abre, andando até o assento.
- **Luz dourada (revisão 1):** enquanto a memória não foi aberta, num raio de 450 m do assento (esmaecendo até 600 m) a luz fica no fim de tarde (17h30), seja qual for a hora do jogo (`goldenHourWeight`, `setLock` em `day-night.js`, com mistura suave). Depois da memória, o ciclo normal volta, com o pôr do sol de sempre.
- **Direção e trava (revisão 2):** ela senta virada para o sol (azimute 237°, `SUN_BEARING`), com a câmera fixa atrás dela desde o "Sit down" até a memória abrir; teclas, joystick e arrasto/zoom da câmera ficam travados (`locked`; desiste após 25 s se o sentar não acontecer). O cartão flutuante e o brilho somem enquanto ela anda e senta.
- **Local:** assento em (8947, -1984), virado para a skyline (yaw -3.94), âncoras `memory-riverdale` (6 m atrás, olhando o assento) e `memory-riverdale-view` (no assento) em `src/riverdale-memory.js`.
- **Dica:** reaproveita `createTipCard` da PR 178, mostrada uma vez ao chegar a 7 m do assento, com o personagem do outro gênero e o botão "Sit down". Vale para todos os jogadores.
- **Sentar:** máquina de estados `createRiverdaleSit` (parado, caminhando, sentando, pronto). Caminha até o assento, vira para a vista e toca o sentar existente da mulher (`GroundSitPlayback`). O homem não senta (decisão do dono, revisão 3): ele anda até o ponto, vira para o sol e cruza os braços com o clipe que já existe (`fold-arms`); ao terminar de cruzar (2,6 s) conta como "sentado" para abrir a memória. A dica dele diz "Let's stand here..." com o botão "Take it in". Qualquer movimento solta o personagem.
- **Desbloqueio:** gatilho `interaction` com `objectId` `riverdale:sit` passando por `announceHome`. Sem destaque de proximidade (memória aberta por interação).
- **Cartão:** estilo `scene` (uma imagem inteira, texto em CSS, camadas animadas: nuvens, luzes, grama, borla, brilho, piscada), em inglês, português e coreano. Arte gerada por `tools/art/build_riverdale_postcard.py`, tudo selado (`public/assets/memories/locked/riverdale-*.enc`); fonte coreana e letras regeneradas.
- **Álbum:** com a spec 0189 mesclada, o álbum tem 20 blocos (`ALBUM_SLOTS` 20) e a demonstração fica no 20; a 16 é a do Riverdale.

## Alternativas consideradas
- Sentar só para a mulher — descartada: a dica precisa funcionar para todos.
- Gatilho por proximidade, sem sentar — descartada: o pedido é desbloquear ao sentar.
- Reutilizar o `LOOKOUT` existente (8909, -2065) — descartado: o assento escolhido pelo dono é outro ponto da colina.

## Impactos e riscos
- Conflito esperado com a PR 182 (memória 15): `ALBUM_SLOTS` e número da demonstração em `src/memories.js`, `SCENES` em `memory-art.js`, `texts.json.enc` (rodar `npm run memories -- lock`), letras/fonte coreana (`build_memory_font.py`), `PLACE_TITLES` em `check-pages-dist.mjs` e contagem em `tests/memory-lock.test.js`.
- A PR está empilhada sobre a PR 178 (`feat/tutorial-tips` mesclada): precisa entrar depois dela.
- O pino do link do Maps aponta para o lado oeste do parque; o local da foto e do assento é a colina leste.

## Resultado
Memória 16 funcionando em ambos os personagens, nos três idiomas e no celular. 990 testes passam (novo `tests/riverdale-memory.test.js`; ajustados os testes do álbum para duas páginas). Verificado no navegador: dica, caminhada, sentar, desbloqueio, cartão e levantar.

## Notas posteriores
*(append-only)*
