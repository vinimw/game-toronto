# 0123 · Memória da cama em postcard, em três idiomas, com tipos de cartão e começo do jogo em casa

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** memorias, ui, assets
- **Depende de:** 0118 (casa e pontos de memória), 0067 (jogo em inglês), 0106 (álbum), 0121 (sistema de som)
- **Afeta:** 0015 (primeiro objetivo), 0019, 0067, 0118; `src/memories.js`, `src/memory-texts.js`, `src/memory-ui.js`, `src/memory.css`, `src/postcard-sounds.js`, `src/main.js`, `src/settings.js`, `src/spawn-link.js`, `src/home/home-scene.js`, `src/scene-manager.js`, `src/toronto-objectives.js`, `tools/check-pages-dist.mjs`, `.claude/rules/english-only.md`, `docs/art/asset-licenses.md`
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

## Revisão 2 (2026-12-23)
O dono pediu o som da entrada: envelope e papel virando, as partes se montando e uma surpresa boa, "algo como ticket premiado".
- **Um arquivo por tipo**, com a entrada inteira já no tempo da animação: o papel desliza, o cartão vira, o selo bate, o lápis escreve o título. Papel, lápis e selo partem de gravações CC0; a melodia foi composta para o jogo.
- **Prêmio que cresce.** Normal: três notas que sobem e um acorde de sinos com a batida do selo. Raro: uma nota a cada volta do cartão, uma subida maior e dois acordes com cordas. Lendário: cordas e brilhos crescem com o ponto de luz, uma harpa corre enquanto o cartão vira e uma pequena fanfarra fecha.
- **Pular ou fechar** cala o som em menos de meio segundo. Se a entrada termina sozinha, as últimas notas soam até o fim.
- **Volume:** segue "Sounds" do Config (0121). Desligado, o arquivo nem é baixado. Ligado, é baixado ao chegar perto da memória; se atrasar mais de 0,6 s, o cartão abre sem som.
- **Sem animação, sem som:** álbum, troca de idioma e "reduzir movimento" continuam em silêncio.
- Os tempos ficam em `ARRIVE` e `STAMP_AFTER` (`src/postcard-sounds.js`). Um teste compara com `memory.css`: ao mudar a animação, é preciso gerar os arquivos de novo.

## Revisão 3 (2026-12-23)
O dono aprovou a memória e pediu dois ajustes: sem barra de rolagem e sem os botões Previous e Next, porque se vê só a lembrança atual.
- **O cartão cabe na tela.** No computador, a altura da janela define o tamanho. No celular em pé, o texto ocupa o que precisa e a imagem fica com o resto. Em janelas baixas e no celular deitado, o cartão ocupa a altura toda e os botões ficam ao lado. O texto tem de 14 a 18 px nos celulares comuns, e não mais 18 px fixos.
- **Texto ampliado pelo sistema** ainda pode ser arrastado, sem barra visível, para nada ficar inalcançável.
- **Navegação:** só "Album" e fechar, em todas as memórias. Substitui a navegação e a rolagem descritas na Decisão.

## Alternativas consideradas
- Tocar cada som separado, agendado no navegador: mais flexível, mas soma downloads e pode sair do tempo em celular lento.
- Papel gerado por código ou pelo pacote Wyzowl SFX Kit (CC0, também sintetizado): soa artificial, como os primeiros passos da casa.
- Começo do jogo carregando só a casa, sem a cidade: mais rápido, mas a saída pela porta depende da cidade montada e mudaria toda a troca de cenas.
- Animação também ao abrir pelo álbum: cansa quem só quer reler.
- Imagem aprovada inteira como tela: descartada pela orientação do dono; não traduz e fica ilegível no celular.
- Redesenhar selo e folhas em SVG: mais nítido, mas longe da referência.
- Fonte coreana completa: 12 MB, pesada demais para celular.
- Idioma só no Config: longe de quem está lendo.

## Impactos e riscos
- Som: 52 KB no cartão normal, 67 KB no raro, 93 KB no lendário; só o do tipo aberto é baixado.
- Cerca de 200 KB de imagens e 117 KB de fontes. A ilustração do casal é baixada ao entrar em casa; o resto, ao abrir a memória. Nada muda na cena 3D.
- A ilustração tem 680 × 880 px, o tamanho da referência. Em telas grandes de alta densidade fica um pouco suave.
- O repositório e o site são públicos: a ilustração e o texto ficam visíveis a todos.
- Os textos da banheira e da varanda seguem provisórios.

## Resultado
- Criados: `src/memory-texts.js`, `public/assets/memories/`, `docs/references/memories/cama-postcard-aprovado-v3.webp`, `tools/art/build_memory_postcard.py`, `tools/art/build_memory_font.py`, `tools/art/memory-font-letters.txt`, `src/postcard-sounds.js`, `public/assets/audio/postcard-*.mp3`, `tools/art/build_postcard_sounds.mjs`, `tests/postcard-sounds.test.js`. Alterados: os arquivos em **Afeta** e os testes.
- **Verificado:** 739 testes do jogo passam, com build e `check-pages-dist`; os 17 do importador passaram antes da revisão 1, que não o tocou. No Chromium, em 1280 × 800 e em celular emulado de 390 × 780: abrir a memória, ver a entrada dos três tipos, pular com um toque, trocar o idioma, álbum, reabrir e fechar, sem erros. Começo do jogo em casa e saída pela porta até a rua também conferidos.
- **Som, no Chromium:** começa junto com a animação nos três tipos, para ao pular e ao fechar, e continua quando a entrada acaba sozinha. Conferido por medição e espectrograma, não de ouvido: o resultado sonoro depende da escuta do dono.
- **Revisão 3:** cartão medido nos três idiomas em 16 tamanhos, de 360 × 640 a 1536 × 1024, sem nada fora da tela.
- **De fora:** celular real não foi testado. O coreano não foi revisado por um falante nativo. FPS não medido, porque a cena 3D não mudou.

## Notas posteriores
*(append-only)*
- 2026-12-23 · [0125](0125-album-de-memorias.md): o álbum deixou de ser lista e passou a ter blocos numerados, com data da descoberta e conquistas em aba própria.
- 2026-12-24 · [0142](0142-memoria-do-second-cup.md): o postcard ganhou uma variante de cena inteira (`scene`), usada pela memória 07.
- 2026-12-25, [0145](0145-lembrancas-criptografadas.md): os textos saem de `src/memory-texts.js` e vão selados; o arquivo só lista os idiomas.
