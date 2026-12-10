# 0022 · Sentar com transferência de peso

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0020 e 0021
- **Afeta:** sequência de sentar e levantar no rig da personagem
- **Specs consultadas:** 0020 e 0021

## Contexto

A pose anterior conservava uma inclinação lateral pronunciada e mantinha o peso sobre a mão mesmo após a personagem sentar.

## Decisão

Dividir o gesto em flexão dos joelhos com os pés inicialmente plantados, descida do quadril com apoio da mão direita e estabilização com o tronco ereto. Reposicionar um pé de cada vez conforme o quadril baixa. Reduzir a inclinação da cabeça durante a transferência de peso e soltar o apoio quando a personagem se acomoda. Na subida, a mão volta a apoiar antes de o quadril se erguer.

A sequência de 1,65 s para sentar e 1,35 s para levantar usa IK e curvas de pose no esqueleto existente. A posição lógica permanece fixa até a personagem terminar de levantar. É uma aproximação por poses, com altura do terreno amostrada sob o apoio e sem simulação de peso ou dedos.

## Alternativa considerada

Um clipe capturado permitiria reproduzir mais detalhes, mas dependeria de um novo asset compatível e ainda precisaria adaptar os contatos à inclinação do terreno.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0023](0023-pulso-natural-no-apoio.md) substitui a orientação global da mão por flexão local e unifica a trajetória do braço.
