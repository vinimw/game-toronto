# 0195 · Som ao pedir delivery em casa

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, personagem
- **Depende de:** 0118 (ações da casa e Uber Eats), 0120 (sons da casa), 0121 (saída de áudio, volume e mudo)
- **Afeta:** 0120; `src/home/home-sound-synth.js`, `src/home/home-sounds.js`, `src/main.js`, `tests/home-sounds.test.js`
- **Specs lidas antes de começar:** 0118, 0120, 0173

## Contexto
O dono pediu um som ao pedir um delivery em casa, "do tipo discando", como se a pessoa digitasse o pedido e enviasse a mensagem.

## Decisão
- Ao confirmar um prato do Uber Eats no menu da mesa, toca `phoneOrder`: nove toques leves de tela (com uma pequena pausa no meio, como quem pensa) e, no fim, um sino de duas notas subindo, de "mensagem enviada".
- Lido como digitação no celular, e não como discagem de ligação.
- Sintetizado no código (como os demais sons da casa), sem arquivo novo. Usa a saída de áudio da casa, então segue o volume e o mudo das Configurações. Sem posição no espaço: soa igual em todos os cômodos.
- Só no pedido de delivery; cozinhar e café não mudam. A campainha na chegada continua igual.

## Alternativas consideradas
- Tons DTMF de discagem: lembram ligação, não mensagem.
- Gravação: mais um download e uma licença a registrar.

## Impactos e riscos
Um buffer de 1,75 s a mais renderizado ao abrir a casa. Nenhum arquivo de lembrança foi tocado. O timbre depende de ouvir.

## Resultado
`phoneOrder` em `home-sound-synth.js`, ligado em `done('order')` de `home-sounds.js` e chamado em `startHomeTask` (`main.js`). Teste de áudio audível, sem clipping e terminando em silêncio. Validação do dono pendente.

## Notas posteriores
*(append-only)*
