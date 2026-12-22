# 0095 · Ravinas com mata (Cedarvale) e o mapa ao norte da Eglinton Ave W

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, performance
- **Depende de:** 0018 (árvores de mata impostoras abaixo do High), 0077 (`MIDTOWN_BOXES`), 0080 (faixa da Eglinton West), 0089 (arquivos de preenchimento mesclados por baixo, `PLAY_BOXES`, `west_keep`)
- **Afeta:** `src/corridor-woods.js` (novo), `src/toronto-corridor.js` (árvores e chão das matas), `tools/fetch_toronto_north_west.py` (novo), `tools/data/toronto-north-west*.gz` (novos), `tools/import_toronto_city.py` (`north_west_keep`), `tools/select_street_shops.py` (janela da Eglinton Ave W), `tools/data/street-shops.json`, `src/street-shops.js`, `public/assets/landmarks/shop-*` (35 novos), `public/data/toronto-landmarks.json`, `tools/toronto_corridor.py` (`NORTH_WEST_BOX`, `PLAY_BOXES`, travessias −91000), `public/data/toronto-city.osm.json`, `toronto-overview.json`, `toronto-skyline.json`, `public/data/toronto-context/*`, `tests/corridor-woods.test.js`; rev. 1: `tools/toronto_corridor.py` (`straighten_streets`), `src/toronto-street-art.js` (`UNIFORM_LANES`), `tests/eglinton-straight.test.js`; rev. 2: `src/street-tidy.js` (novo), `src/toronto-corridor.js`, `src/toronto-ground.js` (`addPlinth`), `tools/select_street_shops.py` (janela da Eglinton inteira), `tools/toronto_corridor.py` (`EGLINTON_NORTH_BOX`), `public/assets/landmarks/shop-*`, `tests/street-tidy.test.js`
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

### Revisão 1 · Eglinton Ave W reta, sem ondas
O dono mandou um vídeo correndo pela Eglinton W: meio-fio e faixa amarela ondulando a cada quadra. Duas causas:
- **Geometria:** os nós da Eglinton no OSM saem até 1,5 m da reta entre Bathurst St e Yonge St (cada quadra é uma via desenhada à mão). `straighten_streets` (importador, antes das edições da Midtown) ajusta uma reta por mínimos quadrados aos nós da via de mão dupla entre x 3000 e 5371 e leva para ela tudo o que é rua ao longo dela até 22 m (calçadas, ciclovias, travessias, semáforos, o começo das transversais), com transição suave até 40 m de lado e 150 m nas pontas. Contornos (prédios, lazer, amenidades, uso do solo) e os pontos mapeados dentro deles não se movem. 998 nós, no máximo 1,48 m.
- **Pintura:** o OSM conta as faixas de conversão de cada quadra (1+2, 2+3, 2+2), e cada mudança deslocava a faixa amarela num S de 30 m. `UNIFORM_LANES` pinta a Eglinton Ave W com 2+2 em toda a extensão.
Fica para depois: o mesmo nas outras avenidas do mapa (mesma ferramenta, mais nomes nas duas listas).

### Revisão 2 · A Eglinton Ave W como avenida "pronta" (modelo para o resto do mapa)
O dono percorreu a Eglinton inteira e pediu, nela toda (de Dufferin à Yonge), e depois no mapa todo usando-a como modelo (card no Kanban):
- **Nada na pista, na ciclovia, na faixa de pedestre nem no meio da calçada** (`src/street-tidy.js`, `TIDY_STREETS`): lixeiras, caixas de correio, bancos, paraciclos, postes de luz e de semáforo que caem num desses lugares vão para a faixa de mobiliário da calçada (0,45 m da borda do lado da rua), deslizando até 6 m ao longo dela para ficar a 2,6 m de uma travessia (1,2 m para o poste do semáforo); se não houver lugar, primeiro o lado dos prédios, depois ficam de fora. Vale a 30 m do eixo da avenida.
- **Calçada mais larga:** as calçadas da avenida têm no mínimo 3,2 m (eram 1,6 m), para caber poste e pedestre: 1,4 m livres no meio e as faixas de borda.
- **Todas as lojas no estilo da Forest Hill Village:** `select_street_shops.py` ganha a janela da Eglinton inteira (x 1990 a 5371, a até 30 m da avenida), sem limite de prédios e até 6 lojas por prédio; vence as janelas antigas, e os prédios que já são landmark (Sake Bar Kushi, EC Toronto…) ficam fora. 66 prédios novos (219 no total), contando clínicas, escritórios e serviços de saúde com frente para a Eglinton (um dentista tinha ficado com a fachada antiga; ateliês `craft` ficam fora porque dividiam fachadas estreitas e sobrepunham placas); 15 prédios já escolhidos ganham as placas desses serviços.
- **Parede vazando:** o rodapé (`addPlinth`) decidia o lado de fora de cada face pelo centroide; nas paredes internas de um prédio em L ou U o rodapé saía virado para dentro e a parede parecia aberta. Agora o lado vem da orientação do contorno, como nas paredes. Vale para o mapa todo (correção de bug).
- **Faixa em branco no mapa:** a coluna ao norte da Eglinton entre Avenue Rd e Oriole Pkwy (x 4800–5000) era só cenário; `EGLINTON_NORTH_BOX` a torna jogável.
Fica para o card do Kanban: as mesmas regras nas outras ruas (mais nomes em `STRAIGHT_STREETS`, `UNIFORM_LANES`, `TIDY_STREETS` e mais janelas de lojas).

