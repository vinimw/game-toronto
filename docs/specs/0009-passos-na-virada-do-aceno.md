# 0009 · Passos naturais na virada do aceno

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** personagem, performance
- **Depende de:** 0001 (item 10: GLB aprovado byte a byte; item 11: IK dos pés), 0007 (aceno de ocioso: virada via grupo visual, `greeting.update`, `GreetingBones`)
- **Afeta:** `src/player-speed-settings.js` (velocidades), `src/approved-character/avatar.js`, `idle-greeting.js` (virada de 0,9 s para 1,3 s, demais curvas deslocadas), novo `turn-steps.js`, peso do `FootIK` (cai a zero enquanto os passos estão ativos); 0007 (decisão 3: o IK dos pés só "soltava" a trava, agora dá passos)
- **Specs lidas antes de começar:** 0001, 0007

## Contexto
Na 0007 a personagem se vira para a câmera girando o corpo todo sobre os pés parados (o IK só afrouxava a trava dos pés). Visualmente ela "desliza" girando. O pedido: fazer o movimento de virar de verdade, com os pés se mexendo de forma natural.

## Decisão
**Passos procedurais com IK**, em `turn-steps.js`, por cima do clipe `Idle`:
1. Quando o gesto começa, os dois pés ficam plantados no mundo. O corpo gira (grupo visual, como na 0007); cada pé plantado mantém posição e direção, ou seja, a perna "torce".
2. Quando a torção de um pé passa de `STEP_LAG` (≈37°) com o corpo girando, esse pé levanta (`STEP_LIFT` 11 cm), cruza em `STEP_SECONDS` (0,26 s, com suavização) **em arco ao redor do centro do corpo, nunca atravessando-o** e pousa debaixo do corpo, alinhado. **No máximo um pé no ar**, escolhido o de maior torção (`chooseStep`, função pura testada), então sempre há um pé de apoio. Com o corpo parado, uma sobra de torção maior que `STEP_SETTLE` ainda gera um último passo, então os pés terminam sempre alinhados.
   **Afastamento (revisão após teste do usuário: "um pé fica por cima do outro e some"):** a calça é um balão largo, e um pé que cruza a 14 cm do outro fica escondido por ele. Agora, enquanto o corpo gira, os pés pousam `STEP_SPREAD` (7 cm) mais afastados do centro e o pé em movimento nunca chega a menos de `STEP_GAP` (24 cm) do pé plantado (empurrado só durante o passo). O afastamento some com um último passo quando o corpo para.
3. A posição "de casa" do pé é a que o clipe produz debaixo do corpo já girado (o osso do tornozelo depois do `mixer.update`), então não é preciso modelar quadril nem pose do clipe.
4. Solução de IK de dois ossos com a mesma matemática do `FootIK` (reaproveita `pointBone`), pé deitado no chão e girado no eixo vertical pela torção. O IK entra e sai com amortecimento (`damp`, ~0,1 s); o `FootIK` comum cai a zero enquanto os passos estão ativos e volta depois.
5. Ativo só enquanto `greeting.active` e `speed < .1`: qualquer movimento do jogador cancela o gesto e os passos se desfazem em ~0,1 s.
6. **Virada mais longa** (`TURN_SECONDS` 1,3 s, antes 0,9 s) para caber de 3 a 5 passos em meia-volta; as curvas de braço, aceno e sorriso foram deslocadas junto (`GREETING_DURATION` 4,9 s). Fica a 140°/s em média para 180°, mais natural que 200°/s com os pés correndo.
7. Sem alocação por quadro: vetores preparados no construtor, `pointBone` já fazia o mesmo.

## Alternativas consideradas
- **Reaproveitar o clipe `Turn` do GLB**: gira só ~68° para um lado (a rotação raiz é descartada), então meia-volta pediria repetir o clipe 3 vezes, com emenda quebrada entre repetições, e para o outro lado seria a mesma perna. Descartado.
- **Clipe `Walk` no lugar**: passos "de esteira", sem pé plantado no chão, que desliza ao girar. Descartado.
- **Girar mais devagar sem passos**: continuaria um pé deslizando; o pedido era mexer os pés.
- **Novo clipe autoral no GLB**: alteraria o arquivo aprovado (spec 0001, item 10).

## Impactos e riscos
- Custo: duas soluções de IK por quadro só durante ~1,3 s a cada 20 s; o `FootIK` comum fica desligado nesse tempo.
- Joelhos: o ponto de dobra vem da pose do clipe, então em meias-voltas muito rápidas o joelho pode parecer girar; olhado em quadros, a pose ficou plausível.
- Avatar de fallback (sem GLB) segue sem gesto.
- Constantes (`STEP_LAG`, `STEP_SECONDS`, `STEP_LIFT`, `TURN_SECONDS`) nomeadas para ajuste fino.

