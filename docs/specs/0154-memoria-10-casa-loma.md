# 0154 · Memória 10: na entrada principal do Casa Loma

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0085 (Casa Loma e seu ponto de chegada), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0151 (memória 09, o modelo), 0152 (brilho ao se aproximar)
- **Afeta:** 0125 (bloco 10 do álbum); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/casa-loma-memory.js`, `src/spawn-link.js`, `tools/art/build_castle_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0085, 0123, 0142, 0145, 0151, 0152

## Contexto
O dono quer a décima lembrança no Casa Loma: a última semana em Toronto, o atendente que os deixou entrar para tirar fotos. A arte e os textos (`10.png`, `10.json`) estão na pasta do dono e entram selados, como manda a 0145. Valem desde a primeira versão os pedidos da 0146 e da 0151: arte montada em detalhe, em camadas e com animação, e o texto longe da borda direita da folha, em inglês, português e coreano, também no celular. A primeira `10.jpeg` enviada era de um café e não combinava com o texto; o dono trocou pela `10.png` do castelo.

## Decisão
1. **O ponto de memória** fica na entrada principal, 4 m à frente do pórtico (porte-cochère) da fachada norte, no mesmo ponto de chegada da 0085 (4476,88 m E, 2899,56 m N), raio 4 m. Não há objeto novo: o castelo, o pátio e o carro de época já existem. `memories.js` usa o `at`, como as lembranças 08 e 09, com `aura:true` (brilho da 0152).
2. **Álbum:** número 10, o próximo livre (1 a 9 usados; 15 é a demo).
3. **Arte:** `tools/art/build_castle_postcard.py` parte do cartão do dono (1536 x 1024, levado a 1248 x 832) e grava a cena inteira sem as palavras (`castle-scene`: folha branca, desenho do castelo e as duas linhas ficam; título, rótulo, filetes e texto saem e o jogo os desenha), a foto inclinada com a borda branca (`castle-illustration`) e as camadas que se mexem: `leaves` (a árvore no canto, balança), `cloud` (a nuvem sobre as torres, anda), `flowers` (as flores vermelhas dos vasos), `hydrangea` (as hortênsias), `tassel` (a borla da flor do cabelo), `glow` (sol na pedra e rubor, mistura *screen*) e `blink` (os quatro olhos piscam). Árvore, vasos, hortênsias e nuvem são pedaços macios da própria imagem, opacos por dentro, então a imagem parada embaixo não muda e nada dobra; só a borla é recortada e pintada por trás. A capa do álbum sai do mesmo desenho. O texto não é copiado: é do jogo, em inglês, português e coreano, vindo do `10.json`. Tudo selado com `npm run memories -- lock` (10 arquivos novos e o de textos).
4. **Margem do texto:** o texto começa a 50,8% da largura do cartão e para a 91,2% (padding direito de 8,8cqw); o rótulo e o título ficam centralizados na folha, os botões de idioma acima do desenho do castelo. Sem sublinhado nem coração desenhado no fim: o texto já traz o ❤️.
5. **Celular:** em telas estreitas ou baixas o cartão mostra só a foto inclinada, encaixada, com as camadas por cima e a folha branca com o texto abaixo (ou ao lado, no celular deitado).
6. **Teste:** `?spawn=memory-castle` põe a personagem 3 m ao norte do ponto, olhando para ele; `?spawn=memory-castle-far`, 24 m ao norte, na Austin Terrace, para ver o brilho crescer.
7. **Coreano:** a fonte (Gamja Flower, OFL) foi refeita com `tools/art/build_memory_font.py` (356 letras, 27 KB) para as letras novas.
8. **Deploy:** o título "Casa Loma" é só o nome de um lugar e entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`; os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Ponto na calçada da Austin Terrace ou no topo da escadaria Baldwin: o dono falou da entrada, onde pediram para entrar; o pátio em frente ao pórtico é o ponto de chegada já validado na 0085.
- Inpaint para tirar a árvore da imagem parada: borrava o céu e puxava o branco da borda; os pedaços macios opacos não deixam rastro.
- Cartão de pergaminho como o das lembranças 08 e 09: o desenho do dono é uma folha branca com azul claro; mantivemos o desenho dele.

## Impactos e riscos
- 10 arquivos selados novos (~380 KB) e o de textos, baixados só depois do código de acesso.
- A pasta `assets/memory-uploads/` do dono precisa de `memory-texts.json` com a entrada `casa-loma` e das imagens `castle-*` para o servidor de desenvolvimento e para `lock` em outro computador.

## Validação
- Testes: `tests/casa-loma-memory.test.js` (o ponto é o de chegada da 0085, fora de prédios; a memória e as camadas; os dois spawns), `memories.test.js`, `memory-lock.test.js` (86 arquivos selados).
- Cartão aberto no jogo em desktop (1280 x 800), celular em pé (390 x 844) e deitado (844 x 390), em inglês, português e coreano, com o texto dentro da margem.
- Checagem do build de Pages (`tools/check-pages-dist.mjs`) com a chave.
