# 0028 · Volume do pulso durante o apoio

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, render
- **Depende de:** 0025, 0026 e 0027
- **Afeta:** deformação da malha do pulso direito quando a mão apoia no piso
- **Specs consultadas:** 0025 e 0027

## Decisão

Preservar a trajetória da palma no terreno e corrigir a malha no ponto em que o antebraço e a mão compartilham pesos. As duas transformações do esqueleto giram em torno do pulso. A mistura linear encurta a seção perpendicular ao eixo da dobra, então a correção recupera esse raio apenas nos vértices compartilhados pelos dois ossos.

A inspeção do GLB também encontrou vértices próximos à manga que seguem simultaneamente a mão e os ossos do quadril. Durante o apoio, uma máscara no espaço de bind reduz a influência cruzada entre manga e tecido. As duas correções evoluem junto com o peso do apoio, e usam a mesma deformação na renderização da sombra. O arquivo GLB original permanece intacto. O reposicionamento das mãos sobre a calça usa os mesmos alvos da versão anterior.

## Alternativa considerada

Reduzir a extensão do pulso voltaria a inclinar a palma. Recriar o rig com articulações nos dedos exigiria reexportar e revalidar as animações existentes.

## Validação e limites

Um teste verifica a compensação da compressão da seção do pulso e que vértices com um único osso permanecem fixos. A gravação no Chromium confere o funcionamento do shader e o alinhamento da mão com a trilha. Os dedos ainda compartilham um osso e se movem em conjunto.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0029](0029-articulacao-dos-dedos-no-apoio.md) acrescenta articulação dos dedos e do polegar à correção de volume existente.
