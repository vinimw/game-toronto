# 0191 · Carros ambiente sem meia-volta

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render
- **Depende de:** 0185
- **Afeta:** 0185 (muda o que o carro faz em beco sem saída e em bifurcação fechada), `src/ambient-roads.js`, `src/ambient-sim.js`
- **Specs lidas antes de começar:** 0185, 0096, 0138

## Contexto
Pedido do dono, com uma foto: os carros fazem meia-volta, e isso não deveria acontecer. Na foto, um carro atravessado na pista numa esquina.

## Decisão
1. **Causa.** Na 0185 o carro que chegava ao fim de um trecho sem saída (ou só com saídas vetadas) fazia um retorno de propósito (`turnAround`, uma curva em U na pista). Além disso, numa bifurcação fechada ele podia sair voltando para a rua de onde veio, e em trechos de poucos metros a curva de ligação virava um grampo.
2. **Nenhuma curva passa de 110°** ao sair de um trecho (`chooseNext` descarta quem voltaria): na esquina o carro segue em frente ou vira para uma rua permitida, respeitando a mão.
3. **Sem saída:** a pista simplesmente termina, o carro reduz, para e **some quando está fora da vista** (em qualquer distância), sem girar na frente dela. Ruas que seguem são preferidas às que acabam logo à frente.
4. **Curvas na faixa:** a curva de ligação usa o rumo real da pista na saída e alça de 0,4 da corda (um arco de 90°); `nextLeg` testa a curva e troca de rua quando ela teria um grampo (trechos de poucos metros).

## Alternativas consideradas
- Manter o retorno só longe da câmera: o carro ainda faria o giro quando o jogador voltasse a olhar; some-fora-de-vista é mais simples.
- Retorno suave em arco largo: exige espaço que as ruas estreitas não têm.

## Impactos e riscos
- Carros parados num beco visível ficam ali até saírem da vista; ruas sem saída recebem menos carros (peso 0,15) para isso quase não acontecer.
- O fluxo médio não muda.

## Resultado
- **Arquivos:** `src/ambient-roads.js` (`chooseNext` com limite de ângulo, `nextLeg`, curva), `src/ambient-sim.js`, `tests/ambient-traffic.test.js`.
- **Verificação:** três testes novos reprovam inversão de sentido: numa grade com becos, mão única e bifurcação fechada, e no mapa real (Bathurst e Sterling) por 4 minutos com várias sementes, nenhum carro inverte o rumo (>~110°) em 9 m de pista; toda curva do mapa real é suave e sai de uma rua sem voltar para ela.
- **Não medido:** FPS em celular.

## Notas posteriores
*(append-only)*
- 2026-12-27 · [0203](0203-semaforos-do-mapa-todo.md): os carros passam a parar, fazer fila e sair nos semáforos do mapa; carro preso mais de 45 s fora de sinal some.
