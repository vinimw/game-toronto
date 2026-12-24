# 0131 · Woodbine Beach: a praia, o lago e o calçadão, como região própria ligada pela Linha 2

- **Status:** implementada (validação do dono e FPS em celular real pendentes)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render, transporte, ui, performance
- **Depende de:** 0015/0016 (regiões e portais), 0019 (metrô), 0077 (áreas remotas ligadas pelo metrô), 0111 e 0112 (mapa e tela de viagem do metrô), 0114 (Broadview), 0116 (portal em anel), 0122 (céu da cidade), 0126 (voltar ao lugar salvo)
- **Afeta:** `src/regions.js`, `src/scene-manager.js` (`travel` aceita opções), `src/world.js` (areia, lago, polygonOffset, redes de vôlei), `src/metro.js`, `src/ttc-network.js` (Linha 2 até Woodbine), `src/subway-travel.js`, `src/main.js`, `src/map-loader.js`, `src/local-map.js`, `src/visual-settings.js`, `src/park-environment.js`, `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** INDEX, 0015, 0019, 0074, 0077, 0109, 0111, 0112, 0114, 0116, 0119, 0122, 0126

## Contexto
O dono pediu a Woodbine Beach (The Beaches, leste de Toronto). A praia é extensa; o essencial é o trecho com o visual da areia e do lago e o calçadão por onde se caminha. Ela fica a ~12 km a leste da origem do mapa e a ~2 km além da última grade de relevo. Ele não disse como a personagem chega lá.

## Decisão
- **Região própria** (`woodbine-beach`), como o High Park, e não mais um retalho do mapa de Toronto: o importador grande da cidade (setores de 200 m, relevo HRDEM, massing) leva ~7 min e está sendo mexido em paralelo (PR 134 e outras). A região tem um arquivo de OSM só dela (`public/data/woodbine-beach.osm.json`, 219 KB), quadro local próprio (origem 43,6620 N, 79,3085 O) e usa o construtor `world.js` no modo `osm` sem relevo (chão plano; o lago é a cota 75 m, a praia é plana).
- **Dados:** `tools/fetch_woodbine_beach.py` guarda o OSM (ODbL) da caixa 43,657–43,668 N, 79,323–79,298 O; `tools/import_woodbine_beach.py` gera o JSON. O lago (Lake Ontario) é uma relação no OSM: a linha de costa é montada com as próprias vias da relação (6 vias, ligadas pelos nós) e fechada para o sul e o leste, até 4 km, para o lago chegar ao horizonte. Uma faixa de areia molhada de 5 m acompanha a água no trecho arenoso (o OSM para a areia antes da água). Área jogável: x −560…850, z −330…500 m, do Woodbine Park (lagoas) à Kew Beach, da Lake Shore Blvd E à água.
- **Visual:** tipo novo de feição `sand` (polígonos de praia, quadras de vôlei de praia e a faixa molhada); calçadão (`surface=wood`) com a marca `boardwalk` e cor de madeira; água azul de lago; céu e neblina da cidade (0122) com preset `woodbine-beach`; 104 quadras de vôlei de praia do OSM ganham rede e dois postes (`src/beach-volleyball.js`, 2 chamadas de desenho); nenhuma árvore cresce na areia. Como o lago a perder de vista fica a centímetros do plano do chão, o plano, a areia e a água usam `polygonOffset` (unidades de profundidade, valem a qualquer distância): sem isso a água piscava com o chão além de ~150 m.
- **Como se chega (escolha minha):** pelo **metrô**. A Linha 2 do diagrama da TTC (spec 0111) passa a ir de Broadview até Woodbine (Chester, Pape, Donlands, Greenwood, Coxwell, Woodbine); Woodbine é destino (negrito no mapa), a rota mostra as paradas e a dica diz "Take the 92 Woodbine bus south to Woodbine Beach". Não é uma estação do mapa de Toronto (não há área jogável lá): o destino abre a região da praia (`REGION_STATIONS` em `metro.js`), sem exigir ter chegado a pé, como as áreas remotas da 0077. Ela chega na areia, a poucos passos da água, de frente para o lago (revisão 1: antes chegava no calçadão, a 300 m do lago, que virava uma faixa fina no horizonte). É o jeito do jogo ligar áreas distantes (0077, 0109, 0119), sem mexer no mapa grande.
- **Volta:** um portal em anel "Subway · Back to Toronto" a ~30 m da chegada; ele leva à Broadview Station (saída da estação, `arrivesAt`), não ao portão do High Park. `SceneManager.travel(portalId,options)` repassa `resume` ao `load`, que já era usado pelo 0126.
- **Salvar/voltar:** a região entra no salvamento da 0126 sem mudar nada (`currentPlace` guarda regiões `osm`).
- **Link de teste:** `?spawn=woodbine-beach` abre direto no calçadão da praia.

- Revisão 1: o caminho de asfalto que cruza o calçadão ficava por cima, com borda serrilhada (mesma altura, `park-surfaces.js`): o calçadão agora é desenhado 4 mm acima.
- Revisão 2 (arte no padrão do jogo): Vinicius reprovou os gráficos. Agora a região reusa a arte da cidade: prédios em lote do gerador de Toronto (`buildTorontoBuildings`), árvores do pacote Handpainted (`buildSpeciesTrees`), céu e luz da cidade. Novo `src/woodbine-art.js`: calçadão de tábuas com vigas, bancos, postes e lixeiras, torres de salva-vidas, guarda-sóis, areia com textura, água com ondas animadas, espuma e águas rasas (o importador gera as faixas `foam`/`shallows`). Ondas, tábuas e salva-vidas deixam de ser "fora de escopo".
- Revisão 3 (feedback do Mac): ondas com mais contraste; espuma com textura de bolhas; águas rasas em cinco faixas aninhadas (a água aprofunda em degraus); torre de salva-vidas com escada ligada ao chão e ao deck, mastro apoiado no canto e paredes até o telhado; redes de vôlei com malha, fita e linhas de quadra; 150 guarda-sóis mais próximos. O prédio comprido a nordeste segue como vem do OSM (sem porta mapeada).
- Revisão 4: borda da areia molhada e da espuma irregulares (ondulação no importador), linhas de ondas ao largo ("swell") e a espuma sobe e desce pela areia (animação em `woodbine-art.js`); o portal de volta perde a coluna de luz (`beacon:false` em `buildPortal`), que ficava branca sobre a areia clara; toalhas deitadas mesmo com o guarda-sol inclinado.
- Revisão 5 (decisão de Vinicius, "em etapas"): etapa 1 = a praia fica ligada à cidade pelo que já existe (entrada de metrô em Broadview → mapa do metrô → Woodbine → praia, e volta para Broadview); a dica de Broadview agora cita a praia. Etapa 2 (cancelada na revisão 8): cidade contínua a pé de Broadview até a praia (cerca de 4,3 km de ruas, dezenas de setores de 200 m, importador de 7+ min).
- Revisão 6: a praia aparece no mapa global (modo "Whole map") na posição real da cidade (`WOODBINE_ON_CITY_MAP`, em `local-map.js`), com o selo de praia da spec 0130 e a legenda "Line 2 · Woodbine"; se ficar fora do quadro, é fixada na borda. Não é um destino de caminhada: a entrada continua sendo o metrô.
- Revisão 7: o pin da praia no mapa global é clicável e entra na busca ("woodbine"); em vez de uma rota a pé, o painel de passos mostra o caminho de metrô (`showBeachRoute` em `main.js`, `WOODBINE_TARGET` em `local-map.js`).
- Revisão 8 (realismo, a pedido do dono, com 18 fotos reais do Wikimedia Commons só como consulta, fora do git): (a) a caixa jogável cresce para o norte até Kew Beach (`BOX` -600..500 em z, até x=1150; nova coleta OSM `fetch_woodbine_beach.py` com `BOX` até 43.6700 N, -79.2880 W) e o calçadão, a praia e as trilhas continuam por lá; (b) o calçadão passa de 3 m para 5,6 m, sem vigas laterais, tábuas cinza-bege desgastadas; trilhas (ciclovia 3,6 m, caminhos 2,6 m) mais largas; (c) postes azuis com braço, bancos do lado do parque; (d) areia cinza-bege e água azul-acinzentada, faixa de areia molhada mais estreita (3,2 m); (e) a torre vira uma cadeira alta aberta, vermelha, sem cabine; fica 40 m ao norte da chegada, fora da vista do lago; (f) menos guarda-sóis (6 + até 45, 9 m entre eles); (g) ondas com volume (`woodbine:surf`, vértices animados com normais, crista branca) no lugar das faixas planas de raso e ondulação; (h) mais árvores (espaçamento 8 m). A etapa 2 (cidade contínua até a praia) foi cancelada: a praia só se acessa de metrô.

## Alternativas consideradas
- Estender o importador grande (nova caixa jogável + retalho de relevo, como 0109): a praia é plana, não precisa de HRDEM, e o importador gera ~1 500 setores e roda 7 min; arriscado com outras PRs mexendo nos mesmos arquivos.
- Portal no mapa de Toronto ou bonde 501: o portal precisaria de uma área jogável no mapa grande; o bonde pede veículo e linha novos.
- Fazer a estação Woodbine jogável e a pé até a praia (2,6 km pela Woodbine Ave): pouco essencial, muito dado.
- Ondas animadas e plano de textura de tábuas: ficam para depois (o lago é um plano azul liso).

## Impactos e riscos
- `ttcRoute` agora conhece 6 estações a mais na Linha 2; as estações sem área (Chester…Coxwell) só aparecem como paradas da viagem, não como destino.
- O mapa jogável termina na caixa; o lago e o céu seguem além dela. Casas de Kew Beach e prédios ao norte são caixas OSM genéricas (altura estimada pelo número de andares).
- FPS em celular real não foi medido (headless sem GPU: ~440 mil triângulos na tela de chegada, 36–344 chamadas de desenho). Limite de árvores 420.
- Sem memória do dono ainda nesta região (conteúdo depois).

## Resultado
- 7 testes novos (`tests/woodbine-beach.test.js`: dados com proveniência, chegada no calçadão virada para o lago, água que bloqueia e areia que não, redes de vôlei, portal de volta, rota e destino do metrô, dica em inglês); a suíte JS passa (o teste `midtown` ficou como estava: a região não entra em `REMOTE_STATIONS`). Build do Pages e `check-pages-dist` ok.
- Conferido no navegador (headless, `tools/review/woodbine-beach.mjs`): ida pelo mapa do metrô, chegada, portal e volta à Broadview, sem erros de JavaScript. Capturas na pasta do projeto, `woodbine-beach/`.
- Ficou de fora: o Woodbine Bathing Station fiel à foto (hoje uma caixa OSM), o farol Leuty, pessoas e lixeiras na areia, o interior de banheiros e quiosques, a memória do lugar.

## Notas posteriores
*(append-only)*
- Nenhuma até o momento.
