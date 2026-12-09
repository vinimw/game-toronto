# 0009 · Passos naturais na virada do aceno e passada casada com o chão

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** personagem, performance
- **Depende de:** 0001 (item 10: GLB aprovado byte a byte; item 11: IK dos pés), 0007 (aceno de ocioso: virada via grupo visual, `greeting.update`, `GreetingBones`)
- **Afeta:** `src/approved-character/locomotion.js` (`playbackRate`), novo `stride-feet.js`, `foot-ik.js` (`solveLeg` compartilhado), `src/approved-character/avatar.js`, `idle-greeting.js` (virada de 0,9 s para 1,3 s, demais curvas deslocadas), novo `turn-steps.js`, peso do `FootIK` (cai a zero enquanto os passos estão ativos); 0007 (decisão 3: o IK dos pés só "soltava" a trava, agora dá passos)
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

## Escopo ampliado: passada casada com o chão (mesma branch, a pedido do usuário)
**Pedido:** ao andar e correr a personagem parece "andar e flutuar sobre o chão". O usuário decidiu **manter as velocidades de movimento** (Caminhar 5,1 / Correr 9,0 un/s) e fazer a passada acompanhar o chão, com movimento maior na corrida.

**Diagnóstico (medido no navegador, avatar real, `diagnostics`):** o pé de apoio andava junto com o corpo: ~85% da velocidade (4,3 m/s a 5,1 un/s; 7,6 m/s a 9 un/s). Os clipes `Walk`/`Run` empurram o pé para trás a só ~0,5 a 1 m/s; a 5,1 un/s o corpo anda 5× mais rápido que a passada, daí o "patinar". O comprimento da perna é 0,82 m, então não dá para travar o pé em velocidades humanas ilimitadas.

**Decisão:**
1. **Cadência casada** (`locomotion.js`): o `playbackRate` agora é o necessário para que uma fase de apoio cubra no máximo `2 × strideReach` (0,46 / 0,50 / 0,52 m de alcance à frente e atrás) de chão, limitado por `rateCap` (2,0 / 2,2 / 2,4). A velocidades baixas dá a cadência natural (a 1 un/s, passo de ~0,75 m); a 5,1 un/s o `Walk` roda a 2,0× (andar rápido).
2. **Pé plantado no chão** (`stride-feet.js`, IK dos dois pés): no apoio o pé fica fixo no mundo, plantado `min(alcance, v·T_apoio/2)` à frente do corpo (centrado no corpo na metade do apoio); no balanço ele vai do último ponto para onde o corpo estará no próximo apoio (com a elevação que o clipe dá). Passada do pé além do alcance atrás do corpo: o pé arrasta no chão (um escorregão pequeno, e só no fim do apoio) em vez de ficar esticado no ar. Usa o mesmo `solveLeg` do `FootIK`/`TurnSteps`; só vale para `Walk`/`Run`/`Sprint` com velocidade > 0,1; o `FootIK` comum desliga enquanto ele atua.
3. Não mexe na escolha do clipe nem nas velocidades. `?stride=off` (só em dev) liga o ritmo antigo, para comparar.

**Alternativas:** reduzir as velocidades (rejeitado pelo usuário); só esticar passada sem IK (não trava o pé); trocar `Walk` por `Run` conforme a velocidade (quebraria o modelo "caminhar/correr" e os testes de `selectClip`).

**Resultado:** deslize médio do pé de apoio, medido em quadros de contato a 60 FPS simulados (antes → depois, m/s): 5,1 un/s 4,3 → 0,27; 9 un/s (Run) 7,6 → 0,87; 18 un/s (3,5×) 16,1 → 1,8; 1 un/s 0,88 → 0,06. Ou seja, de ~85% da velocidade para ~5 a 10%. Testes: `tests/stride-feet.test.js` (pé de apoio escorrega < 20% da velocidade em Walk 1 e 2 e Run 2,5; handoff e `reset`), `approved-character.test.js` (cadência, limites e a regra do alcance). **Não verificado:** como a corrida em alta velocidade parece num celular real; as pernas ficam mais abertas e a cadência sobe (2,0× / 2,2×), então se parecer "robótico" ajustar `rateCap` e `strideReach` em `locomotion.js`.

## Notas posteriores
*(append-only)*
