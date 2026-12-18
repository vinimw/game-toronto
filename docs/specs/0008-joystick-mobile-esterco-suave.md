# 0008 · Esterço mais suave no joystick do mobile

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** controles, personagem, camera
- **Depende de:** 0001 (item 13: no mobile a componente horizontal do joystick governa o esterço e a magnitude a velocidade; continua valendo)
- **Afeta:** `src/third-person-rig.js` (`coupledRigSettings`, novo `steerResponse`), `tests/third-person-rig.test.js`, `docs/THIRD_PERSON_RIG.md`; teclado e diagonal W+A/D **não** mudam
- **Specs lidas antes de começar:** 0001, 0002, 0007 (só para confirmar que `controls.js` é compartilhado)

## Contexto
No mobile, ao virar o joystick a direção "vai muito" e fica difícil de controlar. Causa (código): o eixo horizontal do joystick vira velocidade angular direta, `turn = -steer · turnRate · dt`, com `turnRate = 2π/3` (120°/s) e resposta **linear**. O joystick tem 115 px, curso total de 38 px e zona morta de 4 px (`joystickAxes`), então 19 px de deslocamento (meio curso, um polegar que só encostou de lado) já gira 60°/s, e qualquer tremor do dedo vira giro.

## Decisão
Moldar só o eixo horizontal **dentro do rig**, sem mexer em `joystickAxes` (que também define a magnitude/velocidade) nem na geometria do joystick:

1. **Zona morta de esterço** `steerDeadZone = .1` (10% do curso lateral, ≈4 px além da zona morta do joystick): tremor do dedo e imprecisão ao andar reto não giram.
2. **Curva de potência** `steerCurve = 1.4` sobre o restante: `steerResponse(x) = sign(x)·((|x|-.1)/.9)^1.4`, chegando exatamente a 1 no curso total. Meio curso passa a girar a ~.32 do máximo (antes .5).
3. **Taxa máxima** `turnRate` de 2π/3 (120°/s) para **1,5 rad/s (~86°/s)**. Curva completa continua possível (360° em ~4,2 s), mas deixa de ser abrupta.

Resultado numérico (rad/s, atual → novo): 25% do curso 0,52 → 0,07; 50% 1,05 → 0,48; 75% 1,57 → 0,88; 100% 2,09 → 1,50. Em frame-rate (30/60/120 Hz) o arco continua idêntico, pois a curva depende só do eixo, não do `dt`.

Constantes nomeadas e expostas em `coupledRigSettings` (`turnRate`, `steerDeadZone`, `steerCurve`) para ajuste fino depois de testar no aparelho.

## Alternativas consideradas
- **Só baixar `turnRate`**: reduz o fundo de escala mas mantém a resposta linear, então o toque leve continua girando relativamente tanto e o tremor idem. Combinado com a curva fica mais preciso no centro sem perder a curva fechada.
- **Aumentar o raio do joystick / curso de 38 px**: muda o layout e o tamanho do alvo de toque (CSS mobile), e a spec do joystick não pede isso. Pode vir depois se a taxa não bastar.
- **Joystick flutuante** (aparece onde o dedo toca): troca de modelo de interação, fora de escopo.
- **Suavização temporal (rampa/aceleração angular)**: acrescenta atraso entre dedo e personagem, o que no mobile lê como input lento; a curva estática resolve o excesso sem latência.
- **Aplicar a curva em `joystickAxes`**: também reduziria a velocidade de andar (a magnitude depende dos mesmos eixos); descartado.

## Impactos e riscos
- Teclado (W/A/S/D, diagonal) usa o caminho `planar` e a taxa `keyboardTurnRate`: sem alteração.
- Quem testava curva rápida no mobile verá o giro mais lento. Os valores foram escolhidos a partir do código e dos testes, **não medidos em aparelho**; ajustar `coupledRigSettings` conforme o teste do usuário.
- `tools/review/camera-evaluation.mjs` usa 2π/3 como teto de velocidade da câmera: continua sendo cota superior válida.
- Teste existente `assert.equal(resumed.targetYaw,last.targetYaw)` comparava floats por igualdade exata e falhou por 1 ulp com a nova taxa; passou a `close(...)`.

## Resultado
`steerResponse` (puro, testado) aplicado em `ThirdPersonRig.step` no ramo de joystick; `coupledRigSettings` com `turnRate 1.5`, `steerDeadZone .1`, `steerCurve 1.4`. Testes novos: forma da curva (zona morta, monotonia, simetria, 1 em fundo de escala, meio curso < 0,4), taxa em 30/60/120 Hz para meio e fundo de curso, zona morta anda reto. `npm test` (216), build de Pages e `check-pages-dist` passam. **Verificação no navegador embutido** (viewport 375×812, eventos de ponteiro sintéticos no `#joystick`, 1 s de joystick segurado, giro medido pelo `headingRadians` do jogo): deslocamento moderado (18/−24 px) girou ~24°/s (antes ~55°/s); curso total lateral ~84°/s (antes 120°/s); 3 px laterais (dentro da zona morta) 0°/s. **Não verificado:** sensação em celular real (toque, polegar, Safari iOS).

## Notas posteriores
*(append-only)*

- [0071](0071-direcao-do-joystick-mobile.md) ajusta a caminhada para trás e o rumo durante a órbita touch.
