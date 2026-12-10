# 0021 · Apoio da mão ao sentar no chão

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0020
- **Afeta:** pose da coluna e do braço direito durante a descida e o início da subida
- **Specs consultadas:** 0020

## Decisão

Durante a descida, transferir parte do peso para o lado direito e estender a mão até um ponto fixo ao lado do quadril. Usar IK de dois segmentos no braço e orientar a mão pela inclinação amostrada nesse ponto. Inverter a sequência na subida para que a personagem comece a se erguer antes de soltar o apoio. A mão esquerda fica próxima do joelho.

Reutilizar o rig e a amostragem de terreno existentes permite manter a posição da personagem e adaptar o gesto a pisos inclinados. O solver limita a extensão do braço para preservar suas proporções em desníveis maiores.

## Alternativas consideradas

- Um clipe fixo facilitaria dirigir a animação, mas exigiria correção de contato em cada inclinação e mudança no asset aprovado.
- Uma pose estática com as duas mãos sobre os joelhos manteria a pose anterior sem a transferência de peso solicitada.

## Validação

Teste automatizado de contato no plano inclinado, permanência do ponto de apoio no início da subida e restauração da pose. A posição usada é do osso do pulso, com folga calibrada para a mão da personagem. O contato é visual e usa a altura do piso, sem física de dedos ou detecção lateral de obstáculos.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0022](0022-sentar-com-transferencia-de-peso.md) substitui o apoio contínuo por uma transferência breve de peso durante a descida e a subida.
