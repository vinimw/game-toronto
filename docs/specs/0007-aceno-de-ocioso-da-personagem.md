# 0007 · Aceno de ocioso da personagem

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** personagem, controles, performance
- **Depende de:** 0001 (item 10: GLB aprovado mantido byte a byte; item 11: IK e molas dependem do preset de qualidade), 0005 (o avatar é baixado e preparado dentro do loading; `prepareApprovedAvatar` continua sendo o ponto de montagem)
- **Afeta:** `src/approved-character/avatar.js`, `src/character.js` (opções do avatar), `src/main.js` (laço do quadro e entrada do jogador), `src/controls.js` (novo `isPressing`), IK dos pés (peso reduzido durante o gesto); 0001 (itens 10 e 11)
- **Specs lidas antes de começar:** 0001, 0002, 0005 (as demais não tocam personagem nem controles)

## Contexto
Se o jogador deixar a personagem parada por 5 segundos sem fazer nada, ela deve se virar para a câmera (para o jogador na tela), dar um tchauzinho e, se possível, sorrir. Se continuar parado, repete o gesto 15 segundos depois, e assim por diante. Qualquer ação do jogador zera a contagem.

## Decisão
**Estado real do modelo** (inspecionado no GLB): uma malha única com 176 mil triângulos, 36 ossos (`UpperArm.R`, `Forearm.R`, `Hand.R`, `Head`, …), 7 clipes (`Idle`, `Walk`, `Run`, `Sprint`, `Start`, `Stop`, `Turn`), **sem** morph targets, **sem** ossos de rosto, e uma textura atlas única (`Material_0`) em que o rosto está embutido. Não existe clipe de aceno, e o GLB não pode ser alterado (spec 0001, item 10).

1. **Temporização pura** (`idle-greeting.js`): constantes nomeadas `IDLE_FIRST_DELAY = 5`, `IDLE_REPEAT_DELAY = 15`, `GREETING_DURATION = 4.4`, `GREETING_CANCEL_SECONDS = .35`. Uma máquina de estados `waiting → greeting → waiting` (e `greeting → cancelling → waiting`) que só recebe `dt` e um booleano `still`; sem relógio, DOM nem Three.js, portanto testável. O intervalo de 15 s conta **a partir do fim** do gesto anterior (a personagem fica 15 s parada em pose normal antes de repetir). Qualquer atividade volta a espera para 5 s e zera a sequência (volta a ser 5 s e depois 15 s).
2. **Aceno procedural sobre o clipe `Idle`**: depois do `mixer.update`, a rotação do braço direito (ombro e cotovelo) é somada em eixos do mundo (`greeting-bones.js`), então o `Idle` continua rodando por baixo (respiração, mãos soltas) e nenhum clipe novo é necessário. A curva do gesto (`greetingPose`) vale 0 no início e no fim, então entra e sai do `Idle` sem estalo: vira (0–0,9 s), levanta o braço (0,55–1,25 s), acena num balanço leve do antebraço (~1,6 Hz, ±14°) por ~2 s. O braço é rolado ~77° sobre o próprio eixo antes de dobrar o cotovelo, para que a dobra use a dobradiça natural do cotovelo; dobrar em torno de outro eixo torcia a malha do antebraço e da mão (distorção vista na primeira versão), abaixa o braço e desvira (3,3–4,4 s).
3. **Virar para a câmera sem tocar no rumo do jogo**: a rotação é aplicada só ao grupo visual do avatar (`visual.rotation.y = π + virada·ângulo`); `root.rotation.y` (usado por movimento, câmera e controles) não muda. O ângulo até a câmera é travado no início e depois acompanhado de forma contínua (sem inverter o sentido quando a câmera está exatamente atrás). Durante a virada o peso do IK dos pés cai a 0 e volta junto, para o pé plantado não brigar com o corpo girando.
4. **"Fazer algo"** é decidido em `main.js` a cada quadro: não está `still` se há UI aberta/loading/transição (`blocked`), tecla pressionada, joystick/botão de correr/arraste de câmera segurados (`controls.isPressing()`), entrada de movimento, velocidade > 0,05, ou qualquer `keydown`, `pointerdown`, `wheel`, `touchstart` ou `pointermove` com botão apertado desde o quadro anterior (cobre mapa, álbum, ajuda, E, zoom e giro de câmera). Só passar o mouse sem apertar não conta. `resetMotion()` (perda de foco, aba oculta, troca de cena) também zera o gesto e o contador.
5. **Sorriso**: o modelo não tem como sorrir (sem morph/osso/textura separada, e repintar o atlas exigiria arte nova). Foi feita uma **boca-sorriso procedural**: uma malha de uma lente fina (20 triângulos, material `MeshBasicMaterial` rosado, `depthTest` desligado) filha do osso `Head`, posicionada em cima da boca da textura, que cresce e aparece com a curva do gesto e fica invisível (`visible=false`, sem chamada de desenho) o resto do tempo. A cabeça **não** se mexe: a primeira versão inclinava a cabeça e o sorriso aparecia/sumia enquanto o corpo ainda girava, o que lia como um tranco no rosto; agora o sorriso só existe com ela de frente (fade-in depois da virada, fade-out antes de desvirar). **Limitação documentada:** é uma sobreposição, não uma expressão do rosto: não mexe nos olhos nem nas bochechas, e a posição foi ajustada à mão para este GLB (se o modelo for trocado, `MOUTH` em `greeting-bones.js` precisa ser recalibrado).
6. **Revisão em dev**: `?idle-first=<s>&idle-repeat=<s>` encurta as esperas, só com `import.meta.env.DEV`; no build de produção o parâmetro é ignorado.
7. **Fora do escopo**: avatar procedural de fallback (sem GLB) não recebe o gesto (`still` é ignorado).

