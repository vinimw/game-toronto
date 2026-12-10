# 0035 · Sentar e levantar com a mesma trajetória

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0025, 0032, 0033 e 0034
- **Afeta:** reprodução e cadência de sentar e levantar
- **Specs consultadas:** 0033 e 0034

## Decisão

Amostrar a levantada aprovada usando o terreno sob os pés e a mão no lugar em que a personagem vai sentar. Reproduzir as poses amostradas no sentido inverso para sentar e no sentido original para levantar. Os dois sentidos usam o mesmo relógio e a mesma interpolação. Uma mudança de comando durante a animação apenas inverte o avanço da reprodução.

Calcular as poses em pequenos lotes por quadro para evitar concentrar a preparação em um único quadro. Esperar a pose de repouso antes de amostrar, quando a ação começa logo após a locomoção ou um aceno. Não persistir o clipe entre locais, pois ele depende do terreno.

A animação principal do corpo, das mãos e dos dedos é comum aos dois sentidos. As molas de cabelo e acessórios continuam reagindo em tempo real, de forma independente.

## Alternativa considerada

Ajustar curvas independentes para a descida e a subida poderia aproximar as cadências. Os resultados ainda divergiriam porque o braço e o pulso têm correções que dependem do quadro anterior.

## Validação

No Chromium com o GLB aprovado, 106 poses e 11 ossos foram comparados em três inclinações. As poses intermediárias coincidiram no sentido inverso. A gravação em High Park registrou o mesmo número de quadros de apoio nos dois sentidos. O gesto foi acionado também por toque emulado.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0036](0036-tronco-mais-ereto-no-apoio.md) reduz a inclinação lateral e preserva a trajetória compartilhada.
