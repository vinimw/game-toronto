# 0105 · Tela de carregamento animada

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** ui, render, performance
- **Depende de:** 0005 (progresso real e fases), 0040 (sem top-level await na entrada), 0065 (entrada em `boot.js` e tela de seleção)
- **Afeta:** 0005 (visual da tela de carregamento), 0065 (o carregamento das personagens usa a mesma tela); `index.html`, `src/loading-screen.css`, `src/loading-scene.js`, `src/boot.js`, `src/main.js`, `src/characters/selection-screen.js`
- **Specs lidas antes de começar:** 0005, 0040, 0065

## Contexto
O dono pediu uma tela de carregamento mais bonita e mais animada, em relação ao jogo de hoje. A anterior era um cartão claro com uma barra fina.

## Decisão
1. **Cena de Toronto em tela cheia.** A noite vira manhã conforme o progresso medido. Um streetcar 512 cruza a tela sobre a barra de progresso, que faz o papel de trilho, com uma parada no fim de cada fase de `LOADING_PHASES`.
2. **Começa à noite e termina de dia.** A noite continua o visual da tela de seleção; o dia fecha a transição para o jogo.
3. **Progresso só pela fração real.** Streetcar, sol, céu e luzes seguem apenas a fração medida, como a 0005 exige. Ruas, nuvens, folhas e estrelas se movem em loop como ambiente, não como progresso. Depois de uma falha, tudo para.
4. **Desenho gerado por código.** SVG gerado por código com semente fixa: sem imagem para baixar e sem dependência nova. As fachadas seguem o estilo das lojas da Forest Hill Village (0090, 0088).
5. **Animação barata para o compositor.** Os loops usam só `transform` e `opacity`, para que sigam rodando enquanto `buildWorld` ocupa a thread principal (etapa síncrona da 0005).
6. **Dicas de controle** trocam a cada 6 s e são diferentes para toque e para teclado.
7. **High Park** troca as folhas de bordo por pétalas de cerejeira.
8. **`prefers-reduced-motion`** desliga os loops, as transições e as folhas.
9. **Ocultação.** A cena fica com `display:none` enquanto a seleção de personagem está aberta e depois que o jogo abre.

## Alternativas consideradas
- **Cena 3D em Three.js:** disputaria GPU e memória com o carregamento e exigiria baixar algo antes do primeiro quadro. Descartada.
- **Vídeo ou imagem:** peso extra antes do primeiro quadro. Descartada.
- **Barra animada por tempo:** proibida pela 0005 (animação falsa de progresso). Descartada.

## Impactos e riscos
- A composição de camadas custa GPU durante a compilação de shaders (0005, fase de compilação). **Não medido em celular físico.**
- A regra da 0005 (progresso medido, sem barra por tempo) é mantida; os loops de ambiente não representam progresso.
- Quem mexer em `index.html` ou no CSS da tela precisa manter a tela visível no primeiro quadro (0005, item 4) e a ocultação na seleção (0065).

## Resultado
*(verificado em 2026-12-22)*

**Arquivos tocados:** `index.html`, `src/loading-screen.css`, `src/loading-scene.js`, `src/boot.js`, `src/main.js`, `src/characters/selection-screen.js`, `tests/loading-scene.test.js` (4 testes novos). Documentação: `docs/LOADING.md` (linha "Peças" para a cena).

**Verificado**
- Chromium headless com GPU por software, em 1440×810, 390×844 e 844×390, com imagens em várias frações de progresso.
- Carregamento real de Toronto até o jogo abrir com `?character=man`.
- Falha simulada com `?fail=character` mostra a mensagem e os botões.
- Pétalas do High Park e aviso de conexão lenta vistos com estado simulado.
- Movimento reduzido visto em 390×844.
- 569 testes JS passam, incluindo os 4 novos. `vite build` e `tools/check-pages-dist.mjs` passam.

**Fora da validação**
- Medição em celular físico (Safari iOS, Chrome Android), inclusive o custo de GPU na compilação de shaders.
- Viagem real até o High Park (só estado simulado).
- Validação visual pelo dono pendente.

## Notas posteriores
*(append-only)*
- 2026-12-22, [0105](0105-tela-de-carregamento-animada.md): a tela de carregamento passa a ser a cena de Toronto animada (noite para manhã, streetcar sobre a barra); o cartão claro com barra fina deixa de existir.
