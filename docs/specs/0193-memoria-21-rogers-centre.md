# 0193 · Memória 21: o primeiro jogo dos Blue Jays, na grama diante do Gate 6 do Rogers Centre

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, render, assets
- **Depende de:** 0043 (Rogers Centre e seus portões), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos de lembrança), 0168 (sem número nas lembranças), 0183 (dicas pagas), 0189 (memórias 17 a 19, o modelo)
- **Afeta:** 0125 (bloco 21 do álbum; a memória de demonstração passa a ser o bloco 22 e `ALBUM_SLOTS` a 22); 0192 (memória 20, No Frills, em andamento: mesmos arquivos, ver "Conflitos"); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/spawn-link.js`, `src/rogers-centre-memory.js`, `src/hints/hint-list.js`, `tools/art/build_rogers_centre_postcard.py`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0043, 0145, 0153, 0183, 0189; e o trabalho em andamento da memória 20 (spec 0192, ainda sem PR), só para não invadir os mesmos blocos

## Contexto
O dono mandou a memória 21 (`21.png`/`21.json`): o dia em que foram juntos, pela primeira vez, a um jogo dos Blue Jays no Rogers Centre. O estádio já existe no mapa (spec 0043: contorno do OSM, domo fechado e os portões do OSM), então não há modelagem nova e o estádio não foi mexido. Ele não pediu nenhuma interação, então a memória fica ao ar livre, diante de uma entrada, com o destaque de proximidade (0153).

## Decisão
1. **Ponto:** `ROGERS_CENTRE_MEMORY` (6234,5 E; 1221,5 S em metros locais; no HUD, 1222 m S), na grama diante do Gate 6, a ~7 m do muro do estádio e a ~4,6 m do footway 170399335 que corre pelo lado leste. Fora do contorno e dos prédios, longe de qualquer rua (a mais próxima, a Bremner Blvd, está a 31 m). Raio 4 m. Os pontos de dentro do estádio não existem (não há interior, 0043); por isso a imagem, que mostra a arquibancada, vira a lembrança ao ar livre diante do portão.
2. **Álbum:** número 21, tipo `toronto` (roxo). O dono não disse a cor; está num campo só, `kind`, em `src/memories.js`. A memória de demonstração (`memory-001`) passa do bloco 20 para o 22 e `ALBUM_SLOTS` vai a 22.
3. **Texto:** vem do `21.json`, sem reescrever, em PT/EN/KO, selado (0145). Título "Rogers Centre" (nome de lugar, entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`); rótulo "ROGERS CENTRE · BLUE JAYS WAY", **sem "Memória X"**. O ❤️ virou o "♥" de texto das outras. O último parágrafo vai na cor de destaque. O texto alternativo da imagem (`imageAlt`) é novo, em três idiomas.
4. **Arte** (`tools/art/build_rogers_centre_postcard.py`, a partir do `21.png`, 1536 × 1024): o cartão é a imagem inteira sem as palavras (`rogers-centre-scene`). As palavras estão sobre um painel azul-marinho quase liso, então o bloco inteiro é refeito a partir da borda do painel, com um pouco de granulação (uma máscara das letras deixaria o fantasma da sombra). O costurado vermelho, o taco e a bola, a flâmula com o nome e a assinatura ficam. Camadas que se mexem, todas do tamanho do cartão: `lights` (refletores do teto), `tower` (luzes da CN Tower e dos prédios), `pennant` (as letras da flâmula brilham), `flasha`/`flashb` (flashes de câmeras na arquibancada, fora de compasso), `stitch` (o costurado de beisebol), `tassel` (o pingente do grampo dela), `glow` (bochechas e luz no rosto) e `blink` (três olhos fechados: o de perto dela e os dois dele; o olho de longe dela é só uma fresta contra o nariz e o cabelo e fica como está). A capa do álbum sai do mesmo desenho, sem palavras. Com `prefers-reduced-motion` tudo fica parado.
5. **Texto no cartão:** o costurado corre na diagonal, então as palavras ficam num painel à direita com um float de `shape-outside` que repete o contorno do costurado: as linhas começam rente a ele e alargam para baixo. Em telas estreitas ou baixas a figura vem inteira em cima e o texto numa folha azul abaixo, como nas outras. O rótulo e o título ficam só para leitores de tela (o nome já está pintado na flâmula).
6. **Dica paga** (sistema da 0183): `src/hints/hint-list.js`, texto escrito aqui na voz dele e a confirmar com o dono: "Do you remember our first ball game? Go to the Rogers Centre, find Gate 6 and wait for me on the lawn in front of it." Aponta para o ponto, raio 12 m.
7. **Teste:** `?spawn=memory-rogers-centre` põe a personagem ~3 m do ponto, olhando para ele (apertar E abre o cartão); `?spawn=memory-rogers-centre-far` fica a ~24 m, para ver o brilho crescer. Combine com `&hour=21&hold` (de noite) ou `&hour=14&hold`.

