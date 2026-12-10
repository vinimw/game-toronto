# 0027 · Apoio com a palma no piso

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0023, 0024, 0025 e 0026
- **Afeta:** orientação do antebraço e da mão direita durante o apoio no terreno
- **Specs consultadas:** 0023, 0024 e 0026

## Decisão

Construir o plano de apoio a partir de duas direções amostradas no terreno e orientar a superfície palmar para o chão. Distribuir a rotação entre a pronação do antebraço e a extensão do pulso, com variação angular limitada pelo tempo do quadro. Manter o cotovelo no plano de flexão existente durante o alcance. Ajustar a posição do quadril e a inclinação temporária para que o braço alcance o piso com a mão deitada.

A busca de altura mantém os pontos amostrados da mão acima do chão e registra separadamente a altura de um ponto representativo da palma, o ângulo em relação à normal e a diferença horizontal do alvo. A pose sobre a calça continua usando o ajuste de repouso existente.

## Alternativa considerada

A flexão simples do pulso deixava a extremidade dos dedos perto do terreno, enquanto a palma continuava inclinada. Alinhar apenas o osso da mão deslocaria toda a rotação para o pulso.

## Validação e limites

No percurso testado em High Park, a palma ficou paralela ao piso durante o apoio na descida. O ponto central amostrado da palma ficou a cerca de 11 mm do piso, com margem mínima de cerca de 5 mm nos pontos extremos. Na subida, o alinhamento ocorre por menos quadros. O contato usa a malha existente, cujos dedos se movem juntos.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0028](0028-volume-do-pulso-no-apoio.md) corrige a deformação local da malha sem mudar o alvo da palma.
