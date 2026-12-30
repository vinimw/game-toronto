# 0222 · Entrada da estação Osgoode: o portal sai da parede, a calçada chega à porta (e Queen's Park e Sheppard, com o mesmo defeito)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render
- **Depende de:** 0019 (estações do corredor V4), 0116 (portal de metrô), 0119 (porta encostada na parede, `indoor: 'strict'`)
- **Afeta:** `tools/toronto_corridor.py` (Osgoode e Queen's Park), `public/data/toronto-city.osm.json` (as duas estações), `src/ttc-entrances.js`, `src/job-points.js`, `src/job-routes.js`; `tests/osgoode-entrance.test.js`
- **Specs lidas antes de começar:** INDEX, 0019, 0116, 0119, 0183

## Contexto
O dono mandou um print da estação Osgoode (Four Seasons Centre, Queen St W) como "quebrada": a entrada ficava no canto interno de um prédio de tijolos, entrando na parede, com os dois letreiros cortados ("DE STATION") e sem calçada até a porta.

## Decisão
1. **Causa:** a porta do OSM está num recorte da parede do teatro. O `toRoad` da estação apontava para a rua mais próxima e ficou paralelo à parede, então o portal (a moldura "SUBWAY · OSGOODE STATION") abria de lado, dentro do tijolo. O Queen's Park (quiosque da College St) tinha o mesmo defeito, com a aura e a chegada dentro do prédio.
2. **Dados:** as portas principais de Osgoode e Queen's Park e a porta extra da Sheppard Avenue West passam pelo mesmo ajuste da 0119 (`indoor: 'strict'` + `wall_out`): o portal abre pela normal da parede e fica a mais de 2,15 m de qualquer parede. Um novo `snap` limita o ajuste à porta listada, para as escadas de rua não mudarem de lugar. O JSON foi ajustado com a mesma conta do importador (posição, `door`, `toRoad`, destino e `heading`), sem reimportar o mapa todo.
3. **Cena:** em qualquer porta em parede (`src/ttc-entrances.js`):
   - o círculo TTC vai para o lado da parede com mais espaço (antes ficava sempre do mesmo lado, e num canto interno sumia atrás da parede transversal);
   - se nenhuma calçada desenhada chega a 6 m da porta (o OSM só desenha calçadas e trilhas pavimentadas), uma faixa de concreto liga a porta à calçada mais próxima (até 30 m), desde que nenhum prédio fique no caminho.
4. **Ponto de entrega:** o ponto "Osgoode Station" andou 1 m para oeste (6352,4 → 6351,4), porque a auditoria da 0183 não aceita ponto a menos de 11 m de uma entrada e a entrada saiu 1,25 m da parede. `job-routes.js` regenerado (as rotas mudaram 3–4 m).

## Alternativas consideradas
- Reimportar o corredor inteiro: 2–8 min e risco de mexer em setores aprovados; o ajuste é de duas estações.
- Trocar o portal por uma estrutura própria no recorte: mais código para o mesmo resultado, e o portal da 0116 já existe.
- `wall_out` em todas as estações: mudaria portais que já estão certos.

## Impactos e riscos
- Só duas estações mudam de dados. A varredura de todas as portas principais e extras achou o Sheppard Avenue West (portal extra, quiosque de 16 m², paralelo à parede), corrigido da mesma forma, e dois casos limítrofes (Bloor–Yonge extra, Broadview) que ficaram de fora.
- A faixa de concreto só aparece onde não há calçada a 6 m; nas demais portas nada muda.

## Resultado
Osgoode e Queen's Park abrem para fora da parede, com a moldura e os letreiros inteiros; em Osgoode a faixa de concreto liga a porta à calçada da University Ave. Verificado no jogo (`?spawn=6344,176,-1.57` e `?spawn=6056,-862,1.57`) e em `tests/osgoode-entrance.test.js` (normal da parede, folga de 2,15 m, chegada a 2,4 m, `doorWalk`). Suíte inteira passa.

## Notas posteriores
*(append-only)*

- 0240: revisão do percurso da introdução corrige também a entrada principal Sheppard Centre: ajuste externo pela normal da parede, portal e chegada caminháveis, preservando as outras entradas.


## Nota posterior · 0248
[0248](0248-acesso-e-sinalizacao-dos-portais.md) habilita os três acessos mapeados de St Clair West, ajusta o afastamento dos dois adicionais e de quatro entradas adicionais de Sheppard–Yonge e reforça a indicação de interação do metrô. Portas OSM, chegada principal e regras da introdução são preservadas.
