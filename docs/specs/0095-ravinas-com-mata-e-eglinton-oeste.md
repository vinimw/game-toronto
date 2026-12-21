# 0095 · Ravinas com mata (Cedarvale) e o mapa ao norte da Eglinton Ave W

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, performance
- **Depende de:** 0018 (árvores de mata impostoras abaixo do High), 0077 (`MIDTOWN_BOXES`), 0080 (faixa da Eglinton West), 0089 (arquivos de preenchimento mesclados por baixo, `PLAY_BOXES`, `west_keep`)
- **Afeta:** `src/corridor-woods.js` (novo), `src/toronto-corridor.js` (árvores e chão das matas), `tools/fetch_toronto_north_west.py` (novo), `tools/data/toronto-north-west*.gz` (novos), `tools/import_toronto_city.py` (`north_west_keep`), `tools/select_street_shops.py` (janela da Eglinton Ave W), `tools/data/street-shops.json`, `src/street-shops.js`, `public/assets/landmarks/shop-*` (35 novos), `public/data/toronto-landmarks.json`, `tools/toronto_corridor.py` (`NORTH_WEST_BOX`, `PLAY_BOXES`, travessias −91000), `public/data/toronto-city.osm.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*`, `tests/corridor-woods.test.js`
- **Specs lidas antes de começar:** INDEX, 0018, 0077, 0080, 0085, 0089

## Contexto
O dono mandou dois prints em que "o mapa parecia acabar":
1. Na Bathurst St logo ao norte da St Clair (3518 m E, 4259 m N): encostas verdes peladas dos dois lados. É a Cedarvale Ravine, que o OSM mapeia como `natural=wood`, mas os setores jogáveis desenhavam toda mata como gramado e só punham as árvores de rua da prefeitura. O mesmo valia para as outras ravinas jogáveis (Nordheimer, Beltline, cerca de 1,3 km² de mata).
2. Na Eglinton Ave W a oeste da Sake Bar Kushi (4524 m E, 5809 m N): a avenida acabava num gramado. Os arquivos de OSM paravam em 43.7035 N a oeste da faixa Eglinton West (0080), e a Eglinton sobe para o norte desse limite a leste da Bathurst; tudo ao norte dela, de Dufferin até a caixa da Eglinton, nunca foi importado.

## Decisão
- **Mata nas ravinas (`src/corridor-woods.js`):** toda área `natural=wood` ou `landuse=forest` de um setor jogável ganha árvores ESTIMADAS (o OSM não mapeia árvore por árvore nas ravinas e o inventário da prefeitura só tem as de rua): uma por célula de uma grade alinhada ao mundo (10 m no High, 11 no Balanced, 15 no Low), com deslocamento fixo por célula. A grade é global, então a mata continua entre setores sem costura nem duplicata, e é igual a cada visita. Mistura de bordo, carvalho, olmo, bétula e algumas coníferas. Ficam 2,6 m fora das trilhas, 2 m fora das ruas e dos prédios; entram na mesma lista das árvores de rua (afinamento de 5 m, obstáculos de tronco). Abaixo do High são impostoras, como as matas da 0018. O chão das matas fica mais escuro e marrom que o gramado (sombra e folhas).
- **Mapa ao norte da Eglinton W (`fetch_toronto_north_west.py`):** novo arquivo de OSM e árvores de rua (43.7035–43.7135 N, −79.4400 a −79.4065: de Dufferin St até a caixa da Eglinton, até a borda norte do relevo). Mesclado por baixo de tudo (`north_west_keep`), só o que cai fora das caixas antigas, como na 0089 rev. 2. `NORTH_WEST_BOX` entra em `MIDTOWN_BOXES` e em `PLAY_BOXES` (toda a caixa vira jogável); travessias numeradas à parte (−91000), fora das caixas antigas, para não deslocar ids aprovados.
- **Lojas no estilo da Forest Hill Village (regra do dono):** `select_street_shops.py` ganha a janela "Eglinton Ave W, Bathurst St to Eglinton West" (x 3504–4470, z −5960 a −5630), só com prédios de frente para a Eglinton Ave W (até 3 lojas por prédio). Cobre também o trecho da Forest Hill que a 0089 deixou para depois. 35 prédios novos, os 118 da 0089 iguais.
- O inventário de árvores grafa algumas alas com zero à esquerda (`08`): o script pede as duas grafias.

## Alternativas consideradas
- Plantar a mata no gerador de landmark de parque (0085): descartado; aquilo é para um parque por vez, e as ravinas cortam dezenas de setores.
- Árvores sorteadas por mata (semente por `osmId`): descartado; as matas vêm recortadas por setor e a costura apareceria na borda.
- Ampliar só uma faixa ao longo da Eglinton: descartado; o vazio era o bairro inteiro ao norte (Forest Hill North, Allen Rd), e a faixa deixaria outra borda logo atrás.

## Impactos e riscos
- Performance: um setor só de mata tem até ~400 árvores no High (modelos do pack, instanciados) e ~330 impostoras no Balanced (4 triângulos cada). Os setores de ravina são poucos e estreitos.
- A mata muda a aparência de setores já aprovados que têm `natural=wood` (Nordheimer Ravine, Beltline, Cedarvale). É a correção pedida; nenhuma geometria aprovada muda.
- Tamanho: mais setores com arquivo de contexto preenchido.

## Validação
`npm test`; capturas no jogo antes e depois na Bathurst St sobre a Cedarvale Ravine e na Eglinton Ave W a oeste da Sake Bar Kushi. Links de teste: `?spawn=3518,-4259,180` (Bathurst St na Cedarvale Ravine), `?spawn=4524,-5809,-90` (Eglinton Ave W, olhando para oeste), `?spawn=4300,-5745,-75` (Eglinton Ave W e as lojas novas).

## Resultado
A Cedarvale Ravine (e as outras matas dos setores jogáveis) tem copa e chão de mata; a Eglinton Ave W continua para oeste da Sake Bar Kushi até Dufferin, com o bairro ao norte até 43.7135 N. Setores jogáveis: 950 (eram 882), 1 162 setores no total (eram 1 116); `public/data/toronto-context` passou de 31,9 MB para 34,1 MB. Lojas: 153 prédios com o estilo da 0088 (eram 118), +7,5 MB de modelos (near; far é só a massa). O importador reproduz exatamente os arquivos da main sem as mudanças desta spec (checado antes de aplicar), e os setores aprovados da faixa Eglinton West (0080) só ganharam o que estava fora das caixas antigas. `npm test`: 515 testes de JS e 14 do importador passando.

## Notas posteriores
*(append-only)*
