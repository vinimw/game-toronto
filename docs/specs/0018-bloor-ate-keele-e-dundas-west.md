# 0018 · Bloor St W até Keele e Dundas West a pé, com setores urbanos (Toronto City Expansion V2)

- **Status:** implementada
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

Implementado na branch `feat/toronto-keele-dundas`, a partir de `55bf30f`, em commits incrementais (`5407903` … `cea64b0`). Sem push.

### Dados
- `tools/fetch_toronto_sources.py` baixa o recorte OSM leste (`toronto-east.osm-source.json.gz`, 35.416 elementos) sem `user`, `uid`, `changeset`, `timestamp` e `version`, e as árvores de rua das alas 04 e 09 (5.064, sem endereço).
- O importador mescla os três arquivos OSM por `(tipo, id)`; o último vence. O JSON da cena lista os três em `sources`, com o sha256 de cada um.
- Recorte jogável: `(43.6532, -79.468, 43.6580, -79.4500)`, cerca de 1,45 km × 535 m.
  - **Diferença em relação à decisão 1:** o sul ficou em 43.6532 (abertura do portão, igual à 0015), e não em 43.6528. Assim o portal para o High Park continua idêntico.
- Entorno: 70 arquivos em `public/data/toronto-context/`, um por setor de 200 m (1,3 MB no total, até 52 KB cada). O JSON da cena tem 850 KB: as árvores de rua dentro do recorte (1.837) ficam nele, porque são sólidas.
- O manifesto `sectors` lista 84 setores: 36 `playable` e 48 `context`. O estado `planned` não foi usado, porque nada fora do entorno está previsto ainda.
- `overview` traz as ruas do entorno simplificadas, para o mapa.
- Centreline, Sidewalk Inventory e 3D Massing não entraram, como decidido. Não houve divergência de traçado a registrar, porque eles não foram cruzados com o OSM; fica como pendência.

### Escala e streaming
- Os planos de ruas comparavam cada amostra com todas as ruas e prédios. No recorte novo, o meio-fio levava 14 s e a pintura 2,2 s. Com a grade espacial (`spatial-index.js`), caíram para 80 ms e 0,12 s, com o mesmo resultado. O teste de caminhada (`createWalkTest`) usa a mesma grade.
- `toronto-sectors.js`:
  - carrega até 260 m e faz pré-carga pela velocidade: 12 s à frente;
  - descarta a 340 m;
  - monta um setor por vez, em etapas separadas por tarefa (prédios, casas, entorno), para não somar tudo num quadro;
  - um setor com falha espera 5 s antes de tentar de novo.
- **Por setor:** prédios e casas do recorte (casas em lote, com o gerador do entorno), árvores de rua, árvores OSM e de bosque, e o entorno do arquivo do setor.
- **Global:** ruas, meio-fio, pintura, mobiliário, trânsito, estações e todos os obstáculos físicos.
  - **Diferença em relação à decisão 4:** mobiliário, estações e obstáculos ficaram globais. São leves e mantêm a colisão independente do que está desenhado.
- Texturas pintadas em canvas (tijolo, vitrine, torre, asfalto, concreto, símbolos) são compartilhadas entre setores com contagem de referência.
- As árvores mapeadas e de bosque do recorte eram um lote global, em detalhe máximo e com sombra (~920 mil triângulos). Agora são montadas por setor, e as 643 de bosque viram impostores abaixo do High.

### Estações (`toronto-stations.js`)
- **Keele:** o OSM mapeia a estação como um prédio longo de camada 2 sobre a Keele St; as plataformas ficam acima da rua. Se o contorno fosse sólido, fecharia a Keele St. Por isso ela é:
  - um tabuleiro elevado (5,6–10,2 m) sobre 5 pilares fora de ruas e calçadas;
  - um pavilhão térreo de tijolo e vidro em cada entrada mapeada: Keele Street, com porta para a calçada pela via OSM que liga a calçada à entrada, e Indian Grove, menor;
  - placa "KEELE" e círculo TTC (simplificado, ilustrativo).
  - **Diferença em relação à decisão 6** ("prédio baixo horizontal"): a forma segue o dado OSM.
- **Dundas West:** prédio térreo de tijolo, faixa de vidro entre pilares, platibanda, porta na face voltada para a Dundas St W, placa "DUNDAS WEST", círculo TTC e totem.
- A chegada fica 1,8 m em frente à porta mapeada.
- A distância das entradas OSM até o eixo da Bloor fica entre 50 e 100 m: Keele, cerca de 86 m. O TTC cita "63 m ao norte da Bloor", provavelmente medido a partir da esquina. Mantive o nó OSM como está.
- Alças e abrigos de ônibus aparecem só como as vias e coberturas genéricas do OSM, sem abrigo próprio. Os trilhos do bonde 505 ficam como estão no OSM; ônibus e bonde não funcionam.

