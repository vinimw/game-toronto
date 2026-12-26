# 0163 · O log de diagnóstico não aparece quando a página é recarregada de propósito

- **Status:** implementada
- **Data:** 2026-12-26
- **Área:** performance, ui
- **Depende de:** 0149
- **Afeta:** `src/crash-log.js`
- **Specs lidas antes de começar:** 0149, 0148

## Contexto
No Chrome do Mac, o log da 0149 apareceu após 941 ms de carregamento, logo depois de ler o último arquivo do mapa, com 214 MB de heap. Não foi crash: a página foi recarregada (ou fechada) no meio do carregamento, e o log tratou isso como parada.

## Decisão
Em `pagehide` com `persisted` falso (recarregar, fechar a aba, abrir outro link) a execução deixa de contar como "carregando". Com `persisted` verdadeiro, ou sem nenhum evento, continua contando: ir para o segundo plano no iPhone ainda pode terminar em kill por memória, e um kill em primeiro plano não dispara evento nenhum.

## Alternativas consideradas
- Usar o tipo de navegação (`reload`) na abertura seguinte — não distingue recarregar de crash seguido de recarregar manual.
- Ignorar execuções curtas — esconderia um crash real logo no começo.

## Impactos e riscos
Se o iOS enviar `pagehide` não persistido antes de matar a página, aquele crash não será mostrado. Aceito: o caso comum de kill por memória não envia evento.

## Resultado
`src/crash-log.js` e teste em `tests/crash-log.test.js`.

## Notas posteriores
*(append-only)*