## Resultado
`turn-steps.js` (novo), integrado ao `avatar.js` (peso do `FootIK` agora `1 - turnSteps.weight`, `turnSteps.update(...)` antes das molas, diagnóstico `turnSteps` com o número de passos). Testes novos em `tests/turn-steps.test.js`: escolha do passo, suavização, meia-volta (um pé sempre plantado, pé plantado não desliza, 3 a 8 passos, termina alinhado, valores finitos), entrega de volta ao clipe e `reset`. `npm test` (216), build de Pages e `check-pages-dist` passam. Verificado no navegador embutido (dev, `?idle-first=2`): em recortes das pernas quadro a quadro, um pé fica plantado enquanto o outro levanta e pousa, 4 passos na virada de meia-volta, e os pés terminam juntos virados para a câmera. **Revisão:** distância mínima entre os tornozelos na simulação de meia-volta subiu de ~14 cm para ~21 cm (teste: > 17 cm) e o pé levanta > 15 cm; em recortes das pernas (zoom máximo) os dois pés ficam visíveis em quase todos os quadros, com 5 passos; só de lado (~90°) um pé continua parcialmente atrás da perna, o que é oclusão normal. **Não verificado:** celular real, Safari, perfil `low`, e a volta (desvirar) em recortes, só pelo contador de passos e pela lógica.

## Escopo ampliado (descartado): passada casada com o chão
Tentativa feita e **revertida a pedido do usuário** (2026-12-09): ao medir o avatar real, o pé de apoio deslizava ~85% da velocidade do corpo a 5,1 un/s (os clipes `Walk`/`Run` empurram o pé a ~0,5 a 1 m/s, a perna tem 0,82 m). Foi feita cadência calculada pelo alcance da perna (`playbackRate` até 2,0×/2,2×) e pés de apoio plantados por IK (`stride-feet.js`), o que baixou o deslize medido para ~5 a 10%. O usuário avaliou que **a passada anterior estava correta** e que a movimentação das pernas ficou "ruim e bem desproporcional" (cadência alta, passadas abertas); o incômodo real é o **movimento da tela junto ao andar**, ainda não definido. As pernas voltaram ao que era (commit de revert); nada de `stride-feet.js`, `playbackRate` ou `?stride=off` permanece. Lição: o deslize medido existe porque o jogo anda muito mais rápido que o ciclo dos clipes, mas esticar a passada não é o caminho aceito; a correção aceita atua na velocidade do mundo, não na animação das pernas (próxima seção).

## Escopo ampliado: velocidade de movimento mais baixa (a passada não muda)
**Decisão:** `WALK_SPEED` 5,1 → **3,0** e `RUN_SPEED` 9 → **5,5** un/s (`src/player-speed-settings.js`), as duas únicas constantes de velocidade do jogo. A animação (`playbackRate`, clipes, `selectClip`) não foi tocada: como a cadência é `velocidade / velocidade de referência`, a passada fica exatamente como era no velocidade normal; só o chão passa ~41% mais devagar por passo. O multiplicador do painel de velocidade (1× a 15×) continua, então dá para voltar à velocidade antiga (≈1,7×).
**Limite honesto:** o ciclo dos clipes empurra o pé para trás a ~0,5 a 1 m/s, então mesmo a 3,0 un/s o pé ainda desliza em relação ao chão (de ~85% a ~80% da velocidade); a sensação melhora, mas só uma velocidade bem menor (≈1 a 1,5 un/s) ou uma passada maior (descartada) eliminaria o deslize.
**Alternativas:** escalar a personagem para cima (afeta câmera, alturas e colisão); reduzir ainda mais (≈1,5/3, parque levaria o dobro do tempo); manter 5,1/9 (o chão passa rápido).
**Impactos:** tempo de travessia do High Park ~70% maior; testes e as duas ferramentas de revisão (`tools/review/automatic-camera-evaluation.mjs`, `coupled-camera-evaluation.mjs`) passaram a ler `WALK_SPEED` em vez do literal 5,1; testes cujo cenário dependia da velocidade (excursão do arco da diagonal, início suave "Start" a < 25% da velocidade de caminhar, deslocamento em água) foram reescalados, sem mudar o que verificam. `docs/SPEED_CONTROL.md` atualizado. **Não verificado:** sensação em celular real; não percorri o parque inteiro para ver se 3,0 un/s cansa.

## Notas posteriores
*(append-only)*
- [0020](0020-personagem-sentar-no-chao.md) · O IK da pose sentada tem prioridade sobre os passos do aceno.
