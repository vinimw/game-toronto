# 0205 · Sem vãos entre pista, calçada e mureta

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render
- **Depende de:** 0018 (calçadas do inventário), 0043 (distrito da CN Tower: muretas e trincheiras), 0095 (avenidas acabadas)
- **Afeta:** `src/street-edges.js`, `src/toronto-corridor.js`, `tests/street-edges.test.js`, `tools/review/bremner-road.mjs`
- **Specs lidas antes de começar:** 0018, 0043, 0095, 0187

## Contexto
O dono mandou uma foto da Bremner Boulevard (6169 m L, -1329 m N, olhando para nordeste): entre a pista, a calçada e a mureta da direita havia vãos irregulares de grama e faixas cinza, e as peças da calçada não se encontravam na curva.

## Causa
O OSM desenha a pista e a calçada como duas linhas com nós próprios. Na Bremner a pista tem 14 nós na curva e a calçada, 3: o trecho reto da calçada se afastava do meio-fio em até 1 m (cunha de grama) ou entrava por baixo do asfalto (a calçada fica 1,2 m dentro da pista num ponto), e a quebra da calçada no nó central aparecia como degrau. A mureta (`barrier=retaining_wall`) também é uma linha própria e ficava de 0 a 3 m atrás da calçada, deixando uma faixa de grama de largura variável. Não é um bug só desse ponto: era assim em toda calçada mapeada à parte.

## Decisão
- Novo `src/street-edges.js` (funções puras):
  - `conformSidewalk`: a calçada (`footway=sidewalk`) que corre ao lado de uma rua ganha um vértice a cada 3 m perto dela e encosta no meio-fio (borda da pista + 0,17 m). Só mexe onde a calçada é paralela à rua (até 20°), a faixa livre é de até 0,8 m (mais que isso é canteiro de verdade) ou a sobreposição é de até 0,45 m, em trechos de pelo menos 3 vértices; as pontas do trecho se movem pela metade para não fazer degrau. Esquinas, travessias, pontas livres de rua e deslocamentos menores que 12 cm ficam como mapeados.
  - `wallStrips`: onde uma mureta fica atrás da calçada com até 3,2 m de grama no meio, essa faixa vira piso de concreto (camada de praças, sob as calçadas). Só no distrito da CN Tower, onde as muretas são desenhadas.
- Ligado em `corridorWorld`: roda antes de tudo que usa as calçadas (calçadas do inventário, recuo das fachadas, mobiliário, colisão), então tudo concorda com a nova posição.

## Alternativas consideradas
- Mover a mureta até a calçada: ela também corta o terreno (trincheira, 0043) a partir dos dados do importador, e o terreno é montado antes dos setores; mexer nela exigiria um segundo ajuste no importador.
- Fechar qualquer faixa de grama entre meio-fio e calçada: apagaria canteiros reais de ruas residenciais.
- Corrigir os pontos à mão no importador: resolve só este ponto.

## Impactos e riscos
O ajuste vale para todo o mapa: cerca de um terço das calçadas mapeadas se desloca, no máximo 0,8 m (o levantamento está em `tools/review/`). A pista, o traçado das ruas, o meio-fio e as muretas não mudam (o ônibus e os carros seguem iguais). A colisão das muretas não muda; a calçada continua alcançável a pé.

## Resultado
Aéreas e fotos do ponto antes e depois nas notas da PR. Validação do dono pendente.

## Notas posteriores
*(append-only)*
