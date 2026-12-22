# 0087 · Linha de streetcar contínua entre St Clair West e St Clair

- **Status:** implementada
- **Data:** 2026-12-20
- **Área:** render, mapa-dados
- **Depende de:** 0086 (trilhos de streetcar: `src/streetcar.js`, leito e trilhos; esta spec acrescenta o portal e o trecho leste), 0077 e 0083 (áreas Midtown, `MIDTOWN_BOXES`, importação por arquivo extra)
- **Afeta:** `tools/fetch_toronto_stclair.py` (novo), `tools/data/toronto-stclair.osm-source.json.gz` (novo), `tools/import_toronto_city.py`, `tools/toronto_corridor.py` (`AXES`, `MIDTOWN_BOXES`), `public/data/toronto-city.osm.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*`, `src/streetcar.js` (`portals`), `src/toronto-corridor.js`, `tests/streetcar.test.js`, `tests/streetcar-line.test.js` (novo), `tests/toronto-expansion.test.js` (teto de tamanho)
- **Specs lidas antes de começar:** INDEX, 0086, 0077, 0083

## Contexto
O dono quer a linha do streetcar correta e completa entre a estação St Clair West e a estação St Clair (Yonge), porque vai colocar um streetcar andando nessa via. Pediu uma PR só para isso, com teste. Fora do escopo: o Loblaws e o prédio da estação St Clair West (PR 74).

## Diagnóstico
1. O dado do OSM vai de x≈3610 (laço de St Clair West) até x≈5780 (St Clair, Yonge). O jogo só tinha setores jogáveis até x≈4800; de lá até a estação não existia.
2. Entre x 3932 e x 4044 as vias são `tunnel=yes` (a estação subterrânea de St Clair West). O importador ignora túneis, então a linha tinha um buraco de ~110 m sem nenhuma marca de que ela entra no chão.

## Decisão
- **Trecho leste:** novo arquivo de OSM (`fetch_toronto_stclair.py`, caixa da St Clair de Spadina Rd a Yonge) mesclado *por baixo* dos arquivos antigos, só com vias a leste do limite antigo (`stclair_keep`), como o Chinatown (0083). `AXES` ganha `St. Clair Avenue (West|East)` até Yonge e `MIDTOWN_BOXES` ganha a caixa para o piso e os prédios do estilo Midtown. Resultado: 487 setores jogáveis (+11); a linha de superfície fica contínua de x 3610 a 5780.
- **Túnel:** não desenhamos o túnel. `portals()` (em `src/streetcar.js`) acha as pontas de trilho de superfície que terminam dentro do setor (não na borda, não em junção) e `buildCorridorSector` põe nelas uma boca de concreto (dois pilares, verga, vão escuro e muros de arrimo) com obstáculos sólidos, para a personagem não entrar no túnel que o jogo não tem.
- **Teste:** `tests/streetcar-line.test.js` lê os arquivos reais dos setores e exige: nenhuma falha na linha de superfície exceto o trecho subterrâneo (3932–4044), uma única falha de túnel, todos os setores da linha jogáveis e um portal em cada boca. `tests/streetcar.test.js` cobre `portals` isoladamente.

- **Limite do arquivo de cena:** o `toronto-city.osm.json` passou de 1 000 000 para 1 004 783 bytes (a lista de setores cresce com cada área); o teto em `tests/toronto-expansion.test.js` subiu para 1 100 000.

## Alternativas
- Desenhar o túnel com rampa e interior: descartado; o streetcar entra no portal e some, e o interior seria custo sem uso.
- Manter os trilhos do túnel no dado (`tunnel` flag) para o futuro streetcar atravessar: a decisão fica com a PR do streetcar, a boca já marca onde ele some.

## Validação
`npm test`; capturas aéreas e de chão nos dois portais (x 3932 e 4044), em x 4600, 5092 (Avenue Rd), 5450 e 5700 (Yonge).
Links de teste: `?spawn=3932,-3474,0`, `?spawn=4044,-3587,0`, `?spawn=5092,-3829,0`, `?spawn=5450,-3905,0`.

## Notas
A estação St Clair em si (x≈5743) fica sob o St Clair Centre; o trilho termina na rua ao lado. O leito e os trilhos do trecho novo usam o mesmo código da 0086.

## Notas posteriores
*(append-only)*
- 2026-12-21: a [spec 0099](0099-st-clair-e-streetcar-com-embarque.md) troca os portais simples por uma rampa com túnel e usa esta linha para o streetcar com embarque.
