# 0031 · Apoio simples no ritmo do gesto

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, rig
- **Depende de:** 0027, 0029 e 0030
- **Afeta:** forma da mão durante o apoio e cadência da retirada
- **Specs consultadas:** 0027, 0029 e 0030

## Decisão

Usar uma abertura discreta dos dedos durante o apoio. A pose usa os mesmos ossos da spec 0029 e varia com o peso do apoio. Retirar a busca de ângulo individual pelo terreno. A posição do braço ainda é ajustada pela folga medida em pontos da mão, considerando a pequena abertura.

Apoiar e soltar a mão com o mesmo progresso de todo o gesto. A retirada começa em 80% e termina quando a personagem se acomoda. A inclinação de apoio do tronco acompanha essa mesma curva. Os tempos gerais de 1,65 s para sentar e 1,35 s para levantar continuam sendo usados.

## Alternativa considerada

Continuar ajustando cada dedo em função da altura do terreno adicionava mudanças abruptas de forma. Uma pose leve e previsível preserva melhor a silhueta da mão, enquanto o pulso responde pela orientação da palma.

## Validação e limites

O teste cobre a retirada contínua durante o trecho final. A validação no Chromium mede a folga e a orientação da palma em piso inclinado, com gravação de perto. A altura do apoio continua sendo uma aproximação por amostras da malha.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0032](0032-pernas-restauradas-e-giro-da-mao.md) restaura os perfis anteriores do quadril e do tronco e restringe o giro ao braço de apoio.
