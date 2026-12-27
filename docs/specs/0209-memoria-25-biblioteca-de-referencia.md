# 0209 · Memória 25 na Toronto Reference Library e a biblioteca refeita mais parecida com a real

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0088 (estilo de vitrines da Forest Hill Village, PR 81), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos de lembrança), 0183 (dicas pagas), 0192 (memória 20, o modelo de cartão e de prédio), 0193 (memória 21)
- **Afeta:** 0155 (a "library" do jogo é a Wychwood; esta é outra e tem nomes próprios), 0153, 0125 (bloco 25 do álbum; a demonstração vai para o 26); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/spawn-link.js`, `src/reference-library.js`, `src/reference-library-memory.js`, `src/toronto-landmarks.js`, `src/hints/hint-list.js`, `tools/landmarks/reference-library.mjs`, `tools/landmarks/build-landmarks.mjs`, `tools/toronto_corridor.py`, `tools/art/build_reference_library_postcard.py`, `tools/review/reference-library.mjs`, `public/data/`, `public/assets/landmarks/toronto-reference-library-*.glb`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0088, 0155, 0183, 0192, 0193

## Contexto
O dono mandou a lembrança 25 (tipo **rara**) na biblioteca da Yonge St e pediu que a biblioteca e a região ficassem "mais parecidas com o real", com o ponto do Street View (43.6719608, −79.3875494, virado para leste). O ponto cai na Yonge, na altura da Yorkville Ave, em frente à Toronto Reference Library (OSM 28156063, 789 Yonge St, 5 pavimentos). Antes, o prédio era uma caixa de tijolo genérica.

## Decisão
1. **Modelo:** novo marco `toronto-reference-library` (contorno OSM + 6 partes, lojas Balzac's e TCAF Shop como nós). Tijolo marrom-avermelhado com anel de 10 m, degraus de 15 m e miolo de 30 m, cornijas e frisos de concreto, janelas estreitas só nas paredes expostas, letreiro "TORONTO REFERENCE LIBRARY" sobre a frente da Yonge e telhado de vidro em empena sobre o miolo. A entrada é um **recuo de 3,6 m** cortado no prédio, sob os andares de cima, com as duas lojas e a porta da biblioteca entre elas, no estilo de vitrines da PR 81: vidro fundo sobre rodapé de pedra, toldo azul, letreiro, salão visível (estantes de livros e balcão na TCAF Shop; balcão, mesinhas e banquinhos no Balzac's). O recuo é parte do contorno, então não há obstáculos novos na calçada. O Street View foi usado só para localizar; nenhuma imagem de terceiros é copiada ou enviada.
2. **Memória 25:** cartão inteiro (arte do dono sem as palavras e com o título pintado em português trocado por texto na língua do cartão), 9 camadas de movimento (lâmpadas, janelas da torre, folhas, poeira, borla, rubor, piscada), textos PT/EN/KO selados, raridade `rare` (moldura e entrada especiais já existentes). Capa do álbum recortada da arte.
3. **Ponto e destaque:** calçada da Yonge, a 2,6 m da porta (`REFERENCE_LIBRARY_MEMORY`), sem interação própria: destaque de proximidade da 0153, raio 4 m. `?spawn=memory-reference-library` e `?spawn=memory-reference-library-far` (~23 m).
4. **Álbum e dica:** bloco 25, tipo `toronto`; a demonstração passa para o 26 (`ALBUM_SLOTS=26`). Dica paga `reference-library`, texto escrito aqui e a confirmar pelo dono.

## Alternativas consideradas
- Pavilhão de vidro avançando sobre a calçada: descartado; o real é um recuo sob o prédio e o avanço ocupava a calçada.
- Fotografias ou texturas do Street View: descartado (direitos); só geometria OSM e proporções.
- Reusar o nome `library`: descartado, é a Wychwood (memória 11).

## Impactos e riscos
- Modelo `near`: ~17 mil triângulos, 941 KB (os marcos vizinhos têm 2 a 3 MB).
- Conflitos esperados com as outras PRs de memória (21 a 24) em `memories.js`, `memory-art.js`, `memory.css`, `spawn-link.js`, fonte coreana e `texts.json.enc`: manter as entradas de todas e regerar a fonte e o arquivo de textos.

## Validação
`npm test` (1100+ testes, incluindo `tests/memory-25.test.js`: ponto fora de prédios, no calçadão, fora da pista, igual ao calculado do marco), capturas do jogo em oito ângulos (`tools/review/reference-library.mjs`), cartão em EN/PT/KO.
