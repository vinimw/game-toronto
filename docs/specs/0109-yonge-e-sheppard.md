# 0109 · Yonge & Sheppard: North York Centre, da 401 até a Church Ave, com os restaurantes de hoje

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** mapa-dados, render, transporte, performance
- **Depende de:** 0077 (área destacada ligada pelo metrô, `MIDTOWN_BOXES`, relevo HRDEM na mesma malha de 8 m), 0088 e 0098 (vitrines da Forest Hill Village e sua versão compacta), 0089 (`PLAY_BOXES`, `*_keep`, `select_street_shops.py`), 0019 (3D Massing, estações)
- **Afeta:** `src/toronto-ground.js` e `src/world.js` (retalhos de relevo), `src/village-shops.js` e `tools/landmarks/village-shops.mjs` (`fronts`, `podium`, `upper`), `tools/import_toronto_city.py`, `tools/toronto_corridor.py`, `tools/select_street_shops.py`, `src/ttc-network.js`, `src/metro.js`, `src/toronto-objectives.js`, `src/local-map.js`, dados e modelos gerados `src/shop-looks.js`, `src/crossing-signals.js` e `src/street-footing.js` (novos), `src/world.js`, `src/main.js`, `src/toronto-corridor.js`, `src/toronto-scene.js`, `src/toronto-traffic.js`, `src/toronto-street-art.js`, `src/map-loader.js`, `tools/landmarks/shop-looks.mjs`, `tools/landmarks/letters.mjs` (revisão 1).
- **Specs lidas antes de começar:** INDEX, 0077, 0088, 0089, 0095, 0096, 0097, 0098, 0102

## Contexto
O dono mandou um ponto do Street View na Yonge St logo ao norte da Sheppard Ave (43,76248 N, 79,41127 W) e pediu ampliar o mapa ali: "toda a parte da estação e tudo em volta, uma área grande com todos os restaurantes como são de verdade no nosso layout". O endereço do link citava Eglinton, mas a câmera está em Yonge & Sheppard: vale a câmera.

## Decisão
- **Área:** 1,8 × 2 km, x 3600 a 5400 e z −13600 a −11600 (`YONGE_SHEPPARD_BOX`, 90 setores): da rampa da 401 à Church Ave, da Beecroft Rd e do oeste da Sheppard até a Willowdale Ave. Em volta, uma faixa de cenário até a borda do arquivo de OSM.
- **Área destacada:** fica 4 km ao norte do fim do mapa (43,7215 N). Chega-se de metrô, como em Midtown na 0077: a Linha 1 ganha Lawrence e York Mills (sem área construída, linha desativada no mapa) e as duas estações novas, **Sheppard–Yonge** e **North York Centre**, com portal em cada entrada de rua mapeada.
- **Relevo em retalho:** `toronto-terrain.json` ganha `patches`: um pedaço de 377 × 377 vértices do mesmo HRDEM, na mesma malha de 8 m. Estender a grade até lá criaria ~1 milhão de células que ninguém pisa. `torontoGround` responde pelo retalho ao norte da grade; o resto da cidade não muda. O chão distante do retalho tem uma "saia" que leva a altura da borda até a neblina, senão o platô (190 m) pareceria um penhasco.
- **Restaurantes de hoje:** o OSM está anos atrasado ali. `fetch_yonge_sheppard_places.py` cruza o OSM com as inspeções de alimentos da cidade (DineSafe, Toronto Open Data, atualizado em 21/12/2026): quem está nos dois fica no ponto do OSM; quem só está no DineSafe entra no seu endereço, dentro do prédio; restaurante do OSM sem inspeção sai como fechado. Bancos e demais lojas seguem o OSM. Nenhum nome é inventado; prédio sem loja conhecida fica com letreiro em branco.
- **Vitrines:** todo prédio comercial de até 3 andares na Yonge e na Sheppard, e os prédios com lojas nas outras ruas, usam o estilo da Forest Hill Village. O script calcula as paredes que dão para a rua (`fronts`) e que loja vai em cada uma (`units`). Restaurante no andar de cima (comum na Yonge) ganha placa no segundo andar (`upper`).
- **Complexos com torre** (Yonge Sheppard Centre, Hullmark Centre, Emerald Park, Empress Walk, North York Centre, Madison Centre e outros, `YONGE_SHEPPARD_PODIUMS`): o pódio é um modelo com vitrines em várias fachadas e vidro liso entre elas; as torres viram prédios comuns que começam no teto do pódio, com o desenho de torre já aprovado.
- **Peso:** nos modelos novos as normais saem do GLB (o `GLTFLoader` sombreia cada face pela derivada) e as cores são bytes: o maior pódio caiu de 1,3 MB para ~0,65 MB.
- **Casas:** o OSM deixa ~1 400 casas da área como `building=yes`; nesta caixa elas passam a `house`.

