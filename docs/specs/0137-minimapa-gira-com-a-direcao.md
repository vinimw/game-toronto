# 0137 · Minimapa gira com a direção da câmera

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-24
- **Área:** ui, performance
- **Depende de:** 0018, 0084, 0108, 0130
- **Afeta:** 0084 (o minimapa deixa de ser orientado ao norte), 0130; `src/local-map.js`, `src/main.js` (`updateMinimap`)
- **Specs lidas antes de começar:** 0018, 0084, 0108, 0130

## Contexto
Andando para a frente na direção sul, a seta do minimapa apontava para baixo, e parecia que a personagem ia no sentido contrário. O dono pediu que o mapa gire para que a frente fique sempre para cima.

## Decisão
1. **O minimapa gira com a câmera.** O que está à frente na tela fica no topo do minimapa. Andando para a frente, a seta aponta para cima. Se a câmera mostra a personagem de lado ou de frente, a seta mostra isso.
2. **Norte:** a agulha do selo "N", no canto, gira e continua apontando o norte real.
3. **Destino fora do minimapa:** o anel azul fica na borda na direção real do destino, sem ficar atrás dos selos "N" e "M". Antes, cada eixo era limitado em separado e a direção saía torta.
4. **O mapa grande (M) continua com o norte para cima**, para ler nomes de ruas e arrastar.
5. **Desenho:** a parte parada do mapa é pintada uma vez a cada 40 m, num quadrado maior que o minimapa, e só é girada e deslocada. Antes, era repintada a cada 0,5 m andado. Com isso o minimapa atualiza até 30 vezes por segundo, em vez de 8, para o giro ficar suave.

## Alternativas consideradas
- Girar pela direção do corpo: a seta ficaria sempre para cima, mas o mapa daria meia-volta quando ela andasse para a câmera, sem a tela girar.
- Girar o canvas por CSS: os selos e ícones ficariam tortos e os cantos vazios.
- Redesenhar o mapa inteiro a cada giro: custo alto por quadro.

## Impactos e riscos
O minimapa só aparece no computador (0084); o celular não muda. O mapa grande usa o mesmo código de base, sem mudança de resultado.

## Resultado
`tests/minimap-heading.test.js` cobre seta, agulha, destino e reaproveitamento do desenho. Conferido no Chromium em Mount Pleasant Rd, no ponto do pedido, olhando para as quatro direções, girando só a câmera e andando. A fluidez em GPU real fica para a validação do dono.

## Notas posteriores
*(append-only)*
