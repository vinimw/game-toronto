# 0018 · Bloor St W até Keele e Dundas West a pé, com setores urbanos (Toronto City Expansion V2)

- **Status:** proposta
- **Data:** 2026-12-10
- **Área:** mapa-dados, render, ui, performance, assets, build-tooling, memorias
- **Depende de:**
  - 0001: origem e projeção únicas, colisões, regiões;
  - 0005: carregamento real;
  - 0015: cena Toronto, chegada persistente, `station-export`;
  - 0016: borda do High Park;
  - 0017: arte de ruas e prédios, trânsito, entorno, árvores do pack, impostores.
- **Afeta:**
  - dados e importação: `tools/import_toronto_city.py`, `public/data/toronto-city.osm.json` (recorte jogável maior) e o novo `public/data/toronto-context/*.json` (entorno por setor);
  - cena: `src/toronto-city.js`, `src/toronto-scene.js`, `src/world.js` (só `toronto-city`), `src/toronto-context.js`, um novo `src/toronto-sectors.js` e um novo `src/toronto-stations.js`;
  - mapa, chegadas e objetivo: `src/local-map.js`, `src/main.js` (chegadas e objetivo), `src/game-state.js` (só novos ids de chegada);
  - ferramentas: `tools/check-pages-dist.mjs` e `tools/review/station-*.mjs`, que ganham as caminhadas urbanas.
  - O High Park e a estação High Park ficam como estão.
- **Specs lidas antes de começar:** 0001, 0015, 0016, 0017 (e o INDEX)

## Contexto

O usuário aprovou a cena Toronto atual, que vai do portão do High Park até a High Park Station (0015 a 0017). Agora pediu para expandir o mundo para o leste pela Bloor St W até a Keele Station e a Dundas West Station, no mesmo mundo, sem troca de cena. Ele pediu ainda:

- quarteirões e não só um corredor;
- estações reconhecíveis por fora;
- streaming por setores;
- mapa global;
- chegadas registradas;
- caminhadas gravadas com o `PlayerController` real.

O gráfico deve seguir o atual (0017).

### Baseline medido (HEAD `55bf30f`)

- **Coordenadas:** uma origem, `43.65235, -79.465`, equiretangular local, X leste, Z sul, em `geo.js` e no importador. Não muda.
- **Cena Toronto:** um único recorte jogável, `BBOX = (43.6532, -79.468, 43.655156, -79.4635)`, de ~360 × 220 m e chão plano (0015 R2).
  - O pano de fundo (0017) vai até −79,457 e ocupa 982 KB dos ~1 MB do JSON.
- **Desenho:** tudo é montado de uma vez em `torontoCityArt`: ruas, calçadas, pintura, mobiliário, prédios, trânsito e entorno.
  - As casas do recorte jogável vêm do gerador genérico do `world.js`, um objeto por casa, o que não escala para mais de mil casas.
- **Colisão:** `createWalkTest` cobre o bbox mais prédios e água, e a grade de obstáculos (`world-obstacles.js`) é espacial e aceita inclusão e remoção.
- **Mapa:** `drawLocalMap` desenha as feições do bbox do mundo; não há diferença entre área jogável, contexto e não implementado.
- **Chegada:** `progress.arrivals['high-park-station']` (0015) é persistente e não toca nas memórias.

### Fatos verificados

- **OSM** (`api/0.6/map`, bbox −79,4600, 43,6505, −79,4465, 43,6605, baixado em 2026-12-10).
  - Keele:
    - estação `node 424028617`;
    - prédio `way 31367826` (`building=train_station`, 2 andares);
    - entradas `node 547473743` "Keele Street" e `node 547473746` "Indian Grove";
    - alça de ônibus `way 24162080` (`bus=yes`, `access=no`) e plataforma de ônibus `way 432515261`.
  - Dundas West:
    - estação `node 25991463`;
    - prédio `way 9406722` (`train_station`, 1 andar);
    - entrada `node 6481906883` "Dundas St West";
    - alça de ônibus `way 273270331`;
    - trilhos do bonde 505 em alça (`railway=tram`);
    - plataforma `way 680645024` e plataforma de ônibus `way 1444444862`.
