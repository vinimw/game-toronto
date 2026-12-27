# 0212 · Memória 22 no meio da alameda do CNE Midway (Sky Ride e jogo de futebol)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, assets
- **Depende de:** 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos de lembrança), 0168 (sem número nas lembranças), 0174 (CNE Midway), 0183 (dicas pagas e cartão Kream, o modelo de cartão inteiro), 0192 (memória 20, o modelo mais recente)
- **Afeta:** 0125 (bloco 22 do álbum; a demonstração vai para o 23); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/spawn-link.js`, `src/cne-memory.js`, `src/hints/hint-list.js`, `tools/art/build_cne_postcard.py`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`, `public/assets/memories/fonts/`
- **Specs lidas antes de começar:** README, INDEX, 0174, 0183, 0189, 0192

## Contexto
O dono mandou a lembrança 22 (`22.png`/`.json`): o dia no CNE, as cadeirinhas do Sky Ride por cima do parque, o calor, o jogo de futebol em que ele tentou ganhar um presente e deixou "o valor de um jantar", e ela filmando tudo. Pediu o ponto com um print do jogo: a alameda do CNE Midway, na frente do arco "FOOD & TREATS", olhando para o sul, com barracas dos dois lados (3909 m E, −2094 m N).

## Decisão
1. **Ponto:** `CNE_MEMORY` = `toWorld(79, 0)` da alameda do Midway (≈ 3909,6 E; 2093,9 S), no eixo da alameda, ~10 m antes do arco "FOOD & TREATS" e a ~6 m das barracas dos dois lados (a alameda tem 6,9 m de meia-largura; o teste exige ficar a mais de 3,9 m delas). Raio 4 m, sem interação própria (o dono não pediu): destaque de proximidade da 0153 (pulso na tela, postal flutuante, zumbido).
2. **Álbum:** número 22, tipo `toronto` (roxo) e raridade `normal`: **o dono não disse a cor nem a raridade** e os arquivos (`22.json`) não trazem nenhuma; estão nos campos `kind` e `rarity` de `src/memories.js`. A demonstração passa para o bloco 23 (`ALBUM_SLOTS=23`); o bloco 21 (Rogers Centre, PR 192) fica reservado à lembrança dele.
3. **Textos:** os do `22.json`, sem reescrever, em PT/EN/KO, selados (0145); o rótulo é "CNE · SKY RIDE" e o título "CNE" (nome de lugar, já público no mapa; entra em `PLACE_TITLES`). O ❤️ vira o "♥" de texto do último parágrafo, na cor de destaque. As palavras ficam sobre o céu aberto à esquerda. Letras novas da fonte coreana (471 letras, calculadas só com as lembranças que existem na main mais esta).
4. **Arte** (`tools/art/build_cne_postcard.py`): a imagem inteira do dono sem as palavras (`cne-scene`: o céu é continuado a partir das bordas, com granulação), a mesma sem a borla dela (`cne-illustration`) e camadas de 1536 × 1024 só com `transform`/`opacity` e `mix-blend-mode: screen`: `sun` (sol e raios), `leafa`/`leafb` (folhas iluminadas, fora de compasso), `lightsa`/`lightsb` (lâmpadas das tendas e da roda-gigante), `tassel`, `glow` (rubor e luz nos rostos) e `blink` (os quatro olhos do casal na cadeirinha). O nome pintado "CNE · TORONTO" e a assinatura "Toronto Live" ficam na imagem. Com `prefers-reduced-motion` tudo fica parado. Celular e telas baixas: figura em cima e texto numa folha verde-água abaixo, como nas outras.
5. **Dica paga (0183):** `cne`, depois de `no-frills`: "A hot day, a chair in the sky and a soccer game I should have skipped. Walk down the CNE Midway to the middle of the lane, just short of the FOOD & TREATS arch." (`go:{at:CNE_MEMORY,radius:12}`). O texto foi escrito aqui, na voz dele, e precisa da confirmação do dono.
6. **Teste:** `?spawn=memory-cne&hour=14&hold` põe a personagem a ~3 m do ponto, de frente para o arco (apertar E abre o cartão); `?spawn=memory-cne-far` a ~27 m, para ver o brilho crescer.

## Alternativas consideradas
- Interação própria (por exemplo subir no Sky Ride): ele não pediu.
- Pôr o ponto debaixo do arco: ficaria a menos de 3 m de uma barraca; no meio da alameda o prompt não disputa com nenhum jogo.
- Segunda borla animada (a dela com o celular): exigiria outra origem de rotação; o conjunto de luz e piscadas já anima o cartão.

## Impactos e riscos
- 11 arquivos selados novos (cena, ilustração, 8 camadas e capa) e o de textos; os de castelo, biblioteca e Mujae do repositório não foram tocados (os arquivos locais do dono estão diferentes deles; não é desta PR).
- **Conflitos esperados com a PR 192 (lembrança 21) e as lembranças 23 a 25:** `src/memories.js` (lista, `ALBUM_SLOTS` e o número da demonstração: escolher o seguinte à última lembrança que entrar), `src/memory-art.js`, `src/spawn-link.js`, `src/hints/hint-list.js`, `tools/check-pages-dist.mjs`, `tests/memories.test.js`, `tests/memory-lock.test.js` (contagem de arquivos), `tools/art/memory-font-letters.txt`, a fonte coreana e o binário `public/assets/memories/locked/texts.json.enc` (refazer a partir do arquivo de textos com todas as entradas: `npm run memories -- lock`, sem mexer nos castelo/biblioteca/Mujae).
- `assets/memory-uploads/` do dono precisa de `cne-*`, `album/cne.webp` e a entrada `cne` em `memory-texts.json` para o servidor de desenvolvimento e para `lock` em outro computador (os arquivos foram gerados numa cópia fora da pasta dele, que não foi alterada).

## Resultado
Memória 22 no mapa, com cartão em três idiomas, animação e brilho de aproximação. Verificado no navegador: o ponto de partida igual ao print do dono, o cartão em EN/PT/KO no desktop (1024 × 768) e no celular (375 × 812). Testes `memory-22`, `memories`, `memory-lock`, `hints`, `english-only` e o conjunto completo. FPS em celular real não medido.

## Notas posteriores
*(append-only)*
