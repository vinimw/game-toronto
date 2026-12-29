# 0142 · Memória 07: o iced coffee no Second Cup

- **Status:** implementada (aprovada pelo dono em 2026-12-24)
- **Data:** 2026-12-24
- **Área:** memorias, ui, assets
- **Depende de:** 0123 (postcard e idiomas), 0125 (álbum), 0128 (ilustração em movimento e imagens fora do repositório), 0106 (compras e gatilhos), 0088 (Second Cup)
- **Afeta:** `src/memories.js`, `src/memory-texts.js`, `src/memory-ui.js`, `src/memory.css`, `src/memory-art.js`, `src/shops.js`, `src/interaction-descriptors.js`, `src/main.js`, `tools/art/build_second_cup_postcard.py`, `tools/art/postcard_layers.py`, `public/assets/memories/fonts/gamja-flower-ko.woff2`, `tools/art/memory-font-letters.txt`, `tools/memory-art.mjs`, `tools/check-pages-dist.mjs`, `.gitignore`, `docs/art/asset-licenses.md`, `tests/memories.test.js`, `tests/delivery-jobs.test.js`, `tests/progression.test.js`
- **Specs lidas antes de começar:** 0088, 0106, 0118, 0123, 0125, 0127, 0128

## Contexto
O dono pediu a memória 07, a primeira fora de casa: ela abre depois de comprar um iced coffee no Second Cup, e o iced coffee passa a ser o último da lista. A arte (`assets/memories/7.jpeg`) e os textos em três idiomas (`7.json`) são dele.

## Decisão
- **Como abre.** Gatilho de compra exato (`second-cup` + `iced-coffee`), só na primeira vez; as outras bebidas não a abrem. O cartão abre assim que o menu fecha, com a entrada normal, e o aviso da bebida aparece ao fechar o cartão. É a mesma espera das memórias da casa, que agora vale em qualquer lugar (`presentServed` saiu de `updateHome`). Isso também vale para qualquer futuro postcard aberto por compra.
- **Cardápio.** Coffee, Iced Americano, Matcha, Iced Coffee. Preço e efeito não mudam.
- **Cartão de cena inteira (`scene`).** A arte aprovada não é o papel oval das seis primeiras: é uma mesa com foto do café, casal e folha de papel. A arte inteira vira o fundo, com as palavras apagadas do papel, e os textos continuam sendo texto. No celular a folha não caberia legível: fica só o recorte do casal, com os textos em uma folha abaixo (em pé) ou ao lado (deitado).
- **Animação.** A mão dele treme de leve enquanto cochicha; os dois piscam; o pingente do cabelo dela e as flores balançam; sai vapor da xícara; as luzes respiram. Com "reduzir movimento", fica a arte parada.
- **Carimbo.** O "CORREIO" do carimbo foi apagado: o cartão é lido em três idiomas e o padrão é inglês. "POST CARD" ficou.
- **Números no álbum.** O cartão diz 07, então a memória do High Park (`memory-001`) saiu do 07 para o 15, o último bloco. Antes ela andava uma casa a cada memória nova; no fim, não precisa mais mudar. O salvamento guarda o id, então ninguém perde memória.
- **Missão do parque.** O cartão de missão contava toda memória fora de casa; agora conta só as do High Park.
- **Imagens.** 9 arquivos novos seguem a spec 0128: `assets/memory-uploads/` e o endereço do dono, nunca o git. `MEMORY_ART_VERSION` não muda, porque nenhum arquivo existente mudou.

## Alternativas consideradas
- Encaixar o casal no papel oval das outras seis: perderia a foto do Second Cup e a composição aprovada.
- Mostrar a arte pronta, com o texto pintado: só existe em português e não seria lida por leitor de tela.
- Abrir com qualquer bebida: o dono pediu o iced coffee.

## Impactos e riscos
- **As 9 imagens precisam estar no site do dono antes da publicação**; sem elas, o cartão e a capa abrem sem imagem.
- A arte tem 1248 × 831 px; em telas grandes de alta densidade ela fica menos nítida que as outras (1536 × 1024).

## Resultado
- 21 sílabas novas na fonte coreana (313 no total, 24 KB).
- **Verificado:** os testes do jogo passam, com build e `check-pages-dist`. No Chromium, no jogo, em 1000 × 640 e em celular emulado de 390 × 780: comprar café (não abre), comprar iced coffee (abre), álbum, aviso ao fechar e segunda compra sem reabrir. O cartão foi medido nos três idiomas em 7 tamanhos, de 360 × 640 a 1920 × 1080, sem título cortado; só em 360 × 640 é preciso rolar.
- O teste `test_snapshot_is_reproducible`, que falhava na main, foi corrigido pela spec 0141 (PR 147).
- **De fora:** celular real, FPS e revisão do coreano por falante nativo.

## Notas posteriores
*(append-only)*
- 2026-12-25, [0145](0145-lembrancas-criptografadas.md): imagens e textos da memória 07 também selados; ver `docs/LEMBRANCAS-CRIPTOGRAFADAS.md` para lembranças novas.

- 0235 reutiliza o fluxo de compra comprometida para Sapporo no Kushi; o Second Cup mantém seu comportamento.

- 0236 reutiliza a compra comprometida e apresentação após menu para Matcha Beer no Street Grill; não altera o Second Cup.