## Alternativas consideradas
- Pôr a memória dentro do estádio: não existe interior (0043); o domo é só a casca.
- Diante de outro portão (Gate 5, Gate 2 ou 9A): o Gate 6 tem a grama livre diante dele e um footway ao lado, sem rua por perto (os outros portões, 2, 12 e 14, estão sobre o pódio, e o 9A e o 5 têm menos folga livre). O portão exato não aparece na imagem; é uma escolha minha, fácil de mover em `src/rogers-centre-memory.js`.
- Refazer o estádio com portões e acessos melhores: o dono não pediu; fica como está.
- Interação própria: ele não pediu; o destaque de proximidade basta.

## Impactos e riscos
- 12 arquivos selados novos (~0,5 MB) e o de textos, baixados só depois do código de acesso.
- `assets/memory-uploads/` do dono precisa dos arquivos `rogers-centre-*`, da capa em `album/` e da entrada `rogers-centre` em `memory-texts.json` (feito na máquina dele) para o servidor de desenvolvimento e para `lock` em outro computador.
- **Conflitos esperados com a PR da memória 20 (spec 0192, No Frills):** as duas acrescentam uma memória aos mesmos arquivos. Como resolver, mantendo as linhas de ambas: `src/memories.js` (as duas entradas; `ALBUM_SLOTS` e o número da demonstração depois da última: 22 e 22), `src/memory-art.js` (`MOTION_LAYERS` e `SCENES` recebem os dois), `src/spawn-link.js` e `src/hints/hint-list.js` (os dois imports e os dois itens, a 21 depois da 20), `src/memory.css` (os dois blocos no fim do arquivo; conferir o balanço de chaves, uma chave perdida já impediu o jogo de abrir), `tools/check-pages-dist.mjs` (os dois nomes em `PLACE_TITLES`), `tests/memories.test.js` (a lista de pontos e o número da demonstração, 22), `tests/memory-lock.test.js` (a contagem: 192 + 14 da 20 + 12 da 21 = 218), `tools/art/memory-font-letters.txt` e o `gamja-flower-ko.woff2` (refazer com `python3 tools/art/build_memory_font.py` e a fonte) e o binário `public/assets/memories/locked/texts.json.enc` (refazer com `npm run memories -- lock`: o `memory-texts.json` do dono já tem as duas). O `texts.json.enc` desta PR só tem as lembranças que existem na main mais esta, para o teste das palavras e das letras fechar. O `lock` deve selar só os arquivos novos: as imagens do castelo, da biblioteca e do Mujae da pasta do dono estão diferentes das seladas na main (não faz parte desta PR; foram revertidas).
- Oito fios de animação em cada cartão; todos são imagens pequenas com `transform`/`opacity`, sem filtros, e as de luz usam `mix-blend-mode: screen`, como nas outras.

## Resultado
Memória 21 no mapa, com cartão em três idiomas, animação e brilho de aproximação. Verificado no navegador (desktop 1024 × 768 nos três idiomas e celular 375 × 812 em coreano): texto dentro do painel, sem tocar o costurado nem a assinatura, camadas carregadas, capa no álbum; sem erros no console. Testes `memory-21`, `memories`, `memory-lock`, `memories-17-19`, `english-only`. O FPS e a luz do cartão no celular real não foram medidos.

## Notas posteriores
*(append-only)*
