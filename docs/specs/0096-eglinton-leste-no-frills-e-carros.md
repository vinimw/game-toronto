# 0096 · Eglinton Ave E até a Bayview, No Frills, carros na Eglinton e setores sem travadas

- **Status:** implementada
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, performance
- **Depende de:** 0017 (trânsito de Bloor), 0072 (carros da Queens Quay), 0077 (`MIDTOWN_BOXES`), 0085 (Loblaws, modelo de supermercado), 0088 (estilo da Forest Hill Village), 0089 (arquivos mesclados por baixo, `PLAY_BOXES`), 0095 (Eglinton W como avenida-modelo: `straighten_streets`, `UNIFORM_LANES`, `TIDY_STREETS`, janela de lojas)
- **Afeta:** `tools/fetch_toronto_eglinton_east.py` (novo), `tools/data/toronto-eglinton-east*.gz` (novos), `tools/import_toronto_city.py` (`eglinton_east_keep`, `drives` no overview), `tools/toronto_corridor.py` (`EGLINTON_EAST_BOX`, travessias −92000, `STRAIGHT_STREETS`, landmark do No Frills), `tools/select_street_shops.py` (janela da Eglinton Ave E), `src/no-frills.js` e `tools/landmarks/no-frills.mjs` (novos), `src/toronto-landmarks.js`, `src/spawn-link.js`, `src/street-tidy.js`, `src/toronto-street-art.js` (`UNIFORM_LANES`, `at()`), `src/toronto-traffic.js` (`avenueTrafficPlan`), `src/toronto-scene.js`, `src/map-loader.js`, `src/toronto-corridor.js` (build em etapas), `src/toronto-batch.js`, `src/toronto-buildings.js`, `public/data/*` (inclusive `toronto-map-detail.json`), `public/data/toronto-context/*`, `public/assets/landmarks/` (No Frills, 12 lojas novas, redpath-roehampton), `tests/eglinton-east.test.js`, `tools/test_import_toronto_city.py`
- **Specs lidas antes de começar:** INDEX, 0017, 0072, 0085, 0088, 0089, 0095

## Contexto
Com a Eglinton W pronta (0095), o dono pediu, ainda na Eglinton como base do mapa:
1. Cuidado com o peso: andar e correr sem travadas, sem perder qualidade.
2. Carros passando pela avenida, não muitos, mas que se vejam.
3. No print, o mapa acabava logo a leste da Yonge & Eglinton: expandir e aplicar o modelo, e o No Frills deveria parecer com o que é.

## Decisão
- **Eglinton Ave E até a Bayview (`fetch_toronto_eglinton_east.py`):** novo arquivo de OSM e árvores de rua (43.7020–43.7135 N, −79.3895 a −79.3740), mesclado por baixo de tudo (`eglinton_east_keep`, só o que cai fora das caixas antigas). `EGLINTON_EAST_BOX` entra em `PLAY_BOXES` e `MIDTOWN_BOXES`; travessias numeradas à parte (−92000). O modelo da 0095 vale nela: reta (`STRAIGHT_STREETS`, x 5371 a 7300, 788 nós, no máximo 1,28 m), 2+2 faixas (`UNIFORM_LANES`), mobiliário arrumado e calçadas de 3,2 m (`TIDY_STREETS`) e lojas no estilo da Forest Hill Village (janela "Eglinton Ave E, Yonge St to Bayview Ave", 12 prédios; os outros são torres ou landmarks).
- **No Frills, 755 Mount Pleasant Rd (`no-frills-mount-pleasant`):** landmark próprio no contorno OSM 110480787, com a entrada no nó `entrance=main` (11961682097) da frente para a Mount Pleasant Rd. Estilo da Forest Hill Village em escala de supermercado: vitrines fundas recuadas 0,6 m com cartazes, vestíbulo recuado com portas de correr e carrinhos, faixa amarela grande com o nome em letras pretas (sem o logotipo da rede), marquise com borda amarela, frades amarelos e, no modelo near, o salão visto pelo vidro (caixas, hortifrúti, corredores de prateleiras). Tudo ESTIMADO a partir de conhecimento geral das lojas da rede; nenhuma foto usada.
- **Carros na Eglinton (`avenueTrafficPlan`):** o overview passa a levar as pistas de mão dupla da Eglinton W e E (`drives`, precisão total e tags). Ordenadas de oeste para leste e emendadas, viram quatro rotas (duas faixas por sentido, nas faixas pintadas, deslocamento suavizado em 30 m). 96 carros (48 no Low) espalhados ao longo das rotas desde o início (sem aquecimento), um a cada ~115 m por sentido; só os que estão a 420 m dela são desenhados e só os a 60 m são sólidos. O trânsito é criado na primeira vez que ela chega a 350 m da avenida e só anda enquanto ela está perto. Os carros param para ela, mantêm distância e não param em semáforo (ilustrativo, como na 0017).
- **Sem travadas ao correr:** o setor jogável era montado de uma vez (250–400 ms neste contêiner, que é mais lento que um Mac); agora é montado em etapas (plano, meio-fios, superfícies, mobiliário, chão, estações, prédios, casas, árvores) e devolve o quadro entre elas. Além disso: `at()` acha o trecho por busca binária (as rotas da avenida têm milhares de pontos), `Batch.add` guarda a cópia não indexada das formas compartilhadas e transforma os vértices sem objetos temporários, `trimNested` e as lojas de cada prédio testam a caixa antes do teste por amostragem. Mesmo resultado visual.

