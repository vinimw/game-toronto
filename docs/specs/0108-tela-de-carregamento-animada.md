# 0108 · Tela de carregamento animada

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
2. **O bonde vem do fundo da rua.** Ele escala em torno do ponto de fuga dos trilhos (x 1565, y 601 da imagem), de 0,2 a 1,28 (celular em pé: 0,32 a 0,86). A barra e o marcador mostram a fração real `--p`, medida como a 0005 exige.
   **Movimento com peso (rev. 3, pedido do dono: "parecer mais real").** O progresso chega aos saltos (0 → 46% de uma vez). `src/loading-ride.js` faz o bonde acelerar, rolar e frear até o ponto medido, sem andar para trás e com velocidade máxima. A carroceria balança de leve só enquanto roda.
   **Bonde em thread própria (rev. 4, o dono viu um pulo depois dos 50%).** A animação do navegador falhava assim: o plano novo não chegava à tela antes de a montagem do mundo ocupar a thread principal (3 a 10 s) e, ao voltar, o relógio já tinha andado e o bonde saltava até 19% de tamanho num quadro. Agora `src/loading-car-worker.js` desenha o bonde num `OffscreenCanvas`, que segue durante o bloqueio. Um quadro atrasado conta no máximo 1/30 s, então depois de uma travada ele continua de onde estava. Sem `OffscreenCanvas`, a imagem é movida na thread principal com a mesma regra. A montagem do mundo ocupa quase todo o tempo sem informar progresso; por isso ele pode rolar até 30% à frente da última medida, cada vez mais devagar. A barra mostra sempre a medida. O jogo não espera o bonde chegar.
3. **Imagens no `index.html`, pedidas antes de qualquer script.** Os arquivos baixam em paralelo com os do jogo. Enquanto baixam, aparece um gradiente nas cores do pôr do sol, para que o primeiro quadro não fique vazio (0005, item 4).
4. **Ambiente em loop, só com `transform` e `opacity`.** Folhas caindo, brilho dos postes e faróis e luz da CN Tower. A cena clareia um pouco conforme o progresso. No High Park, pétalas no lugar das folhas. Os loops são ambiente, não progresso. `prefers-reduced-motion` desliga os loops. Em falha, os loops param.
5. **Celular em pé.** O recorte mostra a CN Tower e os trilhos.
6. **Dicas de controle** com os termos destacados.
7. **Ocultação.** A cena fica com `display:none` enquanto a seleção de personagem está aberta e depois que o jogo abre.

## Alternativas consideradas
- **Manter a cena vetorial da rev. 1:** não tem o estilo pedido pelo dono. Descartada.
- **Redesenhar em SVG no estilo da imagem:** não chega ao mesmo realismo. Descartada.
- **Vídeo:** pesado, e não acompanha o progresso. Descartada.
- **Cena 3D:** disputaria GPU e memória com o carregamento. Descartada.
- **Aumentar a duração da transição CSS:** cada novo valor recomeça a curva e o puxão continua. Descartada.
- **Atualizar a posição a cada quadro na thread principal:** congela enquanto o mundo é montado. Fica só como reserva para navegadores sem `OffscreenCanvas`.
- **Planejar o trajeto numa animação do navegador (rev. 3):** saltava depois de cada bloqueio. Substituída.
- **Barra animada por tempo:** proibida pela 0005. Descartada.

## Impactos e riscos
- ~266 KB a mais na primeira visita, em paralelo com os arquivos do jogo.
- **Não medido em celular físico.**
- O recorte do bonde é ampliado até 1,28x, com leve perda de nitidez.
- A regra da 0005 (progresso medido, sem barra por tempo) é mantida. Os loops de ambiente não representam progresso.
- Quem mexer em `index.html`, nas imagens em `public/assets/loading/` ou no CSS precisa manter a tela visível no primeiro quadro (0005, item 4), a ocultação na seleção (0065) e o `tools/check-pages-dist.mjs` passando.

## Resultado
*(verificado em 2026-12-22)*

**Arquivos tocados (rev. 2, principais):** `public/assets/loading/street.webp`, `public/assets/loading/streetcar.webp`, `index.html`, `src/loading-scene.js`, `src/loading-ride.js`, `src/loading-car.js`, `src/loading-car-worker.js`, `tools/review/loading-ride.mjs`, `src/loading-screen.css`, `tools/check-pages-dist.mjs`, `tests/loading-scene.test.js` (7 testes), `docs/LOADING.md`, `docs/art/asset-licenses.md`.

**Verificado**
- Chromium headless com GPU por software, em 1440×810, 390×844 e 844×390, com a cena em várias frações de progresso.
- Movimento reduzido em 390×844.
- Pétalas do High Park e aviso de conexão lenta, com estado simulado.
- Carregamento real de Toronto até o jogo abrir.
- Falha simulada: os loops param e o bonde freia até parar.
- Rev. 4: medido no carregamento real com `tools/review/loading-ride.mjs`, no Chrome do Mac do dono (duas vezes) e no Chromium headless: o bonde segue durante os bloqueios de 3,4 a 4,4 s, sem saltos (maior mudança entre quadros: 4%, quando ele ainda tem 50 px).
- Testes JS passam, incluindo os 7 de `tests/loading-scene.test.js`. `vite build` e `tools/check-pages-dist.mjs` passam.

**Fora da validação**
- Celular físico (Safari iOS, Chrome Android).
- Viagem real até o High Park (só estado simulado).
- Validação visual pelo dono pendente.

## Notas posteriores
*(append-only)*
- 2026-12-22 — [0112](0112-tela-de-viagem-do-metro.md): a viagem de metrô usa uma tela própria. Esta continua na abertura do jogo, no High Park e na balsa.