- **TTC** (páginas oficiais citadas no pedido, lidas em 2026-12-10).
  - Keele (21 Keele St):
    - a entrada da Keele Street fica no **lado leste da Keele, 63 m ao norte da Bloor**;
    - a entrada Indian Grove fica 79 m ao norte da Bloor;
    - as plataformas do metrô ficam **acima do nível da rua**;
    - a plataforma de ônibus fica no nível da rua.
  - Dundas West (2365 Dundas St W):
    - **uma entrada, no lado oeste da Dundas, 63 m ao norte da Bloor**;
    - plataformas de ônibus e do bonde 505 no nível da rua;
    - a Bloor GO fica 240 m a leste.

## Decisão

1. **Recorte jogável ampliado na mesma origem.**
   - O BBOX passa a `(43.6528, -79.4685, 43.6580, -79.4500)`, cerca de 1,5 km × 580 m.
   - Cobre o portão, a High Park Station, Keele, Parkside Dr, Indian Grove, Indian Rd e a interseção Bloor/Dundas, até as primeiras transversais ao norte e ao sul.
   - O OSM baixado é arquivado sem `user`, `uid`, `changeset`, `timestamp` e `version` (como na 0017) e mesclado ao arquivo atual por id. O de leste vence em caso de duplicata, porque é mais recente.
2. **Precedência das fontes.**
   - **OSM** para topologia, ruas, calçadas, travessias, prédios e pontos, no mesmo sistema de coordenadas do jogo.
   - **Toronto Street Tree Data** para árvores, como na 0017: a busca por ala passa a incluir as alas vizinhas que o recorte cruza.
   - **Toronto Centreline, Sidewalk Inventory e 3D Massing** são consultados como referência, sem entrar como geometria nesta etapa:
     - o OSM da região já traz calçadas e travessias desenhadas uma a uma, o que a Centreline (eixos) e o Sidewalk Inventory (atributos por trecho) não acrescentam ao traçado;
     - o 3D Massing é distribuído como pacote da cidade inteira, grande demais para entrar no repositório.
     - A altura continua vindo de `building:levels` / `height` do OSM e das regras por tipo da 0017.
   - Divergências encontradas entre as fontes são registradas no Resultado. A regra é: o OSM vence no traçado; os dados da prefeitura vencem em atributos que o OSM não tem.
3. **Setores com id estável.**
   - Grade fixa de 200 m no referencial local, com id `toronto:<col>:<row>`, onde `col = floor(x/200)` e `row = floor(z/200)`. Como a origem não muda, os ids não mudam quando o recorte crescer.
   - Um manifesto (`sectors` no JSON da cidade) lista cada setor com estado `playable`, `context` ou `planned`, rótulo e arquivo de entorno.
4. **Carregar e desenhar por setor.**
   - **Global e leve**, carregado uma vez:
     - dados de navegação (feições OSM e pontos do recorte jogável);
     - chão, asfalto, calçadas e pintura;
     - trânsito, mais a colisão dos prédios.
   - **Por setor**, montado e descartado pelo streaming:
     - prédios (casas incluídas) e estações;
     - mobiliário com seus obstáculos;
     - árvores com seus obstáculos;
     - entorno (casas, prédios, ruas e árvores de fora), lido de `data/toronto-context/<id>.json` só quando o setor se aproxima.
   - Raios: carga a 260 m e retenção a 340 m, com pré-carga no sentido do movimento.
   - Assets e materiais são compartilhados entre setores: texturas de tijolo, pack de árvores, GLBs do parque e impostores.
   - A persistência (chegadas e memórias) não depende do que está carregado.
   - Níveis de detalhe:
     - **perto:** prédios da 0017 com fachada, árvores do pack;
     - **médio:** casas do entorno com telhado e paredes de tijolo;
     - **longe:** volumes, telhados e impostores.