### Chegadas, objetivo e mapa
- `toronto-objectives.js` define a ordem: High Park Station → Keele → Dundas West.
  - Chegar a qualquer uma registra `progress.arrivals[id]`, em qualquer ordem, e mostra o nome dela. O objetivo aponta a primeira ainda não alcançada; depois das três, passeio livre.
  - Álbum e memórias não mudam.
  - O rótulo flutuante mostra a estação mais próxima.
- O mapa enquadra o recorte jogável mais 140 m em volta. Estados:
  - área jogável, em cor normal com borda;
  - contexto visual, claro, com as ruas do `overview`;
  - não implementado, hachurado.
  - **Diferença em relação à decisão 8:** a hachura foi para "não implementado", que é o que mais precisa se destacar.
  - Também mostra os nomes das ruas OSM (Bloor St W, Keele St, Parkside Dr, Indian Grove, Indian Rd, Dundas St W, High Park Ave), as três estações (✓ quando alcançadas) e o anel no próximo destino.

### Validação
- Testes: 267 em `npm test`, 5 novos em `tests/toronto-expansion.test.js`:
  - ids e cobertura dos setores;
  - pintura de cada setor;
  - streaming: carga, pré-carga, descarte e falha;
  - estações: chegada caminhável, Keele St aberta sob o tabuleiro, pilares e pavilhão sólidos, porta de Dundas West do lado da Dundas;
  - chegadas em ordem, registradas à parte das memórias;
  - rotas High Park ↔ Keele ↔ Dundas West pelo grafo de pedestres OSM (`toronto-walk-graph.js`), passo a passo transitáveis com todos os sólidos da cena.
  - Mais os testes Python do importador.
- `npm run review:bloor` (`tools/review/bloor-walk.mjs`) caminha com o `PlayerController` e a câmera reais: portão → High Park Station → Keele → Dundas West → Keele → High Park Station.
  - Usa o multiplicador de teste do painel de velocidade em 3× (cerca de 9 m/s). O movimento continua passo a passo com colisão, sem teletransporte; o ritmo maior estressa a pré-carga.
  - Telefones emulados (viewport, toque, CPU 4×), sem aparelho físico.
  - Rodada completa final sobre `cea64b0` (a anterior, sobre `1e46fee`, deu os mesmos números), com os 4 perfis aprovados nos 5 trechos, 0 erros e 0 falhas de setor:

| Perfil | FPS (trechos) | p99 ms | Triângulos (pico) | Maior montagem de setor |
|---|---|---|---|---|
| desktop High | 59–60 | 17–33 | 2,69–3,74 M | 88 ms |
| desktop Balanced | 60 | 17 | 1,55–1,84 M | 118 ms |
| mobile Balanced | 59–60 | 17 | 1,34–1,72 M | 239 ms |
| mobile Low | 60 | 17 | 0,62–0,71 M | 185 ms |

  - Trechos: 208, 731, 755, 754 e 731 m, cada um em 23–85 s.
- Regressão `station-export --quick` (portão → High Park Station → parque) aprovada em desktop Balanced e mobile Low.
- Pages: o `check-pages-dist` aprova os arquivos de setor listados no manifesto. Build com base `/game-toronto/` verificado: 70 arquivos de setor, script em `/game-toronto/assets/…`.
- Fotos de referência, só como links:
  - https://commons.wikimedia.org/wiki/Category:Keele_station
  - https://commons.wikimedia.org/wiki/Category:Dundas_West_station
- O Review Export urbano reduzido fica em `artifacts/reviews/bloor-walk-review.zip` (fora do git): tabela, JSON, capturas (fachadas, cruzamento Bloor/Keele, Indian Grove, aéreas, mapa, chegadas) e vídeo do desktop High.

### Iteração: esquinas e ruas cortadas (teste manual do usuário)
Problemas vistos no teste manual: esquinas com o asfalto encostando direto na grama e o meio-fio interrompido; a Bloor St W terminava numa mancha de asfalto a oeste da Quebec Ave.
- **Esquinas** (`src/street-corners.js`): em cada cruzamento de vias de carro (3 ou mais braços no mesmo vértice OSM), cada par de braços vizinhos ganha uma curva de guia tangente às duas bordas.
  - O asfalto preenche a esquina até a curva, e o meio-fio segue a curva; os meios-fios retos param onde ela começa.
  - Raios ilustrativos (o OSM não os mapeia): 2,5 m com via de serviço, 4 m em ruas locais, 6 m entre vias principais. O raio diminui quando a rua faz curva logo depois do cruzamento.
  - Ficam sem curva as esquinas com outra via dentro da curva (entradas de garagem), ângulos muito fechados ou quase retos, a rua do portão (arte própria, spec 0006) e os trechos de travessia.
  - São 332 esquinas no recorte; o meio-fio não é obstáculo, então a caminhada não muda.