## Alternativas consideradas
- Crescer a grade de relevo até lá: +1 milhão de células na memória do celular para uma faixa vazia.
- Preencher também os 4 km entre a Lawrence e a 401: outra ordem de grandeza de dados; fica para outro pedido.
- Copiar nomes ou fachadas do Google Maps: proibido pelo `AGENTS.md`. DineSafe e OSM são dados abertos.
- Usar só o OSM: 44 restaurantes fechados apareceriam e 109 abertos faltariam.
- Um modelo com a torre inteira por complexo: pesado, e as torres ficariam diferentes das do resto da cidade.

## Impactos e riscos
- Fachadas, materiais dos pódios, posição exata de cada porta e quais lojas ficam no andar de cima são estimativas; nome, endereço, contorno e altura são dados.
- O DineSafe traz o endereço, não a porta: em prédios com vários restaurantes no mesmo número, a ordem ao longo da fachada é estimada.
- Cerca de 60 lojas e serviços que não são restaurantes e ficam dentro dos shoppings (33 no Yonge Sheppard Centre) não têm vitrine para a rua.
- Mobile/FPS real não medido (sem GPU aqui).

## Resultado
- 90 setores jogáveis novos (1 425 no total) e a faixa de cenário em volta (77 arquivos). Relevo +0,38 MB, mapa geral +0,36 MB, landmarks +0,13 MB. 163 prédios com vitrine (326 GLB, 13 MB; o maior tem ~0,65 MB, abaixo dos 900 KB da 0088), 28 deles pódios, com 84 torres por cima.
- DineSafe × OSM: 220 lugares abertos na área; 111 já estavam no OSM, 109 entraram, 44 fechados saíram.
- **O resto da cidade não mudou:** os 1 410 arquivos de setor anteriores saíram iguais, exceto 1 ponto da Duplex Ave que andou 1 cm; nenhum landmark antigo mudou; os links `?spawn=shop:` antigos continuam nos mesmos lugares.
- O importador completo caiu para ~7 min: testes de caixa envolvente em `midtown_crossings`, `landmark_layer` e `classify_sectors`, com o mesmo resultado.
- As portas do metrô que o OSM mapeia dentro dos complexos são trazidas para a parede por onde se sai (`indoor` em `STATIONS`).
- Os prédios novos seguram a câmera (`shopCameraVolumes`); antes ela atravessava o vidro quando a personagem ficava de costas para a loja.
- O piso em frente às vitrines vai até a parede (`frontedWalls`, 10 m por fora de cada fachada de rua); antes sobrava uma faixa de grama entre a calçada e as lojas.
- Mapa novo (0108): o mapa inteiro agora vai até a Church Ave e ficou bem mais alto; o primeiro "+" abre no máximo 3 km em volta da personagem, o passo que tinha antes da região nova.
- Testes: novo `tests/yonge-sheppard.test.js`; `midtown`, `toronto-corridor`, `toronto-expansion` e `chinatown` aceitam as estações novas. Suíte JS e testes do importador passam; build do Pages e `check-pages-dist` ok. Capturas: `tools/review/yonge-sheppard.mjs`.
- Links de teste: ponto do dono `?spawn=4328,-12262,0.56`; Mel Lastman Square `?spawn=4185,-12840,0.3`; bloco da 5300 Yonge `?spawn=4110,-13430,0.2`; por loja, `?spawn=shop:nome-izakaya`.
- Ficou de fora: Linha 4 (Sheppard), o interior dos shoppings e das estações, a pista e a fonte da Mel Lastman Square como modelo próprio, FPS em celular real.