## Alternativas consideradas
- Aquecer o trânsito por simulação (como na Queens Quay): descartado; numa avenida de 5,5 km seriam minutos de simulação (1,7 s de travada).
- Carros só num raio em volta dela, criados e apagados na borda: descartado por ora; espalhar ao longo da avenida inteira custa 0,16 ms por passo para 96 carros.
- Montar os prédios em vários lotes por setor: descartado; mais lotes são mais chamadas de desenho e o corte de volumes duplicados (`trimNested`) precisa ver o setor inteiro.
- Desenhar o logotipo do No Frills: descartado (marca); o nome vai nas letras do jogo, como no Loblaws.

## Impactos e riscos
- Setores jogáveis: 1002 (eram 954), 1195 no total.
- Mudou um ponto de calçada usado pelo landmark redpath-roehampton (0,25 m, a reta da Eglinton E); o modelo foi regerado.
- Os carros cruzam as transversais sem parar.

## Validação
`npm test` (JS e importador) e capturas no jogo: o No Frills de frente pela Mount Pleasant Rd, carros nas duas mãos da Eglinton W. Links de teste: `?spawn=6046,-6160,105` (No Frills), `?spawn=6600,-6405,75` (Eglinton E a caminho da Bayview), `?spawn=4474,-5793,-105` (carros na Eglinton W).

## Resultado
A Eglinton Ave E é jogável e reta até a Bayview, com o mesmo acabamento da Eglinton W; o No Frills tem modelo próprio; 96 carros circulam pela Eglinton inteira. Setor mais pesado medido em Node: 250–340 ms, agora em 10 etapas de no máximo ~150 ms neste contêiner (a maior é a dos prédios). `npm test`: 526 testes de JS e 14 do importador passando. O detalhe do minimapa (`toronto-map-detail.json`, 988 setores) foi regerado: a main estava sem os setores da 0095.

## Notas posteriores
*(append-only)*
- 2026-12-21: a [spec 0099](0099-st-clair-e-streetcar-com-embarque.md) repete o modelo na St Clair, com carros próprios ao lado do streetcar.
- 2026-12-21: a spec 0098 completa as lojas da janela da Eglinton Ave E (esquinas, prédios comerciais sem nome, até 12 lojas e 6 andares).
- 2026-12-21: a spec 0101 separa o download da fila de construção dos setores e constrói primeiro o que ela alcança primeiro.
- 2026-12-21: a spec 0097 estende o mapa jogável ao norte (até 43.7215 N) com Sherwood Park, Mount Pleasant Rd e árvores de quintal.
- 2026-12-22: a [spec 0115](0115-carros-na-bloor.md) põe carros na Bloor inteira, com a mesma regra de desenhar só em volta dela.
- 2026-12-26: a [spec 0185](0185-carros-ambiente-em-quase-todas-as-ruas.md) põe carros ambiente nas demais ruas e deixa as da Eglinton só com os carros desta spec.
