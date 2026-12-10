# 0026 · Trajetória do cotovelo no apoio

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem
- **Depende de:** 0022, 0023, 0024 e 0025
- **Afeta:** braço de apoio na descida e na subida, inclinação temporária do tronco
- **Specs consultadas:** 0023 e 0025

## Decisão

Definir o plano de flexão do cotovelo do braço de apoio em relação ao corpo. Aplicar as rotações gradualmente quando a mão sai da calça, em vez de combinar duas direções que podem se cancelar e inverter a posição do cotovelo. Diminuir a inclinação lateral e posicionar o apoio ligeiramente mais para fora para permitir a extensão do braço. A pose final das duas mãos continua a se ajustar à superfície da roupa.

Atualizar a transformação de bind do tecido antes de amostrar a roupa, inclusive quando a animação avança fora do laço de renderização.

## Alternativa considerada

Interpolar os ângulos dos dois planos corrigiu alguns trechos, mas ainda apresentou inversões quando os planos se opunham. Um único plano de apoio elimina essa ambiguidade durante o alcance.

## Validação

Medição por quadro com o GLB real em plano e em duas inclinações. Nos quadros de apoio pleno, a flexão máxima do cotovelo passou de 96 para 77 graus considerando os três pisos. Os testes também verificam posição abaixo do ombro, flexão inferior a 90 graus durante o contato, folga da mão e repouso sobre a calça.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0027](0027-apoio-com-a-palma-no-piso.md) acrescenta orientação da palma e distribui a rotação do apoio entre antebraço e pulso.
