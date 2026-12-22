# 0014 · Personagem sem serrilhado nas costuras da textura

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** personagem, render, assets, performance
- **Depende de:** 0001 (item 10: GLB da personagem mantido byte a byte), 0005 (avatar baixado e decodificado no carregamento), 0010 (MSAA ligado em todo aparelho)
- **Afeta:** `src/approved-character/avatar.js` (carga do GLB), `src/approved-character/atlas-seams.js` e `atlas-seams.worker.js` (novos), `tests/atlas-seams.test.js` (novo), `docs/art/approved-character.md`, 0005 (tempo da fase de decodificação)
- **Specs lidas antes de começar:** 0001, 0005, 0007, 0010

## Contexto
O usuário mostrou a personagem de costas com serrilhado no cabelo e nas roupas (calça, blusa, sapatos), sobretudo de costas e à distância; rosto, mãos e braços estão perfeitos e devem ficar idênticos.

Diagnóstico: o MSAA já está ligado (0010) e a malha tem 176 mil triângulos com normais suaves, então a borda da silhueta não é o problema. O GLB tem **um só material** com três texturas JPEG 2048² (cor, normal e rugosidade/metal) num atlas gerado automaticamente com centenas de ilhas UV pequenas. A UV cobre só ~40% do atlas; o resto (o "gutter" entre as ilhas) tem restos de outras cores: riscos pretos de cabelo, pontos dourados e verdes colados nas ilhas bege da calça. A filtragem bilinear e os mipmaps misturam esses pixels com a borda das ilhas, o que desenha pontilhados claros e escuros ao longo das costuras (pregas da calça, mechas do cabelo, mangas). Quanto mais longe, mais grosso o mipmap e maior o vazamento, por isso piora à distância.

## Decisão
1. **Preencher o gutter na carga, sem mudar o GLB.** Depois de decodificar o GLB, rasterizar a UV da malha num mapa de cobertura 2048² (conservador: conta qualquer texel tocado por um triângulo) e trocar todo texel fora da cobertura pela cor do texel coberto mais próximo (busca em largura a partir das ilhas). O mesmo mapa vale para as três texturas, porque todas usam a mesma UV. Os texels de dentro das ilhas ficam **byte a byte iguais**, então rosto, mãos e braços continuam idênticos de perto; só muda o que a filtragem puxa de fora da ilha. Os mipmaps passam a ser gerados de um atlas limpo.
2. Lógica pura (cobertura e preenchimento) num módulo testável em Node; a parte de navegador lê os pixels da imagem (canvas), aplica o mapa e devolve a imagem à textura antes do primeiro upload.
3. O trabalho roda num **Web Worker** (`OffscreenCanvas` + `ImageBitmap`), porque o avatar baixa em segundo plano enquanto se joga (0005) e não pode travar quadros. Sem worker/`OffscreenCanvas` (navegadores antigos), roda na thread principal.
4. Se algo falhar, a personagem carrega com as texturas originais (o erro fica em `avatar.atlas` do diagnóstico `?review=1`).

## Alternativas consideradas
- **Reprocessar e regravar o GLB/texturas offline:** custo zero em tempo de execução, mas quebra a decisão da 0001 de manter o GLB byte a byte (SHA registrado) e recomprimir o JPEG mudaria também os pixels do rosto. Uma textura corrigida separada aumentaria o download (o GLB já é 79% do total, 0005).
- **Desligar mipmaps ou limitar o nível de mip:** some o vazamento de mip, mas a textura cintila à distância (o serrilhado fica pior) e o bilinear do nível 0 ainda vaza.
- **Mais pixel ratio, FXAA/SMAA:** não atacam a causa (o defeito está na textura, não na geometria) e custam fill-rate em todo quadro; descartados pela 0010.
- **Fazer o preenchimento na GPU (jump flooding):** mais rápido, porém mais código, render targets extras e cuidado com espaço de cor sRGB em 8 bits (banding no cabelo escuro). O custo na CPU é único e cabe na tela de carregamento.
- **Anisotropia nas texturas do avatar:** mudaria o rosto em ângulos oblíquos; fica de fora para manter o rosto idêntico.

## Impactos e riscos
- **Carga:** trabalho único na CPU (rasterizar ~176 mil triângulos e uma busca em largura em 4,2 M texels, depois copiar 3 imagens), num worker para não travar quadros. Nada por quadro.
- **Memória:** pico transitório de ~16 MiB por imagem (pixels RGBA) mais 16 MiB do mapa de índices, liberados depois. A GPU recebe as mesmas três texturas 2048².
- **Rosto/mãos/braços:** texels cobertos não mudam; o teste automatizado confere isso.
- **Fallback:** erro no preenchimento é ignorado e a textura original é usada.

## Resultado
- **Novo:** `src/approved-character/atlas-seams.js` (cobertura conservadora da UV, busca do texel coberto mais próximo, preenchimento, orquestração com worker e fallback), `src/approved-character/atlas-seams.worker.js`, `tests/atlas-seams.test.js` (cobertura de lasca fina, texels cobertos intactos, GLB real: 100% do gutter preenchido, cobertos apontam para si mesmos).
- **Alterado:** `src/approved-character/avatar.js` aguarda a limpeza depois do `parseAsync` e expõe `atlas` em `diagnostics()`.
- **GLB intacto** (0001 item 10 mantido; o teste de SHA/estrutura continua passando). Cobertura conservadora: 44,4% do atlas; 2,33 M texels por textura (6,99 M nas três) recebem cor de ilha.
- **Custo medido (Chrome desktop):** no worker ~0,5–0,6 s de relógio, fora da thread principal; na thread principal, só a cópia da UV/índices e a troca das imagens. Na thread principal (fallback) seria 178 ms, ou ~1,2 s com CPU 4× mais lenta. Nada por quadro; a GPU recebe as mesmas três texturas 2048².
- **Verificação visual** em `?park=expanded&at=-139,1040,0`, desktop 1280×900 e celular 390×844 @3x (antes/depois, de perto, de costas e de frente): somem os pontilhados laranja/escuros nas pregas da calça e nas mangas, e os pontos claros soltos no cabelo diminuem bastante. Rosto, mãos e braços iguais (texels cobertos não mudam).
- **Fica de fora:** o atlas tem ilhas de partes diferentes encostadas sem margem (ex.: mechas de cabelo coladas na calça). Em mip bem distante elas ainda se misturam um pouco; resolver exige reempacotar a UV do GLB, o que fere a 0001. Anisotropia não foi ligada para não mudar o rosto em ângulo. **Não medido em aparelho real.**
- `npm test` (242 + 6) e `npm run build` passam.

## Notas posteriores
*(append-only)*

- 2026-12-11 · [0063](0063-rig-completo-da-personagem.md) — O rig adicional preserva o GLB e os atlas originais.
- 2026-12-11 · A [spec 0064](0064-novo-personagem-v3-tripo.md) propõe um segundo personagem (v3 do Tripo) que reaproveita esta camada; o personagem aprovado continua padrão.

## Notas posteriores · 0103

A spec [0103](0103-mochila-da-personagem-feminina.md) acrescenta a mochila ao carregamento e ao tronco da mulher, preservando o GLB original e o avatar compartilhado entre seleção e jogo.
