# 0149 · Log de diagnóstico que sobrevive ao crash no celular

- **Status:** implementada (validação do dono no iPhone pendente)
- **Data:** 2026-12-25
- **Área:** performance, ui, build-tooling
- **Depende de:** 0148 (cidade construída na primeira saída), 0065 (boot e seleção)
- **Afeta:** `src/boot.js`, `src/main.js`, `src/scene-manager.js`, `src/map-loader.js`, `src/world-streaming.js`
- **Specs lidas antes de começar:** 0148, 0118, 0123

## Contexto
Depois da 0148 a casa carrega no iPhone, mas o jogo ainda cai depois (provavelmente ao construir a cidade na primeira saída). Quando o iOS encerra a página por memória, nenhum erro de JavaScript dispara, então não há como saber a causa.

## Decisão
`src/crash-log.js` grava cada etapa em `localStorage` assim que acontece (arquivo do mapa lido, cena construída, cada trecho da cidade, aquecimento da GPU), com contadores do renderer (geometrias, texturas, programas, triângulos). Se a execução anterior terminou com o carregamento aberto, ao abrir de novo o jogo mostra o log numa tela com "Copy log" e "Close". `?log=1` mostra o log da última execução mesmo sem crash. Só entram nomes de etapas, ids, tamanhos e contadores: nada de textos de memórias, código de acesso, nem envio a serviço externo.

## Alternativas consideradas
- Enviar o log a um serviço externo — descartado: privacidade e nenhuma dependência nova.
- Usar `performance.memory` — não existe no Safari; é lido só quando disponível.

## Impactos e riscos
Uma escrita pequena em `localStorage` por etapa (marcas de trechos só durante carregamento). Sem `localStorage` o log fica só em memória.

## Resultado
Novo `src/crash-log.js`, marcas nos pontos acima e `tests/crash-log.test.js`. Suíte e build passam.

## Notas posteriores
*(append-only)*
