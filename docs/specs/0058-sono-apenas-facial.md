# 0058 · Sono apenas facial

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0049, 0055 e 0057
- **Afeta:** pose do gesto Sono e deformação específica da manga
- **Specs lidas antes de começar:** 0057

## Decisão

Manter o botão e a animação de olhos, sobrancelhas, boca e cabeça. Retirar do gesto o alcance do braço, os ajustes dos dedos e a correção específica para a manga.

## Alternativa

Reduzir a amplitude do braço manteria um movimento que o usuário pediu para retirar.

## Resultado

Sono mantém o ritmo de 3,28 s, o fechamento dos olhos, as sobrancelhas, a abertura da boca e a inclinação da cabeça. Os braços seguem o clipe de repouso durante o gesto. O teste compara ambos os braços com o clipe sem gesto durante 201 quadros e verifica que os dedos e a compensação de pulso ficam inativos.

## Notas posteriores

- [0059 · Pausa de olhos fechados no gesto Sono](0059-olhos-fechados-no-sono.md). Amplia o tempo de olhos fechados.