## Revisão 1 (2026-12-22, revisão do Vinicius)
Pedido: a porta da Kamalie Law (Sheppard Ave E) ficava no alto de uma parede; o Mujae e o Mapo Gamjatang são lugares de memória e precisam de um trecho de rua parecido com o real. O conteúdo das memórias fica para depois.

- **Portas na calçada.** Cada complexo tinha um piso único, no ponto mais alto do terreno, e nas ruas inclinadas a vitrine subia: 120 das 393 lojas estavam mais de 30 cm acima da calçada e 37 mais de 1 m (até 3,9 m). Agora cada loja tem o piso no nível da calçada em frente à sua porta; os andares de cima continuam nivelados, e a diferença vira parede com janelas ou vidro mais alto. Vale para os 163 prédios da região; os das outras áreas não mudam. Os modelos passaram a usar o terreno com as ruas niveladas, o mesmo do jogo.
- **Aparência própria por prédio** (`src/shop-looks.js` diz o quê, `tools/landmarks/shop-looks.mjs` desenha): cor do andar de cima, letreiros com mais de uma cor e segunda linha, pátios, guarda-sóis, mourões. Os pátios são sólidos (`shopPatioObstacles`), com passagem até a porta.
- **Mapo Gamjatang, 4910 a 4920 Yonge St.** Referência: foto de junho de 2025 enviada pelo Vinicius; nada dela foi copiado para o repositório. Letreiro em coreano (o nome oficial, `name:ko` no OSM), pátio de madeira com telhado, e os vizinhos com as cores da foto. Diferenças de propósito: o Mr. Greek da foto hoje é o Busan Deck (inspeção de outubro de 2026); o painel no telhado fica em branco, porque o anúncio da foto tem nome e telefone de uma pessoa. O Woorijip divide o número 4918 e virou uma placa pendurada.
- **Mujae, 39 a 63 Spring Garden Ave.** As lojas seguem a ordem dos números (antes o Mujae estava fora de lugar) e o Pat Spring Garden Mart entrou. ESTIMADO: não há foto da fachada; o prédio é uma garagem no OSM, por isso o andar de cima é de estacionamento. O letreiro usa o nome e as cores públicas do restaurante.
- Um volume de um andar que o OSM desenha no Yonge Sheppard Centre (parte 1207440019) atravessava as vitrines que desceram; saiu da importação (`YONGE_SHEPPARD_DROP`).
- Links de teste: Mapo `?spawn=4289,-12456,1.75`; Mujae `?spawn=4430.5,-12502,3.3`; Kamalie Law `?spawn=4436,-12174,3.3`.
- Alternativas: baixar o prédio inteiro ao ponto mais baixo (enterraria as portas do lado alto) ou degraus até a porta (não existem no lugar).

## Revisão 2 (pedido do dono em 2026-12-22: paredes que faltam e carros nas ruas)
- **Causa do prédio flutuando:** o conjunto da esquina sudoeste de Yonge com Sheppard (way 1502245958) é o único sem loja mapeada. O nível do chão do modelo saía só das paredes com loja, então virava infinito e o arquivo saía vazio; a torre ficava no ar. Agora conta também as paredes sem loja. Um teste confere que nenhum modelo da região está vazio.
- A torre dessa esquina é de vidro, como o embasamento (era tijolo, por ser baixa). As duas torres do Emerald Park estavam mapeadas duas vezes no OSM; fica uma de cada.
- **Paredes lisas:** nos conjuntos, todas as fachadas têm vidro e montantes, não só as da rua. Nos prédios pequenos, as laterais e os fundos sem vizinho encostado têm janelas e uma porta de serviço (estimadas).
- **Carros (`crossingTrafficPlan`):** 112 carros (56 no Low), duas faixas por sentido na Yonge e na Sheppard, do limite sul ao norte e do oeste ao leste da região. As pistas vêm do OSM (`crossDrives` no overview). Como na 0096, só andam com o jogador perto, são desenhados a até 420 m e param para ele.
- **Sinal do cruzamento (`src/crossing-signals.js`):** as duas ruas se cruzam, então os carros param no vermelho e as lentes dos semáforos dali acendem no mesmo relógio (18 s verde, 3 s amarelo, 3 s tudo vermelho; tempos ilustrativos). Os outros semáforos da região seguem sempre verdes e os carros passam por eles sem parar.
- **Torres distantes (`src/toronto-skyline.js`):** os blocos que representam prédios ainda não carregados ganharam faixas de janelas, desenhadas no shader (sem textura nem geometria a mais).
- Alternativa descartada: carros sem sinal, como na Eglinton. Aqui eles atravessariam uns aos outros no cruzamento.
- Link de teste: `?spawn=4366,-12155,1.35`.