- **Pontas arredondadas:** o disco no fim de cada via agora só aparece em becos sem saída. Nos cruzamentos quem fecha o asfalto são as esquinas; nos cortes (borda do recorte ou de setor) a rua continua no pedaço seguinte, e o disco formava uma mancha da largura da rua.
- **Bloor cortada:** o importador tirava do entorno as vias que também estão na cena, inteiras. A parte de fora do recorte se perdia, e a Bloor parava a oeste da Quebec Ave. Agora só os prédios da cena saem do entorno; as vias mantêm a parte de fora.
- **Servidor de desenvolvimento:** o Vite calcula a versão dos arquivos de dados ao iniciar. Depois de reimportar os dados é preciso reiniciar o servidor, ou o cache de assets entrega a cópia antiga. O build do Pages não tem esse problema.
- Teste novo: curvas tangentes às bordas das duas vias, com raio constante, e meios-fios de esquina desenhados, inclusive na Bloor. O teste de caminhada passou a usar o mesmo plano de ruas da cena (recorte inteiro).

### Iteração: elevação e calçadas (pedido do usuário)
**Fontes e precedência**
- **Relevo:** recorte do HRDEM, o mesmo MNT de 2 m (Recursos Naturais do Canadá, Open Government Licence – Canada) do parque.
  - Cobre o entorno inteiro (43,6505–43,6605 N, −79,4740 a −79,4465 O) em células de 8 m, pela média das células de 2 m (`tools/import_terrain.py --bbox --size 278,140 --resampling average --zero-from`).
  - O zero é o mesmo do High Park (111,29 m), por isso o portão fica na mesma altura dos dois lados.
  - Arquivo `public/data/toronto-terrain.json` (230 KB, sha `fae56aa5…` do recorte); o GeoTIFF fonte fica em `tools/data/toronto-hrdem.tif`.
- **Calçadas** (precedência fixa):
  1. geometria mapeada no OSM;
  2. tags `sidewalk*` da própria via no OSM (`separate` conta como "existe");
  3. lado indicado pelo Sidewalk Inventory da Prefeitura (Open Government Licence – Toronto, zip sha `f772e27a…`).
  - A calçada gerada corre paralela ao eixo OSM, a 1,2 m (via principal) ou 2,6 m (local) da guia. Não usa a geometria da Prefeitura, então não se misturam coordenadas de fontes diferentes.
  - Não é gerada onde já há calçada mapeada a até 7 m da guia, dentro de prédios, sobre outra rua ou fora do recorte.
  - O importador guarda só id, nome, código, tipo e geometria dos 471 trechos da Prefeitura, sem faixas de endereço.
- **Divergências registradas** (vias da cena): OSM `separate` com inventário `both`: 42; OSM `separate` com inventário `none`: 2; `separate` sem trecho correspondente: 44.
  - No total, 48 vias da cena e 80 do entorno casam com o inventário, e 101 não casam.
  - Como o OSM já tem tag de calçada em todas as vias onde falta geometria, o inventário entrou com 0 m. Ele só vale para ruas sem tag.
  - Resultado: 12 trechos (311 m) gerados na cena e 43 (cerca de 1,3 km) no entorno.

**Relevo no jogo** (`src/toronto-ground.js`)
- **Chão:** uma malha com os mesmos vértices e a mesma diagonal de `at()`, sem diferença entre o que se vê e onde a personagem pisa. Fora do recorte, um plano 0,6 m abaixo da borda mais baixa.
- **Superfícies** (asfalto, calçadas, pintura, esquinas, gramados e trilhas): subdivididas em arestas de até 3 m e assentadas no chão, mantendo a ordem das camadas.
- **Prédios, casas e a estação Dundas West:** ficam nivelados sobre o ponto mais alto do chão sob a planta, como no parque (spec 0011), com um embasamento até abaixo do ponto mais baixo. Nada avança sobre a calçada.
- **Estação Keele:** o tabuleiro fica nivelado na porta do pavilhão principal, mantendo o vão sobre a Keele St. A oeste ele entra na encosta, onde o chão sobe 8 m sob ele. Os pilares descem até o chão de cada um.
- **Objetos sobre o chão:** mobiliário, sinais, postes, árvores, carros, portão, estação High Park, letreiro e aura ficam no chão do próprio ponto. A personagem, a câmera, os rótulos e os bloqueios de câmera usam o mesmo `at()`.
- **Perfil medido na Bloor:** −2,2 m a oeste, 0 m no portão, −11,9 m em Keele e +0,1 m em Dundas West. A rampa mais forte, cerca de 5 %, fica abaixo dos 8 % que o teste aceita.
- **Sem dados de relevo:** se o arquivo faltar ou for inválido, a cena volta ao chão plano (aviso no console).

