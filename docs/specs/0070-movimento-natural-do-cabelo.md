# 0070 · Movimento secundário do cabelo

Status: implementada

Depende de: 0014 e 0063 (malha e ossos do avatar aprovado).
Afeta: física secundária do cabelo durante animações e deslocamento.

Decisão: transportar as pontas simuladas junto com o deslocamento da raiz antes de resolver as molas. As molas continuam respondendo à cabeça e às viradas. A raiz das mechas tem pouca flexão e as pontas ganham liberdade progressiva. O cabelo deixa de receber o vento procedural usado nos acessórios.

Alternativas: remodelar e repesar o GLB teria impacto nas poses já aprovadas. Desligar as molas eliminaria a resposta secundária.

## Resultado

As três cadeias existentes preservam pesos e comprimentos. Os limites de flexão da raiz à ponta são 0,035, 0,065 e 0,10 rad. A compensação horizontal não muda o movimento relativo produzido pela cabeça nem a resposta à altura dos passos. A resolução dos colidentes e o reinício na troca de região são preservados.

O teste compara a deformação com e sem deslocamento horizontal e verifica a resposta da cabeça, os limites de flexão e o retorno à pose de repouso após a reinicialização.

O Chrome desktop percorreu o entorno da estação de High Park em caminhada, corrida, virada e retorno ao repouso. A gravação está em `artifacts/reviews/hair-motion/cabelo-andar-correr.webm`. Sem teste em celular físico.