## Alternativas consideradas
- Plantar a mata no gerador de landmark de parque (0085): descartado; aquilo é para um parque por vez, e as ravinas cortam dezenas de setores.
- Árvores sorteadas por mata (semente por `osmId`): descartado; as matas vêm recortadas por setor e a costura apareceria na borda.
- Ampliar só uma faixa ao longo da Eglinton: descartado; o vazio era o bairro inteiro ao norte (Forest Hill North, Allen Rd), e a faixa deixaria outra borda logo atrás.
- Rev. 1: suavizar só a pintura (sem mexer nos nós): descartado; o meio-fio e as calçadas continuariam tortos.
- Rev. 1: alinhar a reta no runtime: descartado; ruas, calçadas, travessias, navegação e minimapa leem a mesma geometria do arquivo, então a correção fica num só lugar (o importador).
- Rev. 2: aplicar as regras de mobiliário no mapa todo já nesta PR: descartado a pedido do dono (primeiro a Eglinton, o resto num card).
- Rev. 2: apagar todo mobiliário mal posto: descartado; o mapeado no OSM existe de verdade, então é movido para o lugar certo mais próximo.

## Impactos e riscos
- Performance: um setor só de mata tem até ~400 árvores no High (modelos do pack, instanciados) e ~330 impostoras no Balanced (4 triângulos cada). Os setores de ravina são poucos e estreitos.
- A mata muda a aparência de setores já aprovados que têm `natural=wood` (Nordheimer Ravine, Beltline, Cedarvale). É a correção pedida; nenhuma geometria aprovada muda.
- Tamanho: mais setores com arquivo de contexto preenchido.

## Validação
`npm test`; capturas no jogo antes e depois na Bathurst St sobre a Cedarvale Ravine e na Eglinton Ave W a oeste da Sake Bar Kushi. Links de teste: `?spawn=3518,-4259,180` (Bathurst St na Cedarvale Ravine), `?spawn=4524,-5809,-90` (Eglinton Ave W, olhando para oeste), `?spawn=4300,-5745,-75` (Eglinton Ave W e as lojas novas), `?spawn=4474,-5793,-105` (rev. 1: a Eglinton reta, olhando para oeste).

## Resultado
A Cedarvale Ravine (e as outras matas dos setores jogáveis) tem copa e chão de mata; a Eglinton Ave W continua para oeste da Sake Bar Kushi até Dufferin, com o bairro ao norte até 43.7135 N. Setores jogáveis: 950 (eram 882), 1 162 setores no total (eram 1 116); `public/data/toronto-context` passou de 31,9 MB para 34,1 MB. Lojas: 153 prédios com o estilo da 0088 (eram 118), +7,5 MB de modelos (near; far é só a massa). O importador reproduz exatamente os arquivos da main sem as mudanças desta spec (checado antes de aplicar), e os setores aprovados da faixa Eglinton West (0080) só ganharam o que estava fora das caixas antigas. `npm test`: 515 testes de JS e 14 do importador passando. Rev. 1: a Eglinton Ave W fica a menos de 15 cm da reta (teste), landmarks e lojas sem mudança.

## Notas posteriores
*(append-only)*
- 2026-12-21: a spec 0098 completa as lojas da janela da Eglinton Ave W (esquinas, prédios comerciais sem nome, até 12 lojas e 6 andares).
- 2026-12-21: a spec 0096 estende o modelo da Eglinton W (reta, 2+2, mobiliário, calçadas, lojas) à Eglinton Ave E até a Bayview e põe carros na Eglinton inteira.
- 2026-12-21: a [spec 0099](0099-st-clair-e-streetcar-com-embarque.md) aplica as regras de avenida pronta às duas pistas de mão única da St Clair.