**Validação:** novos testes em `tests/toronto-ground.test.js`: zero e recorte do relevo, perfil da Bloor, malha igual a `at()`, superfície assentada com o mesmo contorno, faixa de altura dos prédios e precedência e posição das calçadas. Resultado: `npm test` com 273 testes mais 12 do importador, e o build do Pages verificado.

### Iteração: direção da personagem no mapa (pedido do usuário)
- O ponto "Você" do mapa ganhou uma ponta de seta para onde a personagem está virada (`avatar.root.rotation.y`, com a mesma convenção de `movement.js`: frente = (−sen, −cos) em x/z). Com o norte para cima, dá para saber se ela está indo para cima, para baixo ou para os lados.
- O mapa é modal e a personagem fica parada enquanto ele está aberto, por isso a seta é desenhada ao abrir, como o resto do mapa.

### Pendências
- Carros e o mobiliário largo seguem o chão pelo ponto de apoio, sem inclinar (até cerca de 10 cm nas pontas na rampa de 5 %).
- Os trilhos de superfície da Linha 2 ainda não viram barreira: a personagem pode andar sobre o leito, onde ele não está sob o tabuleiro.
- Faltam abrigos próprios nas alças de ônibus.
- Falta cruzar Centreline e 3D Massing com o OSM (o Sidewalk Inventory já é usado).
- No desktop High, o pico vai a 3,7 M triângulos (a 0017 tinha 3,0 M), com p99 de 33 ms em alguns trechos.
- Cerca de 28 cargas e 29 descartes de setor por trecho de 730 m: setores atrás dela saem e alguns voltam nas curvas da rota. A histerese pode ser ajustada.
- O mobile Balanced chega a 239 ms numa montagem de setor (CPU 4×). Etapas menores dentro do entorno ainda reduziriam esse pico.

## Notas posteriores

- A [0084](0084-minimapa-web.md) reutiliza esta cartografia no minimapa e amplia o diálogo aberto pela tecla M.
*(append-only)*

- **2026-12-10 · spec 0019 (V4):** o corredor jogável continua a leste de Dundas West até a Union Station. O que muda aqui:
  - o recorte HRDEM passa a ser a caixa do corredor (`terrainBox`), que contém o entorno desta spec; o chão vira uma malha por setor mais um chão distante grosso;
  - a borda leste do recorte jogável deixa de ser borda: a caminhada segue pelos setores jogáveis do corredor quando montados;
  - a mensagem de chegada em Dundas West não diz mais que o passeio termina ali;
  - um prédio do entorno pertence ao setor do seu centro (o teste de proximidade passou do primeiro vértice para o centro: os quarteirões do centro têm centenas de metros);
  - `STOREY` ganha o tipo `civic` (estações, universidade, prédios públicos).


- 2026-12-10 · [0041](0041-acabamento-de-cruzamentos.md) — A tinta das faixas de pedestres acompanha o HRDEM, com interrupções onde a travessia sai da pista.
- 2026-12-10 · [0043](0043-distrito-da-cn-tower.md) — O filtro `underground()` ganha uma exceção explícita para quatro vias (Lower Simcoe St e suas calçadas sob a ferrovia, `tunnel=yes` no OSM): são passagem ao ar livre e a rota a pé da Front à Bremner. Os túneis da York e da Bay não mudam.
- 2026-12-17 — Spec 0072: o HRDEM da cena Toronto foi estendido ao sul na mesma malha de 8 m; linhas antigas inalteradas.

- 2026-12-17 (spec 0072): na orla, meios-fios que passariam sobre os trilhos do bonde são cortados (`kerbsOffTracks`).
- 2026-12-21: a spec 0101 separa o download da fila de construção dos setores e constrói primeiro o que ela alcança primeiro.

## Notas posteriores · 0117

A [spec 0117](0117-personagem-sentado-no-tim-hortons.md) substitui a figura procedural ambiental junto ao Tim Hortons pelo personagem sentado fornecido pelo dono e pertences autorais, carregados e descartados com o setor da Broadway.
