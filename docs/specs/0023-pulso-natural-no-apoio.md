# 0023 · Pulso natural durante o apoio

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0022
- **Afeta:** trajetória do braço direito e flexão do pulso durante o gesto de sentar
- **Specs consultadas:** 0021 e 0022

## Decisão

Solucionar o braço inteiro com um único alvo de pulso. O alvo faz um arco pelo lado externo do joelho e estabiliza perto do piso durante a transferência de peso. A posição do cotovelo também se aproxima gradualmente da posição de apoio.

Aplicar apenas uma flexão local limitada perto do contato. Os eixos são derivados da distribuição dos vértices da mão ligados ao osso Hand.R no espaço de bind do modelo fornecido. Preservar a rotação do pulso produzida pelo rig durante a extensão e a retirada. Isso evita impor à mão um referencial global arbitrário ou fazê-la torcer para alinhar dois eixos ao terreno.

## Alternativas consideradas

A orientação completa pela normal do piso deixava toda a rotação a cargo do pulso. Uma projeção livre da direção dos dedos sobre o piso apresentou descontinuidade no teste quando a direção se aproximou da vertical. A flexão por um eixo local contínuo preserva o rig existente.

## Validação

A regressão mede a flexão e o maior passo angular quadro a quadro durante descida e subida, com piso inclinado. O diagnóstico de contato mede o osso do pulso. O modelo tem a mão inteira em um único osso, portanto a animação continua uma aproximação mesmo quando a posição do pulso coincide com o alvo.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0024](0024-folga-das-maos-ao-sentar.md) acrescenta amostras da mão para corrigir a altura do apoio e afasta as mãos da roupa na pose sentada.
