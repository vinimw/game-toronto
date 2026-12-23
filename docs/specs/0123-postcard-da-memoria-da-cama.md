# 0123 · Memória da cama em postcard, em três idiomas, com tipos de cartão e começo do jogo em casa

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** memorias, ui, assets
- **Depende de:** 0118 (casa e pontos de memória), 0067 (jogo em inglês), 0106 (álbum)
- **Afeta:** 0015 (primeiro objetivo), 0019, 0067, 0118; `src/memories.js`, `src/memory-texts.js`, `src/memory-ui.js`, `src/memory.css`, `src/main.js`, `src/settings.js`, `src/spawn-link.js`, `src/home/home-scene.js`, `src/scene-manager.js`, `src/toronto-objectives.js`, `tools/check-pages-dist.mjs`, `.claude/rules/english-only.md`, `docs/art/asset-licenses.md`
- **Specs lidas antes de começar:** 0067, 0106, 0118, 0120

## Contexto
O dono aprovou a imagem de um postcard, "abraço sonolento à noite", para a primeira memória da casa, com orientações: papel creme, selo, moldura oval, texto real e bom uso no celular. Depois pediu o texto em inglês, com versões em português e coreano.

O número 0123 pula 0121 e 0122, já citados pelo dono em orientações que não estão no repositório.

## Decisão
- **Postcard montado em partes.** `tools/art/build_memory_postcard.py` recorta da imagem aprovada o casal, a borda do papel, o selo e os desenhos, sem o texto pintado. A página monta tudo de novo em volta de texto real. A referência fica em `docs/references/memories/`.
- **Três idiomas no próprio cartão.** Botões English, Português e 한국어. Inglês é o padrão, a escolha fica salva e vale para o álbum e para as próximas memórias. O português é o texto do dono, sem mudanças. Inglês e coreano foram escritos no mesmo tom, não ao pé da letra; o coreano usa a fala íntima de casal.
- **Textos em um só arquivo**, `src/memory-texts.js`. É a única exceção à regra de inglês (0067), registrada na regra e no teste. Botões e avisos continuam em inglês.
- **Fontes manuscritas próprias** (OFL), servidas pelo jogo. A coreana leva só as letras usadas: 19 KB em vez de 12 MB. Um teste avisa quando faltar letra.
- **Navegação:** fechar sempre visível, "Previous", "Album" e "Next" entre as memórias já abertas. Vale para todas as memórias.
- **Celular em pé:** uma coluna com rolagem, texto de 18 px ou mais. Deitado: duas colunas com rolagem.
- **Link de teste:** `?spawn=home-bed` começa dentro da casa, ao lado da cama. Funciona também com `home-bathtub` e `home-balcony`.

Para a próxima memória: acrescentar os textos em `memory-texts.js`, apontar `texts`, `style` e `image` em `memories.js` e rodar `tools/art/build_memory_font.py`.

## Revisão 1 (2026-12-23)
O dono pediu uma animação na entrada do postcard, três tipos (normal, raro e lendário) e o começo do jogo dentro de casa.
- **Tipos.** Campo `rarity` em cada memória: `normal`, `rare` ou `legendary`. Sem o campo, vale `normal`. `RARITIES` e `rarityOf` ficam em `src/memories.js`. As memórias da casa e a do High Park são normais.
- **Entrada.** O cartão chega de costas, vira e pousa; o selo bate, o título se escreve e o texto aparece. Normal dura 3 s, com borda de correio aéreo no verso. Raro dura 4,1 s, com uma volta a mais, filete prateado e brilho azul. Lendário dura 5,4 s: nasce de um ponto de luz, vira entre raios dourados e tem título em ouro.
- **Quando toca:** sempre que a memória é aberta no lugar dela. Pelo álbum, com Previous/Next ou ao trocar o idioma, o cartão abre direto. Um toque ou tecla pula para o fim, sem acionar o botão que estiver embaixo; fechar sempre funciona. Com "reduzir movimento" ligado no sistema, não há animação.
- **Prévia para o dono:** `?postcard-preview=1` mostra botões para ver os três tipos no cartão aberto. Nenhuma memória foi inventada.
- **Começo em casa.** Sem `?spawn`, o jogo começa no apartamento, 1,7 m à frente da porta e de costas para ela, no mesmo ponto de quem entra pelo prédio. A cidade é montada atrás da tela de carregamento e só prepara os arredores na primeira saída. `?spawn=gate` começa no portão do High Park, como antes.
- **Primeiro objetivo.** "Walk to High Park station" ficava a quilômetros de casa. Agora o objetivo é o lugar ainda não visitado mais próximo, e só muda ao chegar nele. O prédio da casa já conta como visitado. O texto deixou de chamar de "station" o que não é estação.

## Alternativas consideradas
- Começo do jogo carregando só a casa, sem a cidade: mais rápido, mas a saída pela porta depende da cidade montada e mudaria toda a troca de cenas.
- Animação também ao abrir pelo álbum: cansa quem só quer reler.
- Imagem aprovada inteira como tela: descartada pela orientação do dono; não traduz e fica ilegível no celular.
- Redesenhar selo e folhas em SVG: mais nítido, mas longe da referência.
- Fonte coreana completa: 12 MB, pesada demais para celular.
- Idioma só no Config: longe de quem está lendo.

## Impactos e riscos
- Cerca de 200 KB de imagens e 117 KB de fontes. A ilustração do casal é baixada ao entrar em casa; o resto, ao abrir a memória. Nada muda na cena 3D.
- A ilustração tem 680 × 880 px, o tamanho da referência. Em telas grandes de alta densidade fica um pouco suave.
- O repositório e o site são públicos: a ilustração e o texto ficam visíveis a todos.
- Os textos da banheira e da varanda seguem provisórios.

## Resultado
- Criados: `src/memory-texts.js`, `public/assets/memories/`, `docs/references/memories/cama-postcard-aprovado-v3.webp`, `tools/art/build_memory_postcard.py`, `tools/art/build_memory_font.py`, `tools/art/memory-font-letters.txt`. Alterados: os arquivos em **Afeta** e os testes.
- **Verificado:** 723 testes do jogo passam, com build e `check-pages-dist`; os 17 do importador passaram antes da revisão 1, que não o tocou. No Chromium, em 1280 × 800 e em celular emulado de 390 × 780: abrir a memória, ver a entrada dos três tipos, pular com um toque, trocar o idioma, álbum, reabrir e fechar, sem erros. Começo do jogo em casa e saída pela porta até a rua também conferidos.
- **De fora:** celular real não foi testado. O coreano não foi revisado por um falante nativo. FPS não medido, porque a cena 3D não mudou.

## Notas posteriores
*(append-only)*
- 2026-12-23 · [0125](0125-album-de-memorias.md): o álbum deixou de ser lista e passou a ter blocos numerados, com data da descoberta e conquistas em aba própria.