5. **Casas do recorte jogável.** Passam a ser desenhadas em lote por setor, com o mesmo gerador das casas do entorno da 0017 (paredes OSM, tijolo, telhado de duas águas). O `world.js` mantém só o registro e a colisão de câmera delas.
6. **Estações.**
   - Keele e Dundas West são montadas em código a partir dos contornos OSM (`toronto-stations.js`), com arquitetura própria para cada uma; o Blender não está instalado (ver 0015).
   - **Keele:**
     - prédio baixo, horizontal, de tijolo, com faixa de vidro;
     - entrada na Keele St (lado leste, 63 m ao norte da Bloor) com marquise e logotipo TTC;
     - alça e plataforma de ônibus cobertas, conforme OSM.
   - **Dundas West:**
     - prédio de um andar de tijolo escuro, com fachada envidraçada e pilares;
     - entrada no lado oeste da Dundas (63 m ao norte da Bloor);
     - abrigo da plataforma, alça de ônibus e trilhos do bonde 505 em alça no chão, como a pintura de faixas;
     - ônibus e bonde não funcionam.
   - Cada estação tem placa "KEELE" ou "DUNDAS WEST" com o círculo TTC, sem copiar logotipo oficial em alta fidelidade: símbolo simples, ilustrativo.
7. **Chegadas e objetivo.**
   - O destino de cada estação fica na entrada real, em frente à porta: nunca no centro do prédio.
   - Chegar registra `progress.arrivals['keele-station']` ou `['dundas-west-station']` e mostra o nome da estação; dá para continuar explorando.
   - O objetivo segue a ordem High Park → High Park Station → Keele → Dundas West; depois disso, livre.
   - Memórias e álbum não mudam.
8. **Mapa global único.** `drawLocalMap` ganha três estados:
   - **jogável**, em cor normal;
   - **contexto**, apagado e hachurado;
   - **não implementado**, cinza.
   - Mostra as três estações, os nomes das ruas novas, a personagem e o objetivo. Nada de um minimapa por estação.
9. **Validação.**
   - As caminhadas usam o `PlayerController` real, sem teletransporte:
     - High Park Station → Keele;
     - Keele → Dundas West;
     - volta até o High Park.
   - A rota é calculada sobre o grafo de calçadas e travessias do OSM.
   - O Review Export urbano reduzido registra, por trecho: distância, coordenadas, duração, FPS, chamadas, triângulos, picos de frame, ativações de setor, pop-ins e colisões.
   - Os vídeos e as capturas são de: fachadas das estações, cruzamento, rua transversal, vista aérea, mapa e mobile Balanced.
   - As fotos de referência são só links (Wikimedia Commons ou similar, com licença), nunca copiadas para o projeto.

## Alternativas consideradas

- **Uma região nova por estação, com portal:** contraria "mundo contínuo, sem troca de cena".
- **Streaming também dos dados de navegação:** exigiria reconstruir o teste de caminhada a cada setor. Os dados de navegação do recorte ficam em centenas de KB, então ficam globais nesta etapa. O pesado, que é geometria e entorno, é por setor.
- **Usar o 3D Massing como geometria:** pacote da cidade inteira e sem fachadas. Fica como pendência; o OSM já dá a implantação.
- **Estações em GLB feito à mão:** o Blender não está disponível. A geometria em código a partir do contorno OSM encaixa exatamente na implantação real.
- **Grade de setores relativa ao bbox:** renumeraria tudo a cada ampliação. A grade fixa no referencial local é estável.

## Impactos e riscos

- **Desempenho:** a área desenhada cresce muito. Mitigação:
  - streaming por setor;
  - casas em lote;
  - impostores e desbaste da 0017;
  - quadrantes por setor.
  - Medição nos 4 perfis. Um benchmark curto não prova o desempenho da expansão inteira, por isso as caminhadas cobrem o trajeto todo.
- **Chão plano:** a 0015 mediu menos de 0,7 m de variação no trecho original. A Bloor até Dundas varia mais, e as estações e a linha de metrô têm desníveis reais. Esta etapa mantém o chão plano para preservar a colisão e o controle aprovados. O desnível fica documentado como pendência.
- **Bloqueios na calçada:** prédios gerados não podem invadir calçadas. A colisão continua sendo a do contorno OSM, e um teste novo verifica que a rota calculada não toca prédios.
- **Trilho exposto:** a Linha 2 é aberta entre Keele e Dundas West. Os trilhos de superfície que não estão em túnel viram barreira, para a personagem não andar sobre eles.
- **Pages:** os novos arquivos de `public/data/toronto-context/` entram na lista do `check-pages-dist`.
- **Persistência:** só são somados ids de chegada; os saves antigos continuam válidos.

## Resultado
*(preencher ao final)*

## Notas posteriores
*(append-only)*
