# 0123 · Memória da cama em postcard, em três idiomas

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** memorias, ui, assets
- **Depende de:** 0118 (casa e pontos de memória), 0067 (jogo em inglês), 0106 (álbum)
- **Afeta:** 0067, 0118; `src/memories.js`, `src/memory-texts.js`, `src/memory-ui.js`, `src/memory.css`, `src/main.js`, `src/settings.js`, `src/spawn-link.js`, `src/home/home-scene.js`, `tools/check-pages-dist.mjs`, `.claude/rules/english-only.md`, `docs/art/asset-licenses.md`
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

## Alternativas consideradas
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
- **Verificado:** 719 testes do jogo e 17 do importador passam, com build e `check-pages-dist`. No Chromium, em 1280 × 800 e em celular emulado de 390 × 780: abrir pelo botão ou tecla E, trocar o idioma, ir ao álbum, reabrir e fechar com Esc, sem erros no console. O postcard foi comparado com a referência em sete tamanhos de tela.
- **De fora:** celular real não foi testado. O coreano não foi revisado por um falante nativo. FPS não medido, porque a cena 3D não mudou.

## Notas posteriores
*(append-only)*
