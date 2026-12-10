# 0040 · Pages preso em 46% por await no topo de main.js

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** build-tooling, ui
- **Depende de:** 0019 (corredor V4, módulos Toronto)
- **Afeta:** —
- **Specs lidas antes de começar:** 0019, INDEX

## Contexto
Depois do merge da V4 (#29) e do #30, o site no GitHub Pages fica em 46% ("Montando o mundo · Lendo o mapa"). Nenhum erro aparece e os arquivos de dados nunca são pedidos. Em dev (Vite serve) o jogo carrega.

## Decisão
`main.js` terminava com `await startGame();` (await no topo). No build de produção, o Rollup colocou `toronto-city.js`, `toronto-park-edge.js` e `toronto-ground.js` no chunk de entrada, porque o `main.js` também os importa de forma estática. O `map-loader` os carrega com `import()`, e esse `import()` aponta para o chunk de entrada. Esse chunk ainda está avaliando, preso no próprio await do topo, então o `import()` nunca resolve. O resultado é um deadlock circular.

A correção é chamar `startGame();` sem await. A função já trata os próprios erros com try/catch e o botão "Tentar novamente", e nada depois dela dependia do await.

## Alternativas consideradas
- Forçar chunks separados (`manualChunks`) para os módulos Toronto. Descartada: resolve este caso, mas o deadlock volta sempre que outro módulo importado dinamicamente acabar no chunk de entrada.
- Trocar os `import()` do `map-loader` por imports estáticos. Descartada: o High Park deixaria de carregar sob demanda.

## Impactos e riscos
- Nenhuma mudança de comportamento: o carregamento já era assíncrono e mostrava o próprio progresso.
- Erros de `startGame` continuam aparecendo no botão "Tentar novamente".

## Resultado
- **Arquivo:** `src/main.js` (última linha).
- **Verificação:** build de produção com `PAGES_BASE_PATH=/game-toronto/`, servido estático em `/game-toronto/`.
  - Antes: preso em 46%, sem pedir os dados.
  - Depois: carrega até o fim. Ver PR.
- `npm test` e `check-pages-dist` passam.

## Notas posteriores
*(append-only)*
