# 0034 · Levantada com apoio no ritmo

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0027, 0032 e 0033
- **Afeta:** preparação da mão direita antes da subida e retirada do apoio
- **Specs consultadas:** 0031, 0032 e 0033

## Decisão

Ao levantar, percorrer ao contrário o arco entre colo e chão em 0,67 s. A mão começa a se mover logo que o botão é acionado. O quadril aguarda até que o braço esteja próximo do apoio e então avança à velocidade original. Usar um ponto de apoio cerca de 4 cm mais próximo na subida para manter o alcance sem alterar o quadril. Manter o apoio durante o começo da subida e fazer a mão deixar o piso em uma curva separada, com limite de rotação por quadro.

A trajetória aprovada das pernas, o avanço do quadril e o ritmo das pernas após a preparação permanecem iguais. A antecipação do braço adiciona cerca de 0,4 s quando o gesto começa na pose sentada completa.

## Alternativa considerada

Reduzir a velocidade global atrasaria também o movimento já aprovado das pernas e ainda deixaria o salto de orientação do pulso no ponto de transição entre os alvos.

## Validação

No modelo aprovado, amostrado a 60 Hz em três pisos, a maior distância do pulso entre quadros na subida caiu de 11,8 cm para 4,8 cm. O maior passo de rotação da mão caiu de 41,1° para 5,7°. O teste automatizado cobre a antecipação do braço e a taxa original do movimento das pernas após a preparação.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0035](0035-sentar-e-levantar-com-a-mesma-trajetoria.md) usa a levantada como clipe comum e inverte a reprodução para sentar.