## Revisão 3 (pedido do dono em 2026-12-22: o pé some ao pisar na borda da calçada)
- **Causa:** o asfalto (4 cm), as calçadas (5,6 cm) e o meio-fio (13 cm) são desenhados sobre o relevo, mas o personagem se apoiava no relevo puro. No meio-fio o pé afundava 13 cm. O defeito existia em toda a cidade, não só aqui.
- **Correção (`src/street-footing.js`):** cada quadra construída registra o que desenhou (`streetFootprint`), e o jogo lê a altura de volta. Cada pé se apoia na superfície que está embaixo dele (o IK dos pés já existia e agora recebe essa altura); o corpo sobe aos poucos perto do meio-fio, sem solavanco. Em decks, píeres e plataformas vale a altura deles, como antes.
- Custo: cerca de 0,002 ms por consulta. O High Park não muda (não tem essas ruas).
- Alternativas descartadas: rebaixar o meio-fio no mapa inteiro (perderia o relevo da rua) ou levantar só o corpo (o pé do asfalto flutuaria).
- Limite: na qualidade Low não há IK, então o pé ainda entra até uns 3 cm no meio-fio.
- Link de teste: `?spawn=4389,-12487.1,-1.27`.

## Revisão 4 (pedido do dono em 2026-12-22: falta o Five Guys)
- **Endereço:** 4841 Yonge St, unidade 118A, no Yonge Sheppard Centre (node 6680640252 do OSM, conferido em dezembro de 2025; inspeção da prefeitura em março de 2026). Fica ao lado do Omni Palace, de frente para a Yonge.
- **Por que faltava:** o DineSafe registra o Five Guys e o Omni Palace na mesma unidade, e `tools/fetch_yonge_sheppard_places.py` entendia que o mais recente tinha substituído o outro. Agora só vale como troca quando a última inspeção de um é anterior à primeira do outro. A correção também devolveu o Jimmy the Greek, na praça de alimentação. Balcões dentro de supermercados continuam sem fachada própria.
- **Vitrine:** 9,6 m, a mais larga do trecho, com letreiro vermelho de duas linhas, faixa xadrez e mesas com guarda-sol. O letreiro usa as letras do jogo, sem logotipo. ESTIMADO: a largura, o pátio e o desenho da fachada (não há foto; o OSM diz que há mesas do lado de fora).
- O Bonjuk (unidade 119) foi para o norte do Omni Palace, no lugar de um trecho de vidro escuro. `LAYOUTS` ganhou `patch`, que muda só algumas paredes de um conjunto.
- Os letreiros perdiam a letra acentuada ("THA EXPRESS"). `signText` agora troca pela letra sem acento; os 7 modelos com esse caso, 5 deles de outras áreas, foram refeitos.
- Link de teste: `?spawn=4352,-12257.5,-1.3`.

## Notas posteriores
*(append-only)*
- 2026-12-22 · [0114](0114-riverdale-park-por-do-sol.md): `SMOOTH_ZONES` ganha a Broadview Ave; Broadview entra em `REMOTE_STATIONS`.
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md): `SHOP_LOOKS` ganha `facade`, `flank`, `kind` e `doorAt`.
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md) (revisão 1): `crossingTrafficPlan` aceita a lista de ruas (`streets`), usada também pela Yonge do centro.
- 2026-12-27 · [0203](0203-semaforos-do-mapa-todo.md): as cabeças deste cruzamento passam ao relógio e ao shader gerais (mesmo ciclo 18/3/3); `showLights`/`watchLights` saíram de `crossing-signals.js`.

- 0240: revisão do percurso da introdução corrige também a entrada principal Sheppard Centre: ajuste externo pela normal da parede, portal e chegada caminháveis, preservando as outras entradas.
