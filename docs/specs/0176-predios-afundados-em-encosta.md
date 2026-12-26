# 0176 · Prédios afundados em encosta

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** mapa, render
- **Depende de:** 0043, 0085, 0127
- **Afeta:** `src/toronto-buildings.js` (piso dos prédios com queda de mais de 4 m sob a pegada)
- **Specs lidas antes de começar:** 0043, 0085, 0127

## Contexto
O dono mostrou um prédio grande de tijolo no Exhibition Place (cerca de 3641 m L, 2261 m S) afundado: o gramado chega às janelas. A suposição inicial era que o piso ficava no ponto mais baixo do terreno. Não é: o código já põe o piso no ponto mais alto sob a pegada, com um embasamento até o mais baixo (spec 0011).

## Decisão
A causa é a exceção da spec 0043: com queda maior que 4 m sob a pegada, o piso vai para a mediana do terreno ao longo das paredes. Nesse prédio a queda de 9,6 m vem só da faixa junto ao lago, mas a mediana ficou 1,3 m abaixo do ponto mais alto e enterrou a parede alta. Agora `slopeBase` mantém o piso no ponto mais alto quando a mediana o enterraria até `BURIAL_LIMIT` (1,5 m); enterros maiores seguem a regra da 0043. Medido no mapa: dos 357 prédios com queda acima de 4 m, 110 passam a ficar no ponto mais alto; 247 mantêm a mediana.

## Alternativas consideradas
- Piso sempre no ponto mais alto — descartada: volta o embasamento alto sobre a rua que a 0043 resolveu (Convention Centre).
- Mediana com teto de 0,5 m de enterro — descartada: reabre a 0043 em encostas contínuas.
- Mexer no terreno — descartada: afeta o chão de toda a cidade.

## Impactos e riscos
Só prédios com queda de mais de 4 m e enterro até 1,5 m mudam: sobem até 1,5 m e ganham embasamento maior no lado baixo. Áreas sem queda acima de 4 m (Forest Hill Village, St. Clair, Bloor) não mudam. Casos com enterro acima de 1,5 m (247, muitos na escarpa de Davenport) seguem como antes e podem ser revistos à parte.

## Resultado
Prédio do Exhibition Place agora mostra as janelas e o embasamento em vez do gramado cobrindo a parede. Testes unitários de `slopeBase` em `tests/building-slope-burial.test.js`.

## Notas posteriores
*(append-only)*
