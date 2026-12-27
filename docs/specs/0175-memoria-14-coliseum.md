# 0175 · Memória 14: diante do Coca-Cola Coliseum, no Exhibition Place

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0133 (Exhibition Place: o Coca-Cola Coliseum já existe como marco, com letreiro e link `?spawn=coca-cola-coliseum`), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação em todas as lembranças da cidade), 0155 e 0169 (memórias 11 e 12, o modelo), 0166 (tipos de lembrança), 0168 (sem número nas lembranças)
- **Afeta:** 0125 (bloco 14 do álbum); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/coliseum-memory.js`, `src/spawn-link.js`, `tools/art/build_coliseum_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0133, 0123, 0142, 0145, 0153, 0155, 0166, 0168, 0169; e a 0174 (CNE Midway, PR aberta em paralelo) só para não invadir o parque

## Contexto
O dono mandou a décima quarta lembrança (`14.png` e `14.json`, na pasta dele): o dia do jogo dos Toronto Marlies no Coca-Cola Coliseum, depois de um almoço de hot pot, com o momento do banheiro e o carinho dela depois. O Coliseum já está no mapa (spec 0133), então não há modelagem nova. O texto cita o hot pot e o banheiro, mas o lugar da lembrança é só a arena.

## Decisão
1. **O ponto de memória** fica no calçadão (footway OSM 961529680) de Manitoba Drive, em frente à entrada principal do Coliseum (4005,2 m E, 1800,4 m S), a ~3,3 m da fachada, a ~6 m do eixo da Manitoba Drive e a menos de 0,1 m do calçadão, raio 4 m. É a calçada por onde chega quem vem do lado do Gardiner/Manitoba (de onde parte o link `?spawn=coca-cola-coliseum`), no vão entre as duas hastes de acesso da marquise de entrada do OSM. `memories.js` usa `at`; o brilho da 0153 vale por padrão. A faixa do midway da 0174 (origem [3690,1790], eixo −18,4°, 300 × 70 m) fica a mais de 200 m a oeste: não há sobreposição, e o teste escreve esses números à mão para valer qualquer que seja a PR a entrar primeiro. Nada do modelo do Coliseum foi tocado.
2. **Álbum:** número 14, tipo `the-beginning` (azul, "The Beginning"), o mesmo da memória 12 (0169): o dono pediu a mesma cor do Mujae por ser também uma lembrança de neve/inverno. A separação por estação fica para depois, quando todas as memórias estiverem prontas.
3. **Texto:** vem do `14.json`, sem reescrever. Título "Coca-Cola Coliseum" nos três idiomas; rótulo "COCA-COLA COLISEUM · EXHIBITION PLACE", **sem "Memória X"**. A última frase ("Você é perfeita, meu amor.") virou o quarto parágrafo, o fecho em vermelho; o emoji ❤️ virou o "♥" de texto das outras lembranças. Os textos entram selados (0145), com as letras novas da fonte coreana (407 letras).
4. **Cartão com as palavras à esquerda:** o desenho do dono tem a folha de gelo com o texto à esquerda e o casal à direita. O cartão espelha o da 0169: `.postcard-picture` colado à direita (`right: 0`), e as palavras numa coluna de 4,2 a 45,8 % da largura, abaixo do banner. O nome da arena já está pintado no banner (em inglês, é nome próprio), então o título HTML fica só para leitores de tela; em telas estreitas, onde só o lado direito aparece, o título volta a ser texto. O fecho fica fixo em cima do traço vermelho da arte, e os botões de idioma abaixo dele.
5. **Arte:** `tools/art/build_coliseum_postcard.py` parte do cartão do dono (1536 × 1024) e grava a cena inteira sem as palavras (`coliseum-scene`: banner, marcas de face-off, ícones do hot pot e do banheiro e a assinatura ficam; os parágrafos, o fecho em vermelho e o coração saem, e a folha de gelo é reconstruída com a cor trazida das bordas, manchas suaves e riscos), o lado direito 788 × 1024 (`coliseum-illustration`, sem a borla dela nem o vapor da panela) e 13 camadas pequenas e macias: `board` (o telão e o painel ao lado, pulsam), `ribbon` (a faixa azul de anúncios), `lamps` (as luzes da arena, piscam), `rink` (os jogadores no gelo, deslizam uns pixels), `fan` (o punho do torcedor ao fundo, que sacode), `sparka` e `sparkb` (o brilho da geada, em duas metades fora de compasso), `steam` (o vapor do hot pot sobe e some), `flecksa` e `flecksb` (os pontinhos de luz no casaco e no cachecol dele), `tassel` (a borla dela), `glow` (rubor em quatro bochechas e luz quente nos rostos) e `blink` (quatro olhos fechados: os dois dela e os dois dele). As peças que se movem (jogadores, torcedor) são recortes macios opacos por dentro. A capa do álbum sai do mesmo desenho, sem palavras. Com `prefers-reduced-motion` tudo fica parado.
6. **Celular:** como na 11 e na 12, em telas estreitas ou baixas o cartão mostra o lado direito inteiro encaixado sobre fundo de gelo e o texto numa folha abaixo (ou ao lado, no celular deitado).
7. **Teste:** `?spawn=memory-coliseum` põe a personagem 3 m a oeste do ponto, no calçadão, olhando para ele (apertar E abre o cartão); `?spawn=memory-coliseum-far`, ~24 m a leste, para ver o brilho crescer. Combine com `&hour=14&hold`.
8. **Deploy:** "Coca-Cola Coliseum" é só o nome de um lugar (já no letreiro público do marco) e entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`; os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Pôr o ponto no pátio ao norte do Coliseum, onde a 0174 abre o midway: a ideia era o gramado vazio, mas ali o estacionamento vira parque de diversões; o calçadão da frente é livre e é a porta de verdade.
- Pôr o ponto na calçada do lado do Enercare Centre (leste): sem relação com a lembrança, que é a arena.
- Redesenhar o título do banner como texto: o nome já é arte do dono, em inglês; apagá-lo e refazê-lo em texto só perderia o desenho.
- Neve ou outros efeitos novos no cartão: a arte pede gelo, telão e torcida; os efeitos seguem o que está desenhado.
- Mexer em `memories.js` e `spawn-link.js` além de uma linha: o conflito com as outras PRs (0174 mexe nos mesmos arquivos) fica mínimo com mudanças só de acréscimo.

## Impactos e riscos
- 16 arquivos selados novos (~870 KB, sem a capa) e o de textos, baixados só depois do código de acesso.
- A pasta `assets/memory-uploads/` do dono precisa das imagens `coliseum-*`, de `album/coliseum.webp` e da entrada `coliseum` em `memory-texts.json` para o servidor de desenvolvimento e para `lock` em outro computador.
- Treze camadas animadas no mesmo cartão: todas são imagens pequenas com `transform`/`opacity`, sem filtros; as de luz usam `mix-blend-mode: screen`, como na 11 e na 12.
- O texto do cartão original (em português) ficou só como arte do dono; o jogo mostra os três idiomas como texto.
- `src/memories.js`, `src/spawn-link.js` e o `INDEX.md` recebem uma linha cada, como a 0174 (PR 173): se as duas entrarem, o conflito é só de linhas vizinhas.

## Resultado
Memória 14 no calçadão da Manitoba Drive, diante da entrada do Coca-Cola Coliseum, com cartão em três idiomas, animação rica e brilho de aproximação. Verificado no navegador em desktop (1280 × 800 e 1024 × 768), celular em pé (390 × 844) e deitado (844 × 390), com o texto dentro da margem, longe do banner e das marcas de face-off, nos três idiomas; camadas carregadas e animadas, olhos fechados e vapor conferidos; testes `coliseum-memory`, `memories`, `memory-lock`, `english-only` e o conjunto completo; build de Pages e `tools/check-pages-dist.mjs` com a chave. A luz do cartão no celular real e o FPS não foram medidos.

## Notas posteriores
*(append-only)*
