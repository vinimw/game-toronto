# 0128 · Memória da varanda em postcard, em três idiomas, com a ilustração em movimento

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** memorias, ui, assets
- **Depende de:** 0123 (postcard da cama), 0125 (álbum), 0118 (pontos de memória da casa)
- **Afeta:** `src/memories.js`, `src/memory-texts.js`, `src/memory-ui.js`, `src/memory.css`, `tools/art/build_balcony_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/`, `tests/memories.test.js`, `tests/parkwood-home.test.js`
- **Specs lidas antes de começar:** 0123, 0125, 0118

## Contexto
O dono entregou a segunda memória escrita por ele (`assets/memories/2.png` e `2.json`, textos em português, inglês e coreano, cartão normal). Ela fica no ponto da varanda. Pediu que a ilustração ganhasse vida: piscar os olhos e mexer o braço, ou, se não desse, mexer o céu.

## Decisão
- **Mesmo postcard da cama.** Papel, selo, folhas e fontes são os de 0123; só a ilustração do casal é nova, cortada por `tools/art/build_balcony_postcard.py` a partir do PNG do dono. Os textos entram em `memory-texts.js` (português sem mudanças, como o dono escreveu), e o coreano passou pelo `build_memory_font.py`.
- **A ilustração é desenho**, então ela se mexe em camadas do mesmo tamanho, empilhadas sobre a imagem:
  - o braço da personagem, recortado e pintado para fora da imagem base (o fundo borrado da cidade foi refeito atrás), balança de 1 a 3 graus em volta do ombro, em 5,5 s;
  - os dois piscam juntos a cada 6,3 s, e de vez em quando duas vezes (pálpebras fechadas desenhadas com a cor da pele de cada rosto);
  - uma luz quente respira sobre a luminária de vela e o abajur.
- **Só com movimento permitido.** Com "reduzir movimento" ligado no sistema, a imagem fica parada. Nada move a cena 3D; são 4 imagens (cerca de 140 KB) baixadas só ao abrir a memória.
- **Número no álbum.** O cartão do dono diz "Memória 02", então a varanda passou a ser o bloco 02 e a banheira o 03 (que ainda tem texto provisório). Quem já tinha a varanda desbloqueada a mantém, pois o salvamento guarda o id, não o número.
- **Capa do álbum** da varanda vem da mesma ilustração.
- **Link de teste:** `?spawn=home-balcony`.

## Alternativas consideradas
- Animar só o céu: a janela é bem pequena no desenho e não é o que o dono pediu primeiro.
- Vídeo ou GIF da ilustração: mais pesado e sem pausa para "reduzir movimento".
- Redesenhar o casal em SVG ou 3D: foge da arte aprovada.
- Manter a varanda como bloco 03: o cartão diria 02 e o álbum, 03.

## Impactos e riscos
- O braço balança sobre uma imagem de fundo com o braço apagado por preenchimento; em telas muito grandes a emenda perto do ombro pode aparecer se o balanço crescer. Por isso o ângulo é pequeno.
- No celular em pé a imagem usa `object-fit: contain`, e o ponto de giro do braço é dado em porcentagem da caixa: pode errar alguns pixels, sem efeito visível.
- O coreano e o inglês foram escritos pelo dono em `2.json`; não foram revisados por falante nativo.

## Resultado
- Criados: `tools/art/build_balcony_postcard.py`, `public/assets/memories/balcony-{illustration,arm,glow,blink}.webp`, `docs/references/memories/varanda-postcard-aprovado.webp`. Alterados: os arquivos em **Afeta** e a capa `album/home-balcony.webp`.
- **Verificado:** testes do jogo passam, com build e `check-pages-dist`. No Chromium, computador (1280 × 800) e celular em pé (390 × 780), nos três idiomas: layout igual ao da cama; quadro do piscar e do braço levantado conferidos.
- **De fora:** celular real; som (a entrada reutiliza o do cartão normal); FPS.

## Notas posteriores
*(append-only)*
