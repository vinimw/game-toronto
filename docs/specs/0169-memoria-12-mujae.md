# 0169 · Memória 12: diante do Mujae, na Spring Garden Avenue

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0109 (o bloco do Mujae e do Mapo Gamjatang), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação em todas as lembranças da cidade), 0155 (memória 11, o modelo), 0166 (tipos de lembrança, ganha o terceiro tipo)
- **Afeta:** 0125 (bloco 12 do álbum); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/memory-album.css`, `src/mujae-memory.js`, `src/spawn-link.js`, `tools/art/build_mujae_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0109, 0123, 0142, 0145, 0153, 0155, 0166

## Contexto
O dono mandou a décima segunda lembrança (`12.png` e `12.json`, na pasta dele): a noite de inverno no Bistro MUJAE, em North York, em que seguraram as mãos de verdade e deram o primeiro beijo na rua, esperando o Uber. O Mujae já existe no mapa (spec 0109, Mujae Korean Bistro, 39 a 63 Spring Garden Ave, com loja e letreiro), então não há modelagem nova. O dono pediu, como na 11, animação rica.

## Decisão
1. **O ponto de memória** fica na calçada da Spring Garden Avenue, em frente à porta do Mujae (4431,15 m E, 12494,36 m N), a ~3 m da fachada e a menos de 2 m do ponto de chegada da loja (`shop:mujae-korean-bistro`), raio 4 m. `memories.js` usa `at`; o brilho da 0153 vale por padrão. Nada do bloco de lojas foi refeito: a fachada já segue o estilo de vitrine da Forest Hill Village (0088/0109).
2. **Álbum:** número 12 e um **terceiro tipo, `the-beginning`, "The Beginning" (azul `#2f6fb8`)**, só para esta lembrança, seguindo o modelo da 0166: `KINDS` em `src/memories.js`, uma linha de cor em `src/memory-album.css` (borda azul, fundo e borda azul nas não descobertas, bolinha azul no painel). O nome "The Beginning" ("o começo") foi dado pelo dono, em inglês como o resto do jogo, e vive numa constante só, `BEGINNING_KIND_NAME`; o álbum mostra "The Beginning memory" no painel, como "Home memory" e "Toronto memory".
3. **Texto:** vem do `12.json`, sem reescrever. Título "MUJAE" nos três idiomas; rótulo "BISTRO MUJAE · NORTH YORK", **sem "Memória X"** (o rótulo com número saiu das outras na PR da 0168; a 12 já nasce sem). O último parágrafo é o fecho em vermelho; o emoji ❤️ virou o "♥" de texto das outras lembranças. Os textos entram selados (0145), com as letras novas da fonte coreana (380 letras).
4. **Arte:** `tools/art/build_mujae_postcard.py` parte do cartão do dono (1536 x 1024) e grava a cena inteira sem as palavras (`mujae-scene`: selo, carimbo, skyline e assinatura ficam; fita, subtítulo, parágrafos e fecho saem e o papel é continuado com a granulação), a metade esquerda 788 x 1024 (`mujae-illustration`, sem a borla) e 15 camadas pequenas e macias: `snowa`, `snowb` (neve ao fundo, atrás do casal) e `snowc` (flocos grandes na frente) que nascem no alto, descem e somem, em três velocidades; `tower` (farol vermelho e cabine da CN Tower, pulsam); `street` (faróis do carro, poste e reflexo na rua molhada); `xmasa` e `xmasb` (as luzinhas de Natal, achadas na própria imagem e divididas em duas metades que piscam fora de compasso); `sign` (as letras do MUJAE, que falham duas vezes a cada ~14 s); `shoplight` (as vitrines quentes); `hands` (as mãos dadas, que apertam de leve); `tassel` (a borla dela); `puffa` e `puffb` (o vapor da respiração dela e dele); `glow` (rubor em quatro bochechas e luz quente da loja); `blink` (três olhos fechados: os dois dela e o dele; o outro dele está de perfil). Mãos são um pedaço macio da própria imagem, opaco por dentro, então nada dobra quando se mexem. A capa do álbum sai do mesmo desenho.
5. **Margem do texto:** o corpo começa a 56% da largura e termina antes do selo e do skyline; título e rótulo centralizados sob o selo; fecho centralizado em vermelho; os botões de idioma ficam logo abaixo do fecho, acima do skyline. Com `prefers-reduced-motion` tudo fica parado.
6. **Celular:** como na 11, em telas estreitas ou baixas o cartão mostra a imagem inteira encaixada sobre papel e o texto numa folha abaixo (ou ao lado, no celular deitado). As primeiras casinhas do skyline que invadiam a metade esquerda foram apagadas da arte para não flutuar sozinhas.
7. **Teste:** `?spawn=memory-mujae` põe a personagem 3 m a oeste do ponto, na calçada, olhando para ele; `?spawn=memory-mujae-far`, ~26 m a leste, para ver o brilho crescer.
8. **Deploy:** "MUJAE" é o nome de um lugar (já no letreiro público da loja) e entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`; os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Mover a lembrança para a porta do Mujae dentro da loja: o interior não é caminhável; a rua é onde o texto diz que o beijo aconteceu.
- Refazer a fachada do Mujae: o bloco já existe e já usa o estilo da PR 81; fora do pedido.
- Neve num único laço vertical contínuo: exigiria uma imagem de altura dupla e quebraria o encaixe do celular; três camadas com fade e atraso diferentes dão a mesma impressão com imagens pequenas.
- Recorte por IA para as mãos e os olhos de perfil: borra; os pedaços macios opacos não deixam rastro e o olho de perfil dele fica de fora.

## Impactos e riscos
- 18 arquivos selados novos (~730 KB) e o de textos, baixados só depois do código de acesso.
- A pasta `assets/memory-uploads/` do dono precisa das imagens `mujae-*`, de `album/mujae.webp` e da entrada `mujae` em `memory-texts.json` para o servidor de desenvolvimento e para `lock` em outro computador.
- Quinze camadas animadas no mesmo cartão (três de neve): todas são imagens pequenas com `transform`/`opacity`, sem filtros; as de luz usam `mix-blend-mode: screen`, como na 11.
- O texto do cartão original (em português) ficou só como arte do dono; o jogo mostra os três idiomas como texto.

## Resultado
Memória 12 na calçada da Spring Garden Avenue, diante da porta do Mujae, com cartão em três idiomas, animação rica e brilho de aproximação. Verificado em desktop (1280 x 800), celular em pé (390 x 844) e deitado (844 x 390), com o texto dentro da margem e longe do selo e do skyline; testes `mujae-memory`, `memories`, `memory-lock`, `english-only` e o conjunto completo; build de Pages e `tools/check-pages-dist.mjs` com a chave.

## Notas posteriores
*(append-only)*
