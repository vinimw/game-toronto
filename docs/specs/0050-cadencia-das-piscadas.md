# 0050 · Cadência das piscadas automáticas

- **Status:** implementada
- **Data:** 2026-12-11
- **Área:** personagem
- **Depende de:** 0049 (piscada natural da personagem)
- **Afeta:** intervalo inicial e repetição automática das piscadas
- **Specs lidas antes de começar:** 0049

## Decisão

Sortear o intervalo entre o início de piscadas regulares de 3,4 a 5,0 segundos, com média de 4,2 segundos. Usar a mesma distribuição para a primeira piscada. Preservar o movimento aprovado e a piscada dupla ocasional.

## Alternativas

- Usar um intervalo fixo. Tornaria a repetição perceptível.
- Usar intervalos muito amplos. Produziria pausas longas ou piscadas muito próximas com mais frequência.

## Resultado

A primeira piscada e as regulares seguintes usam a janela de 3,4 a 5,0 s. A duração da animação é descontada da espera para que a cadência seja medida do início de uma piscada ao início da próxima. O fechamento, a reabertura e a possibilidade de uma piscada dupla continuam com o comportamento da spec 0049.

O teste com amostras controladas verificou intervalos de 3,6, 4,2 e 4,8 s. No Chrome, a partir do reinício da cadência automática, foram observados 3,80, 4,23, 4,90 e 4,45 s sem erros de execução.
