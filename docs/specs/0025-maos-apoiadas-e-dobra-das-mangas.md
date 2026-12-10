# 0025 · Mãos apoiadas e dobra das mangas

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0022, 0023 e 0024
- **Afeta:** apoio das mãos na calça, posição do cotovelo e rotação do braço
- **Specs consultadas:** 0023 e 0024

## Contexto

A folga fixa afastava as mãos da roupa e o cotovelo abria durante a transferência de peso, produzindo uma dobra abrupta na manga.

## Decisão

Usar 107 vértices da superfície da calça, amostrados na malha deformada pelos ossos. Para cada mão, orientar a palma para baixo ao final do gesto e ajustar a altura do pulso em função dessa superfície. A amostragem usa uma célula de 0,024 × 0,022 no espaço do modelo, vértices com pelo menos 90% de influência da coxa e canela do mesmo lado e o ponto frontal de cada célula. A fonte é character_deformacao.glb com SHA-256 84d0cb7cb81a3465542edb7d8e2c8e17e5500f398a622600d961b32c608ed0e1.

Manter o cotovelo próximo ao corpo e alinhar parte da rotação da manga com o plano natural de flexão do braço, inferido da pose de bind. Afastar ligeiramente o ponto de apoio no chão para que o braço possa se estender durante a transferência de peso.

## Alternativas consideradas

Uma altura arbitrária repetiria o problema de folga na pose sentada. Testar colisão contra cada triângulo da malha animada exigiria mais processamento. A amostragem restrita à calça acompanha a pose e preserva o GLB aprovado.

## Limites

O contato usa amostras da roupa e da mão. O asset tem um osso por mão e os dedos não se articulam individualmente.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0026](0026-trajetoria-do-cotovelo-no-apoio.md) refina o alcance até o chão e mantém o repouso das mãos na calça.
