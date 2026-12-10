# 0024 · Folga das mãos ao sentar

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0022 e 0023
- **Afeta:** contato da mão direita com o terreno e posição das mãos junto aos joelhos
- **Specs consultadas:** 0022 e 0023

## Decisão

Usar pontos extremos dos dedos, do polegar e da palma da mão direita no espaço de bind do GLB para medir folga no terreno. Após flexionar o pulso, resolver novamente o braço quando algum ponto estiver abaixo da margem. A correção atua na altura do alvo e mantém a âncora horizontal. Limitar a variação de flexão em função do tempo para suavizar a transição.

Quando a personagem se acomoda, direcionar as mãos para cima e para o lado externo dos joelhos, onde há espaço para o tecido e para os dedos. O alvo acompanha a pose do joelho.

## Alternativas consideradas

Elevar o pulso com uma altura fixa deixaria a mão flutuando em algumas poses e enterraria os dedos em outras. A colisão por triângulo da malha animada elevaria o custo de cada quadro. O conjunto de pontos da mão e a folga calibrada em torno da roupa são aproximações específicas deste modelo.

## Validação

Os testes verificam a folga da superfície representativa da mão durante o apoio em piso inclinado, a continuidade da flexão e a posição de repouso ao lado dos joelhos.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0025](0025-maos-apoiadas-e-dobra-das-mangas.md) substitui a folga junto aos joelhos por apoio na superfície amostrada da roupa.