## Alternativas consideradas
- **Girar `root.rotation.y`** para encarar a câmera: afetaria o rumo usado pelo movimento, pelo acoplamento câmera/corpo (`third-person-rig`) e pelos clipes de virar; um estalo ao voltar seria difícil de evitar. Descartado em favor do grupo visual.
- **Novo clipe de aceno no GLB** (exportar da ferramenta de arte): exigiria alterar o arquivo aprovado byte a byte (spec 0001, item 10) e reabrir o cache versionado de 9,3 MiB. Pode ser trocado depois se houver clipe autoral (a curva procedural sai e entra um `Action`).
- **Reaproveitar o clipe `Turn`**: sua rotação raiz é descartada pelo carregador (ângulo fixo menor que 180°) e ele é feito para giros curtos; não serve para encarar a câmera de qualquer ângulo.
- **Sorriso por textura** (trocar o atlas): exigiria arte nova do rosto no atlas embaralhado e duplicaria 0,5 MiB de textura; **por morph target**: não existe. Descartados.
- **Contagem dos 15 s a partir do início do gesto**: deixaria só 10,6 s de pausa entre gestos; a leitura "15 s depois" ficou como 15 s de parada depois do gesto terminar. Fácil de trocar (`this.wait` no fim do gesto).
- **Relógio real em vez de `dt` do quadro**: o jogo já limita o `dt`; em quadros lentos (< 20 FPS) o gesto e a espera ficam mais longos que o relógio, o que foi aceito para manter a lógica pura.

8. **Idempotência do gesto sobre o mixer** (bug achado na revisão: a mão/braço "piscava"): o `AnimationMixer` do Three.js só reescreve um osso quando o valor animado mudou desde o quadro anterior (nunca num quadro de `dt` 0, por exemplo). A rotação somada ao braço então se acumulava naquele quadro e a pose dava um pulo de 1 quadro (braço na frente do rosto, braço reto para o lado). Agora `GreetingBones` guarda a pose do clipe antes de somar e a devolve (`restore()`) antes de cada `mixer.update`.

## Impactos e riscos
- **Desempenho (celular):** sem alocação por quadro (quaternions e vetores pré-alocados; sem fechamentos no laço), 4 ossos extras só durante o gesto, 1 malha invisível de 20 triângulos o resto do tempo. Não medido em aparelho real.
- **IK dos pés:** com o peso em 0 durante a virada, em terreno inclinado os pés podem flutuar ou afundar poucos centímetros por ~4 s. Aceito para este protótipo.
- **Molas (cabelo, bolsa, barra):** reagem normalmente à virada e ao aceno (rodam depois do gesto).
- **Controles:** novo `isPressing()` em `bindGameControls` (somente leitura). Nenhum atalho novo.
- **Câmera:** o gesto usa a posição da câmera do quadro anterior como alvo; se a câmera orbitar durante o gesto isso é entrada do jogador e cancela o gesto.

