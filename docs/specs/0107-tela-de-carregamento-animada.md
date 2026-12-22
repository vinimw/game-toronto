# 0107 · Tela de carregamento animada

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** ui, render, performance, assets
- **Depende de:** 0005 (progresso real e fases), 0040 (sem top-level await na entrada), 0065 (entrada em `boot.js` e tela de seleção)
- **Afeta:** 0005 (visual da tela de carregamento), 0065 (o carregamento das personagens usa a mesma tela); `index.html`, `src/loading-screen.css`, `src/loading-scene.js`, `src/boot.js`, `src/main.js`, `src/characters/selection-screen.js`, `public/assets/loading/`, `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** 0005, 0040, 0065

## Contexto
O dono pediu uma tela de carregamento mais bonita e mais animada, em relação ao jogo atual. A rev. 1 era uma cena vetorial noite→manhã. Em 2026-12-22 o dono enviou uma imagem de referência (rua ao pôr do sol, Second Cup, bordos, CN Tower, streetcar 512) e pediu esse estilo, com o streetcar andando conforme o carregamento. A rev. 2 substitui a cena vetorial.

## Decisão (rev. 2)
1. **Imagem do dono, em duas camadas.** `public/assets/loading/street.webp` é o cenário (1672×941, ~235 KB) e `streetcar.webp` é o recorte do bonde com transparência (480×310, ~31 KB). No cenário foram apagados textos, logo e o bonde. O trecho atrás do bonde foi preenchido repetindo a fachada em escala menor em direção ao ponto de fuga, e o asfalto foi refeito com a faixa ao lado. Usar a própria imagem mantém o estilo pedido sem desenhar cena nova.
2. **O bonde vem do fundo da rua.** Ele escala em torno do ponto de fuga dos trilhos (x 1565, y 601 da imagem), de 0,2 a 1,28 (celular em pé: 0,32 a 0,86), ligado à fração real `--p`. Sem progresso ele fica parado. A barra tem um marcador na mesma fração. O progresso continua medido, como a 0005 exige.
3. **Imagens no `index.html`, pedidas antes de qualquer script.** Os arquivos baixam em paralelo com os do jogo. Enquanto baixam, aparece um gradiente nas cores do pôr do sol, para que o primeiro quadro não fique vazio (0005, item 4).
4. **Ambiente em loop, só com `transform` e `opacity`.** Folhas caindo, brilho dos postes e faróis e luz da CN Tower. A cena clareia um pouco conforme o progresso. No High Park, pétalas no lugar das folhas. Os loops são ambiente, não progresso. `prefers-reduced-motion` desliga os loops. Em falha, tudo para.
5. **Celular em pé.** O recorte mostra a CN Tower e os trilhos.
6. **Dicas de controle** com os termos destacados.
7. **Ocultação.** A cena fica com `display:none` enquanto a seleção de personagem está aberta e depois que o jogo abre.

## Alternativas consideradas
- **Manter a cena vetorial da rev. 1:** não tem o estilo pedido pelo dono. Descartada.
- **Redesenhar em SVG no estilo da imagem:** não chega ao mesmo realismo. Descartada.
- **Vídeo:** pesado, e não acompanha o progresso. Descartada.
- **Cena 3D:** disputaria GPU e memória com o carregamento. Descartada.
- **Barra animada por tempo:** proibida pela 0005. Descartada.

## Impactos e riscos
- ~266 KB a mais na primeira visita, em paralelo com os arquivos do jogo.
- **Não medido em celular físico.**
- O recorte do bonde é ampliado até 1,28x, com leve perda de nitidez.
- A regra da 0005 (progresso medido, sem barra por tempo) é mantida. Os loops de ambiente não representam progresso.
- Quem mexer em `index.html`, nas imagens em `public/assets/loading/` ou no CSS precisa manter a tela visível no primeiro quadro (0005, item 4), a ocultação na seleção (0065) e o `tools/check-pages-dist.mjs` passando.

## Resultado
*(verificado em 2026-12-22)*

**Arquivos tocados (rev. 2, principais):** `public/assets/loading/street.webp`, `public/assets/loading/streetcar.webp`, `index.html`, `src/loading-scene.js`, `src/loading-screen.css`, `tools/check-pages-dist.mjs`, `tests/loading-scene.test.js` (4 testes), `docs/LOADING.md`, `docs/art/asset-licenses.md`.

**Verificado**
- Chromium headless com GPU por software, em 1440×810, 390×844 e 844×390, com a cena em várias frações de progresso.
- Movimento reduzido em 390×844.
- Pétalas do High Park e aviso de conexão lenta, com estado simulado.
- Carregamento real de Toronto até o jogo abrir.
- Falha simulada: tudo para.
- Testes JS passam, incluindo os 4 de `tests/loading-scene.test.js`. `vite build` e `tools/check-pages-dist.mjs` passam.

**Fora da validação**
- Celular físico (Safari iOS, Chrome Android).
- Viagem real até o High Park (só estado simulado).
- Validação visual pelo dono pendente.

## Notas posteriores
*(append-only)*
- Nenhuma até o momento.
