# 0217 · A música calma alterna sozinha a cada 5 minutos

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, assets
- **Depende de:** 0197 (as três músicas calmas e o seletor "Calm music"), 0121 (música da rua)
- **Afeta:** 0197 (o padrão do seletor passa de "Evening piano" a "Rotate every 5 minutes"); `src/street-sounds.js`, `src/settings.js`, `src/main.js`, `tests/street-sounds.test.js`
- **Specs lidas antes de começar:** 0121, 0197

## Contexto
O dono pediu que a música vá alternando com o tempo, a cada uns 5 minutos.

## Decisão
- Nova opção do seletor: **Rotate every 5 minutes**. Ela toca Evening piano, Slow strings e Music box em sequência, 5 minutos de música cada uma, e volta ao começo. A troca usa o fade que já existe (saída rápida, entrada em 4 s).
- A próxima música começa a ser baixada 40 s antes da troca e a troca só acontece quando ela já está carregada; se a rede atrasar, a atual continua. Nada é baixado com a música desligada ou em zero.
- O tempo conta só enquanto a música toca (música desligada ou volume zero não gasta o tempo).
- É o padrão para quem nunca escolheu. Quem escolheu uma música específica no Config continua com ela, sem troca. Interpretação: o pedido foi feito sem dizer o que fazer quando há escolha; manter a escolha é o menos surpreendente.

## Alternativas consideradas
- Trocar sempre, mesmo com uma música escolhida: tira o controle de quem escolheu.
- Ordem aleatória: pode repetir a mesma seguidas; a ordem fixa é previsível e deixa os três tipos bem espaçados.

## Impactos e riscos
- Link de teste (só em `npm run dev`): `?music-rotate=15` troca a cada 15 s em vez de 5 min.
- Um pouco mais de rede ao longo da sessão (até ~1,7 MB no total, cada arquivo uma vez).
- Quem já tinha "Evening piano" salvo por ter escolhido continua nele.

## Resultado
Confirmado no jogo (Chromium, `?music-rotate=15`, só em desenvolvimento): piano → pads, com o próximo arquivo baixado antes da troca. `rotationStep` (puro, testado) decide a vez e o pedido antecipado; `createStreetSounds` aceita `setTrack('rotate')`. Testes de `street-sounds` passam (19).

## Notas posteriores
*(append-only)*