## Resultado
**Arquivos:** `src/approved-character/idle-greeting.js` (temporização e curva do gesto, puros), `src/approved-character/greeting-bones.js` (rotações em eixos do mundo e boca-sorriso), `src/approved-character/avatar.js` (integração: virada no grupo visual, `still`/`faceYaw`, peso do IK, `diagnostics()` com `greeting` e `greetingCount`), `src/character.js` (repassa `greeting`), `src/controls.js` (`isPressing`), `src/main.js` (detecção de atividade, `faceYaw`, `?idle-first`/`?idle-repeat` só em dev), `tests/idle-greeting.test.js` (13 testes).

**Verificado**
- `npm test`: 210 testes passam (197 + 13 novos: 5 s / 15 s, repetição, reinício por atividade, cancelamento suave, curva da pose, eixos do braço em vários rumos, `isPressing`); `PAGES_BASE_PATH=/toronto-live/ npm run build` e `node tools/check-pages-dist.mjs` passam; o parâmetro `idle-first` não existe no bundle de produção.
- Navegador embutido, dev server, cena de Toronto (demonstração) com `?review=1`: a personagem vira para a câmera, levanta o braço direito e acena, o sorriso aparece e some com ela de frente; ao terminar volta ao `Idle`; segunda rodada repete com o `idle-repeat` reduzido; `keydown` no meio do gesto passa por `cancelling` (~0,35 s) e volta a `waiting`; sem erros novos no console.

**Rosto: o que o modelo permite** (conferido no GLB): a malha é uma só (`Mesh_0.001`) com atributos `POSITION/NORMAL/TEXCOORD_0/JOINTS_0/WEIGHTS_0` e **nenhum morph target**; dos 36 ossos, os únicos da cabeça são `Neck`, `Head` e as correntes de cabelo/borla; **não há ossos de olho, pálpebra, mandíbula ou boca**. O rosto (olhos, boca, sobrancelhas) está pintado no atlas de textura 2048×2048. Ou seja, não dá para mexer a parte facial só com o que existe. **Próximos passos possíveis** (a decidir): (a) pedir ao autor do modelo um export com morph targets (sorriso, piscar) ou ossos faciais; (b) sem mexer na malha: gerar uma segunda textura (ou um retalho) com a boca sorrindo repintada no pedaço do atlas do rosto e trocar entre as duas durante o gesto, o que exige localizar as ilhas UV do rosto e arte nova da boca (e cuidar da licença, pois autor e termos do pacote não foram informados); (c) manter a boca procedural atual.

**Correção do "pisca" na mão:** capturei o canvas quadro a quadro (120 FPS, diferença média entre quadros consecutivos). Antes: quadros isolados com diferença ~5× a média (≈2,4 contra ≈0,5) e, nesses quadros, o braço aparecia na frente do rosto ou esticado para o lado. Depois da correção: nenhum pico isolado em duas gravações (só variação contínua de câmera/virada). Há um teste unitário (`restore puts the arm back exactly…`).

**Não verificado / limitações**
- Esperas reais de 5 s e 15 s medidas só por teste unitário (no navegador embutido o jogo rodou a 2–50 FPS e o tempo de simulação anda mais devagar que o relógio quando o FPS cai).
- Não testado no High Park, com mapa/álbum/ajuda abertos, em celular real (toque, joystick), em Safari, nem nos perfis Balanced/Low.
- Desempenho em celular não medido. Sem alocação por quadro por leitura de código.
- O sorriso é uma sobreposição procedural calibrada à mão (ver Decisão, item 5); não há expressão real de rosto.
- Foi observado só o braço direito; o gesto não foi revisado em movimento por um artista.

## Notas posteriores
*(append-only)*
- **0009:** a virada para a câmera passou a ter passos procedurais dos pés e durar 1,3 s (antes 0,9 s); o IK dos pés deixa de só soltar a trava (decisão 3); ver 0009.
- [0020](0020-personagem-sentar-no-chao.md) · A pose sentada suspende o aceno de ocioso.

- 2026-12-10 · A [spec 0038](0038-ciclo-ocioso-acenar-sentar-levantar.md) mantém o primeiro aceno aos cinco segundos e alterna as ações seguintes com a pausa existente.
