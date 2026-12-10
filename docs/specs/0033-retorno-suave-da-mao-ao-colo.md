# 0033 · Retorno suave da mão ao colo

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0025, 0031 e 0032
- **Afeta:** retirada da mão direita do chão e chegada ao colo
- **Specs consultadas:** 0025, 0031, 0032

## Decisão

Usar a posição do último apoio como início de um arco de 0,67 s para a mão direita. Levantar o pulso primeiro para passar por cima do tecido, depois deslocar a mão para dentro e pousar na posição já calibrada na calça. Interpolar a orientação da mão e limitar as variações do plano do cotovelo e do giro do antebraço. Dissipar a abertura dos dedos e a correção de volume no começo da retirada.

O relógio do braço é separado apenas nesse trecho. O movimento do quadril, do tronco e das pernas segue o progresso original.

## Alternativa considerada

Filtrar as rotações depois de resolver toda a pose reduziu o tranco, mas deixou a mão atravessar a roupa em alguns quadros. A trajetória do pulso permite controlar a altura e verificar a folga no piso e no tecido.

## Validação e limites

Simulação a 60 Hz com o GLB aprovado em três pisos. No trecho medido, o maior passo de rotação da mão caiu de 120,7° para cerca de 5° por quadro. O maior avanço do pulso caiu de 9,6 cm para 5,1 cm por quadro. Quadril e pernas apresentaram as mesmas posições amostradas nos dois testes. A gravação confirma a chegada ao colo em uma trilha inclinada em High Park. O contato com a roupa usa a superfície amostrada do modelo.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0034](0034-levantada-com-apoio-no-ritmo.md) usa o mesmo arco no sentido inverso ao levantar e suaviza a retirada do apoio durante a subida.
