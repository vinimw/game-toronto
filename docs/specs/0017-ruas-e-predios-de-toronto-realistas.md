# 0017 · Ruas e prédios da cena Toronto mais realistas (Bloor St W, High Park Ave e estação)

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** render, mapa-dados, assets, performance
- **Depende de:** 0015 (cena Toronto real, dados `toronto-city`, rota portão → estação, colisões), 0016 (árvores do parque e letreiro na cena Toronto), 0004 (prédios genéricos do parque continuam iguais), 0001 (origem única, separação dados × arte)
- **Afeta:** 0015 (arte das ruas e dos prédios da cena Toronto; decisão 3 "ruas urbanas por dados" é estendida, não trocada), `tools/import_toronto_city.py` e `public/data/toronto-city.osm.json` (mais pontos e partes de prédio), `src/city-streets.js`, `src/toronto-scene.js`, `src/world.js` (só com `dataset==='toronto-city'`), novo `src/toronto-buildings.js` e `src/toronto-street-art.js`, `src/main.js` (link de dev `?city=x,z,yaw`). O High Park não muda.
- **Specs lidas antes de começar:** 0001, 0002, 0004, 0013, 0015, 0016

## Contexto
O usuário acha que as ruas e prédios da cena Toronto (portão do High Park → estação High Park, PR 25/26) não parecem reais. Hoje o chão é todo gramado, as ruas são faixas bege sem pintura, não há calçadas de concreto, e os prédios são caixas com janelas repetidas, de cores aleatórias.

## Referências (só consulta, nada copiado para o projeto)
Imagens de rua públicas do Mapillary (CC BY-SA, autor `tallcoleman`, 2025–2026) e fotos do Wikimedia Commons (CC BY-SA) da estação. O `AGENTS.md` proíbe raspar dados ou imagens do Google Maps, por isso o Street View não foi usado. O que se vê nas imagens:
- **Bloor St W:** asfalto escuro remendado; linha central dupla amarela; uma faixa por sentido (duas na aproximação da High Park Ave); ciclovia nos dois lados, separada por meio-fio baixo de concreto e balizadores brancos (flex posts), com pictograma de bicicleta; pintura verde nos cruzamentos; estacionamento paralelo no lado norte a leste da High Park Ave. Faixas de pedestre "ladder" brancas. Calçadas largas de concreto em placas.
- **Semáforos de Toronto:** caixas amarelas com moldura preta, em postes cinza; focos de pedestre (mão / boneco).
- **High Park Ave:** asfalto com linha central amarela; faixas largas de grama entre o meio-fio e a calçada; árvores grandes; casas de tijolo; torres residenciais de concreto claro com sacadas.
- **Prédios da Bloor (lado norte):** sobrados comerciais de tijolo vermelho-marrom de 2 a 3 andares, com vitrine no térreo, faixa de letreiro escura e janelas duplas com verga de pedra; prédios de apartamento de tijolo de 3 a 4 andares com sacadas, empenas curvas e meia-madeira tudor no 5 High Park Ave; muros baixos de pedra nos jardins da frente.
- **Estação:** base de tijolo, faixa de vidro e faixa azul e branca com "HIGH PARK". O GLB da 0015 continua.

## Decisão
1. **Mais dados do mesmo OSM arquivado** (mesma origem e mesmo SHA de origem, ODbL). O importador passa a guardar:
   - lojas e serviços (`shop=*`, `amenity=cafe/restaurant/ice_cream/pharmacy/dentist`, com nome);
   - `amenity=bicycle_parking` e `amenity=post_box`;
   - `building:part` com `building:levels`/`building:min_level`, para as torres terem a altura e o escalonamento reais, em vez do volume único de 4 andares.
2. **Superfícies da rua** (`src/toronto-street-art.js`), só na cena Toronto:
   - asfalto com textura procedural (grão, remendos e fissuras) nas larguras que já valem hoje;
   - calçadas de concreto em placas com juntas nas linhas `footway=sidewalk` e nas travessias;
   - pintura conforme as tags: linha dupla amarela nas vias com `lanes>=2` de classe `primary`/`tertiary`; tracejado branco entre faixas do mesmo sentido (`lanes:forward=2`); ciclovia (`cycleway*=track/lane`) com linha branca, pictograma e, onde `cycleway:separation:*=kerb;flex_post`, meio-fio separador e balizadores brancos; pictograma "sharrow" onde `cycleway=shared_lane`; linha de retenção antes das travessias semaforizadas;
   - o meio-fio atual de `city-streets.js` continua.
3. **Mobiliário a partir do OSM, com forma de Toronto:**
   - semáforos com caixas amarelas e braço sobre a pista nos postes veiculares;
   - os 10 `street_lamp` como postes de concreto com braço e luminária "cobra head";
   - poste com placa da TTC em cada `bus_stop` e abrigo de vidro onde `shelter=yes` (fora da cobertura da estação);
   - paraciclos "post and ring", caixa vermelha dos correios, bancos e lixeiras nos pontos mapeados;
   - as árvores OSM `leaf_type=needleleaved` viram coníferas; as outras usam o modelo de bordo do parque.
4. **Prédios de Toronto** (`src/toronto-buildings.js`), no lugar do gerador genérico só nesta cena. Cada prédio cai num tipo, inferido das tags e da posição:
   - **comercial de rua:** frente para a Bloor, até 4 andares, ou com loja mapeada dentro;
   - **apartamento de tijolo:** `apartments` baixo;
   - **torre:** 8 andares ou mais, ou partes;
   - **casa:** `house`.

   Materiais em texturas de canvas geradas em tempo de execução, sem arquivos novos: tijolo com argamassa, vitrine com caixilho, janelas com verga e peitoril, concreto de torre com faixas de sacada. A fachada da frente (a aresta mais próxima da rua) recebe vitrine, toldo e letreiro com o nome OSM da loja (texto simples, sem logotipo). Há cornija e platibanda. Tudo é mesclado em poucas malhas por material.
5. **Link de dev** `?city=x,z,yaw`, que abre a cena Toronto com a personagem nesse ponto, como o `?at=` faz no parque.
6. **Desempenho:** quatro perfis. No Low, texturas menores e sem toldos e balizadores extras. Meta de chamadas de desenho igual ou menor que a da 0016 mais cerca de 15.

### Pendente de aprovação (conflito com a 0015)
A 0015 (decisão 3 e alternativas) proíbe mobiliário e árvores "sem dado". Postes de madeira com fios, a iluminação da calçada sul da Bloor e as árvores das faixas de grama da High Park Ave não estão no OSM. Este item só entra se o usuário aprovar, como arte rotulada "ilustrativo". Até lá, a 0017 fica só com o que tem dado.

## Alternativas consideradas
- **Mexer no gerador genérico (`building-facade.js`):** mudaria o parque inteiro (0004); descartado, a arte nova é só da cena Toronto.
- **Texturas fotográficas (Street View/Mapillary):** proibido (licença / AGENTS.md); as texturas são procedurais.
- **GLBs de prédio feitos à mão:** sem Blender nesta máquina e fora de escala para ~40 prédios.
- **Alargar as vias:** as larguras atuais já batem com as calçadas OSM (Bloor: calçada a cerca de 7 m do eixo); mudar mexeria na rota e nas colisões.

## Impactos e riscos
- Mais vértices e texturas na cena Toronto; medir nos quatro perfis com `station-export.mjs`.
- O arquivo de dados cresce poucos KB; o teste de proveniência continua valendo (mesmo SHA de origem).
- Nada novo colide na rota portão → estação; os testes de rota continuam.
- O parque não muda: o código novo só roda com `dataset==='toronto-city'`.

## Resultado
Branch `feat/toronto-city-realism`, a partir de `origin/main` 371255f (com 0015 e 0016).

**Dados** (`tools/import_toronto_city.py`, mesmo arquivo OSM arquivado e mesmo SHA de origem):
- 8 lojas mapeadas (`storefront`): I.D.A., Garden Foods, Lafayette Cafe, La Diperie Ice Cream, High Park Pharmacy, Pacific Dental, Rabba e Holdengrace. Uma loja entra quando está dentro de um prédio que alcança a cena, mesmo que o nó fique fora do recorte.
- 11 paraciclos, 1 caixa de correio e 15 `building:part` com andares e andar mínimo.
- O `toronto-city.osm.json` foi de 61 para 68 KB.

**Ruas** (`src/toronto-street-art.js`, só na cena Toronto):
- Asfalto com textura procedural e calçadas de concreto em placas de 1,5 m. As larguras das vias são as mesmas de antes, então a rota e as colisões não mudam.
- 71 linhas pintadas: dupla amarela na Bloor e na High Park Ave, tracejado branco entre faixas do mesmo sentido e linhas de ciclovia.
- 9 trechos verdes tracejados nas bocas de rua, 6 linhas de retenção nas travessias semaforizadas e 30 pictogramas (bicicleta e sharrow na High Park Ave).
- 104 segmentos de meio-fio separador com balizador branco, só na Bloor, onde a tag é `track` ou `kerb;flex_post`. No Low, sem balizadores.
- Mobiliário em lote (3 a 4 chamadas):
  - semáforos de caixa amarela com moldura, braço sobre a pista nos postes veiculares e focos de pedestre (mão e boneco);
  - postes de concreto com luminária "cobra head" nos `street_lamp`;
  - postes TTC com placa (texto genérico "TTC" e linhas do `route_ref`, sem logotipo);
  - paraciclos, bancos, lixeiras de três frações e a caixa vermelha dos correios;
  - bike share com bicicletas.
- As árvores OSM `needleleaved` viram coníferas.
- O meio-fio de `city-streets.js` continua; ele ganhou as opções `furniture:false` e `kerbTop`.

**Prédios** (`src/toronto-buildings.js`):
- 42 prédios: 29 walk-ups de tijolo com varandas empilhadas e entrada de pedra, 9 torres, 1 comercial de rua, 1 cobertura (`building=roof`) e 2 casas. As casas continuam no gerador comum.
- Texturas de canvas com máscara: só o tijolo, o concreto e a faixa de letreiro recebem a cor do prédio; vidro e pedra não. São tijolo com janelas de guilhotina, verga e peitoril, vitrine com faixa de letreiro, e torre de concreto com sacadas.
- Lajes de sacada em 3D nas faces longas das torres, cornija, platibanda com capa de pedra e toldos nas lojas de comida e conveniência.
- Letreiros com o nome OSM vêm de um atlas (5 letreiros).
- Altura real: as torres não têm mais o teto de 42 m. O 35 High Park Ave chega a 31 × 2,85 m, e o 283886260, sem `levels`, chega a 25 andares pelas partes.
- 6 chamadas para todos os prédios, contra cerca de 2 por prédio antes.

**Ambiente:** novo preset `toronto-city`, com o ar mais limpo (névoa de 150 a 620 m, antes 62 a 267) e a grama mais natural. O link de dev `?city=x,z,yaw` foi adicionado.

**Caminhada real** (`tools/review/station-export.mjs`; celular emulado com CPU 4×): os quatro perfis passaram, com 0 erros, 0 requisições falhas, 0 pop-ins e 0 paradas.

| Perfil | FPS ida / volta | p99 (ms) | Draw calls máx. (0016) | Triângulos máx. (0016) | Cena pronta |
| --- | --- | --- | --- | --- | --- |
| desktop High | 59,6 / 59,3 | 16,8 / 33,3 | 124 (192) | 0,96 M (0,87 M) | 1,2 s |
| desktop Balanced | 60 / 60 | 16,8 | 121 (150) | 0,94 M (0,87 M) | 1,1 s |
| mobile Balanced (emulado) | 60 / 60 | 16,8 | 120 (123) | 0,93 M (0,86 M) | 2,3 s |
| mobile Low (emulado) | 60 / 60 | 16,8 | 73 (93) | 0,39 M (0,33 M) | 2,4 s |

**Testes:**
- `tests/toronto-realism.test.js` (3): pintura pelas tags; mobiliário só em nós mapeados e nunca na rota; andares e partes vindos do OSM e lojas mapeadas.
- 1 teste Python novo no importador.
- `npm test` passa com 256 testes JS e os testes Python. `npm run build` e `check-pages-dist` também passam.

**Comparação com a referência:** 4 poses casadas com imagens Mapillary (antes = `origin/main`, depois = esta branch), fora do Git, na pasta de notas da sessão (`city-realism/index.html`).

**Ficou de fora / limitações:**
- O abrigo `shelter=yes` do ponto 14025359239 não aparece, porque cairia sobre a rota mapeada da plataforma. O poste TTC continua. O outro ponto com abrigo fica sob a cobertura da estação.
- Postes de madeira, fios, iluminação da calçada sul da Bloor e árvores das faixas de grama da High Park Ave: pendentes de aprovação (conflito com a 0015, ver acima).
- Prédios sem `building:levels` seguem o padrão do projeto: `yes` = 2 andares, `apartments` = 4. Alguns são mais altos na realidade.
- O nó "High Park Pharmacy" (8,1; −159,6) põe uma vitrine no 5 High Park Ave. As imagens sugerem que a farmácia com esse nome é a I.D.A. perto da Quebec Ave; foi mantido como está no OSM.
- O estacionamento paralelo da Bloor não tem tag e não foi desenhado.
- A cena continua plana. Nenhum aparelho físico foi testado.

### Iteração 2: faixas contínuas e carros (pedido do usuário, 2026-12-10)
O usuário gostou do resultado, mas apontou faixas "quebradas" e pediu carros nas ruas. Mesma spec, mesma branch.

- **Causa das faixas quebradas:** a Bloor é formada por 6 vias OSM com tags diferentes (2 faixas; 3 com faixa de conversão à esquerda), e uma delas está desenhada no sentido contrário. Cada via era pintada sozinha, então a linha central pulava de lado em cada emenda e sobravam pedaços curtos nas bordas dos cruzamentos.
- **Correção:**
  - as vias de cada rua (mesmo nome) viram uma cadeia contínua, com a orientação acertada (vias invertidas trocam `forward`/`backward` e esquerda/direita);
  - a linha central e as bordas de faixa fazem uma transição suave de 15 m de cada lado da mudança de tags;
  - pedaços de linha com menos de 1,5 m e separadores isolados são descartados.
- **Carros** (`src/toronto-traffic.js`): comportamento, não geografia, por isso ilustrativos. Os trajetos são a faixa mais externa de cada sentido e as duas conversões à direita entre a High Park Ave e a Bloor, que não cruzam outro fluxo. Quem converge para a Bloor espera uma brecha. A 0015 deixou NPCs fora do escopo dela; agora é o usuário quem pede.
  - **Em movimento:** carros procedurais de baixo polígono (sedã, hatch, SUV e táxi), em InstancedMesh (uma chamada por modelo). Andam nos centros das faixas que as tags definem, nos dois sentidos da Bloor e da High Park Ave, com a conversão High Park Ave ↔ Bloor no cruzamento. Mantêm distância do carro da frente e **param para a personagem** quando ela está na frente deles, na pista ou na faixa de pedestres. Aparecem e somem nas bordas dos dados.
  - **Estacionados** só onde o OSM marca `parking:lane=parallel`, que é a Gothic Ave, longe de cruzamentos, travessias e entradas de garagem.
  - (Revisto na segunda rodada, abaixo: os carros em movimento agora também são sólidos.) Os carros param antes da personagem.
  - No perfil Low, metade dos carros.

Segunda rodada de pedidos do usuário no mesmo dia: linhas que ainda pareciam erradas, carro atravessável, carros, prédios e calçadas simples demais, e partes do mapa vazias.

- **Linhas:**
  - as bordas, o centro e a largura das faixas agora são uma média móvel de ±15 m ao longo da cadeia. Antes eram duas transições que se sobrepunham num trecho da Bloor com menos de 30 m e faziam a linha amarela dar um degrau;
  - cada tracejado é um segmento reto, para não entortar dentro da transição.
- **Carro sólido:** cada carro em movimento é um obstáculo orientado na grade de obstáculos, atualizado a cada quadro. A personagem não atravessa mais os carros, e os carros continuam parando antes dela.
- **Modelos dos carros:**
  - perfil lateral extrudado com bordas arredondadas e caixas de roda;
  - teto de vidro com teto e colunas pintados;
  - pneus com calota, faróis, lanternas, grade, retrovisores e placas;
  - cerca de 1.100 triângulos por carro, quatro modelos, uma chamada de desenho por modelo.
- **Prédios:**
  - peitoris e vergas de pedra em 3D, alinhados às janelas da textura de tijolo (fora do perfil Low);
  - faixa de base em pedra;
  - cobertura em manta clara com máquinas e tubos de ventilação no telhado.
  - Corrigido um erro da primeira iteração: o letreiro da loja aparecia espelhado em algumas fachadas.
- **Calçadas:** piso tátil amarelo onde cada travessia mapeada encontra a calçada (20 placas).
- **Árvores do bosque:** a área que o OSM mapeia como `natural=wood` (cerca de 6.200 m² ao sul da Bloor, a leste) ganhou cerca de 107 árvores em grade irregular, longe de caminhos e ruas. O bosque é dado do OSM; a posição de cada árvore é ilustrativa.
- **Mapa "vazio":** o recorte atual tem só 36 prédios no OSM e todos já são desenhados. Os gramados entre as torres da High Park Ave são reais. Preencher mais exigiria:
  - baixar um recorte maior do OSM, com prédios e árvores além das bordas da cena, como pano de fundo;
  - ou usar outra fonte aberta, como o inventário de árvores de rua da prefeitura de Toronto.
  - Os dois são downloads novos e ficam **pendentes de aprovação do usuário**. Árvores ou casas sem dado continuam fora, pela 0015.

**Resultado da iteração 2:**

- `npm test`: 258 testes de JS mais os de Python passam; build e `check-pages-dist` passam.
- `station-export`: os quatro perfis passam, sem travadas, pop-ins ou erros.

| Perfil | FPS mín. | Chamadas de desenho máx. (iteração 1) | Triângulos máx. |
| --- | --- | --- | --- |
| desktop High | 59,4 | 132 (124) | 1,12 M |
| desktop Balanced | 60 | 130 (121) | — |
| mobile Balanced (emulado) | 60 | 129 (120) | — |
| mobile Low (emulado) | 60 | 77 (73) | 0,44 M |

### Iteração 3: entorno real com dados abertos (aprovado pelo usuário, 2026-12-10)
O usuário aprovou baixar mais dados para preencher o mapa com casas e árvores reais.

- **Fontes novas** (arquivadas em `tools/data/`, com URL, data e sha256):
  - **OSM, recorte maior** (`toronto-context.osm-source.json.gz`), via Map API: bbox -79.4740,43.6505,-79.4570,43.6590, cerca de 1,4 × 0,95 km, licença ODbL 1.0.
  - **Árvores de rua da prefeitura de Toronto** (`toronto-street-trees.json.gz`): conjunto "Street Tree Data" do Toronto Open Data, recurso atual, filtrado pela ward 04 e recortado pela mesma bbox. Licença Open Government Licence – Toronto, com atribuição; é a fonte "Toronto Open Data compatível" que o `AGENTS.md` permite. Ficam só o id, a posição, a espécie e o DAP. O endereço do imóvel é descartado.
- **Decisão:**
  - **Fora do recorte jogável:** o importador gera uma camada `context` com prédios, ruas, calçadas e bosques do recorte maior. A cena desenha essa camada como pano de fundo, sem colisão, porque a personagem não sai do recorte da 0015.
  - **Casas** (`house`, `detached`, `semidetached_house`, `terrace`): paredes da planta do OSM e telhado de duas águas sobre o retângulo orientado da planta.
  - **Demais prédios** do entorno: o mesmo construtor da cena (tipos da 0017).
  - **Árvores:**
    - as da prefeitura entram onde estão: dentro da cena como árvores sólidas, fora como pano de fundo;
    - o tamanho da copa sai do DAP e a forma (folhosa ou conífera) da espécie;
    - uma árvore a menos de 3 m de uma árvore do OSM é a mesma e não se repete;
    - árvores que cairiam no caminho até a estação ficam de fora e são contadas.
  - O entorno não muda nenhuma decisão da 0015 sobre a área jogável. Só acrescenta dados reais em volta.
- **Performance:**
  - árvores do entorno em InstancedMesh (copa e tronco: duas chamadas de desenho);
  - casas e ruas do entorno em lotes mesclados;
  - no perfil Low, só o entorno a até 220 m do centro da cena.

**Resultado da iteração 3:**

- **Entorno importado:**
  - 1.330 prédios, dos quais 1.071 são casas;
  - 189 trechos de rua e 462 de calçada ou caminho, cortados na borda da cena;
  - 8 bosques;
  - 268 árvores do OSM e 2.933 árvores de rua da prefeitura. Dessas, 605 estão dentro da cena e 115 foram descartadas por já estarem mapeadas no OSM (até 3 m).
- **Dentro da cena:** cerca de 600 árvores da prefeitura ficam sólidas. As que caem a menos de 1,3 m do caminho até a estação ou a menos de 3 m de uma árvore da borda do parque, do portão ou do bosque ficam de fora.
- **Atribuição:** o rodapé mostra "árvores de rua: Toronto Open Data (Open Government Licence – Toronto)" junto com a do OSM.
- **Dados pessoais:** o arquivo do OSM foi gravado sem `user`, `uid`, `changeset`, `timestamp` e `version`; as árvores, sem endereço. Os dois pontos têm teste.
- **Testes e checagens:** `npm test` (260 testes de JS mais os de Python, incluindo a reprodutibilidade do entorno) passa, assim como o build e o `check-pages-dist`.
- **`station-export`:** os quatro perfis passam, sem travadas, pop-ins ou erros.

| Perfil | FPS mín. | Chamadas de desenho máx. | Triângulos máx. (iteração 2) |
| --- | --- | --- | --- |
| desktop High | 59,4 | 152 | 2,12 M (1,12 M) |
| desktop Balanced | 60 | 144 | 1,74 M |
| mobile Balanced (emulado) | 60 | 143 | 1,73 M |
| mobile Low (emulado) | 60 | 90 | 0,48 M (0,44 M) |

- **Limitações:**
  - os telhados das casas são de duas águas sobre o retângulo da planta, e as cores das paredes são ilustrativas;
  - o pano de fundo não tem colisão;
  - os triângulos quase dobraram no desktop. O mobile Balanced só foi testado em emulação e precisa de um teste em aparelho real.
  - Se pesar, o primeiro corte é reduzir o raio do entorno no Balanced, como já se faz no Low (320 m).

**Correção crítica (relato do usuário, 2026-12-10):**

- **Sintoma:** correndo na frente de um carro, ele freava mas não parava a tempo, passava por cima da personagem e ela ficava presa dentro do obstáculo do carro, sem conseguir andar até recarregar o jogo.
- **Correção:**
  - **Parada absoluta:** a cada passo, o carro só avança se a nova posição não o aproximar da personagem a menos de 0,5 m. Se aproximar, ele para na hora, mesmo sem frenagem suficiente.
  - **Nunca presa:** um carro que já esteja sobreposto à personagem não entra na grade de obstáculos enquanto ela estiver dentro dele. Assim ela sempre consegue sair. Um carro ao lado dela continua sólido.
  - **Sem surgir em cima:** nenhum carro aparece a menos de 12 m da personagem.
- **Testes:** cenário "pular na frente de cada carro em movimento", com cinco sementes, e o caso de sair de dentro de um carro, via `syncObstacles`.
- **Impasse encontrado na caminhada automática** (desktop Balanced, volta pela travessia do portão): o carro parava com a personagem ao lado da frente, e cada um bloqueava o outro.
  - O carro agora só espera quando ela está **à frente do para-choque, perto da rota dele nos próximos 25 m**, com curvas incluídas, e não ao lado da carroceria.
  - A parada absoluta só age se o movimento **aproximar** a carroceria dela a menos de 0,45 m; o raio da personagem é 0,35 m.
  - Teste novo: um carro com ela ao lado segue em frente sem encostar.

### Iteração 4: árvores com os modelos do High Park e espécies novas (pedido do usuário, 2026-12-10)
O usuário pediu as mesmas árvores do High Park nas ruas, com permissão para diminuir um pouco a quantidade, e modelos 3D diferentes.

- **Modelos do parque (GLB, 0006 e 0016):**
  - bordos (`maple-43`, `maple-79`) e carvalhos (`oak-31`, `oak-67`) onde a espécie da prefeitura é bordo ou carvalho, dentro da cena e no primeiro anel do entorno;
  - a altura sai do DAP;
  - "Crimson King" e afins recebem tom arroxeado na cor de instância.
- **Espécies novas, procedurais em código** (`src/toronto-tree-models.js`), com tronco, galhos e copa em blocos com sombreado de vértice:
  - abeto e pinheiro (coníferas);
  - colunar, para ginkgo e pereira;
  - aérea, para honey locust;
  - em taça, para olmo e freixo;
  - arredondada, para tília e as demais.
  - Cada uma tem uma versão leve para o fundo distante.
- **Menos árvores:**
  - espaçamento mínimo entre troncos, mantendo as de maior DAP: 3,5 m na cena e no anel próximo, 7 m no fundo distante;
  - no perfil Low, só modelos procedurais leves.
- **Até os GLBs carregarem**, as árvores de bordo e carvalho aparecem com o modelo procedural equivalente, como já se faz com a estação (massa até o modelo chegar).

**Resultado da iteração 4:**

- **Modelos do parque nas ruas:** bordos e carvalhos da prefeitura usam os GLBs do High Park via `buildEdgeForest`, o mesmo código das árvores da borda do parque.
  - Onde: no High, na cena e num anel de 150 m; no Balanced, só na área jogável; no Low, nenhum.
  - Até os GLBs chegarem, fica no lugar o modelo procedural `round`.
- **Espécies novas** (`toronto-tree-models.js`):
  - seis modelos procedurais: `round`, `vase`, `locust`, `columnar`, `spruce` e `pine`, cada um com versão próxima e distante;
  - a copa recebe a cor de instância e o tronco mantém a cor própria.
  - As árvores OSM da própria cena também passaram a usar esses modelos.
- **Menos árvores:**
  - o inventário da prefeitura traz registros quase duplicados: 476 das 605 árvores da cena têm outra a menos de 0,5 m;
  - o espaçamento mínimo resolve isso: 3,5 m na cena e no anel próximo, 7 m no fundo;
  - resultado: cerca de 134 árvores sólidas na cena (antes ~600), 453 de 533 no anel próximo e 1.320 de 2.063 no fundo.
- **Testes:** `npm test` passa (262 testes de JS mais 11 de Python), incluindo o teste novo de espécie, desbaste e modelos. O build passa.
- **`station-export`:** passa em todos os perfis, sem travadas, pop-ins ou erros.

| Perfil | FPS mín. | Chamadas máx. | Triângulos máx. (iteração 3) |
| --- | --- | --- | --- |
| desktop High | 59,3 | 182 | 3,23 M (2,12 M) |
| desktop Balanced | 60 | 169 | 2,12 M (1,74 M) |
| mobile Balanced (emulado) | 60 | 169 | ≈2,1 M* (1,73 M) |
| mobile Low (emulado) | 60 | 94 | 0,61 M (0,48 M) |

\* O mobile Balanced foi medido com 2,22 M antes do último corte (GLBs só na área jogável). Esse corte foi verificado no desktop Balanced, que usa o mesmo caminho de qualidade.

- **Limitações:**
  - os modelos procedurais são estilizados em blocos e não imitam o detalhe dos GLBs;
  - os triângulos subiram em todos os perfis. O FPS se manteve, mas o mobile só foi testado em emulação.
  - Se pesar em aparelho real, o próximo corte é desbastar mais o fundo no Low.

### Ferramenta de teste: modo rápido da caminhada (pedido do usuário, 2026-12-10)

- **Gargalo medido:** `npm test` leva cerca de 4 s. O `station-export` leva cerca de 10 min:
  - 4 perfis × (ida + volta de ~56 s cada, em tempo real), mais cena, build e capturas.
  - A caminhada precisa ser em tempo real para medir FPS e travadas, então acelerar o relógio não é opção.
- **Decisão:**
  - `--quick` (`npm run review:station:quick`) caminha só os dois perfis extremos e não tira capturas. São o desktop Balanced, onde apareceu o impasse com o carro, e o mobile Low, o menor orçamento. Leva cerca de 4,4 min (medido: 263 s).
  - `--profiles a,b` roda qualquer subconjunto.
  - A rodada completa (`npm run review:station`) continua sendo a verificação antes do PR; o resumo avisa quando a rodada foi parcial.
- **Alternativas descartadas:**
  - perfis em paralelo: disputariam GPU e CPU e falseariam FPS e travadas;
  - relógio acelerado: não mede travadas reais.

### Iteração 5: árvores do "Handpainted Tree Pack" no lugar das procedurais (pedido do usuário, 2026-12-10)

O usuário pediu para trocar as árvores procedurais "meio quadradas" pelos modelos do arquivo `handpainted_tree_pack.glb`, que ele forneceu.

- **Fonte e licença:**
  - "Handpainted Tree Pack", de rudolfs (Sketchfab), **CC-BY-4.0**; os metadados `asset.extras` do próprio GLB declaram autor, licença e URL.
  - A CC-BY exige crédito: ele aparece no rodapé do jogo junto com o OSM e o Toronto Open Data, e em `docs/art/asset-licenses.md`.
- **Decisão:**
  - o script `tools/art/build_toronto_tree_pack.mjs` extrai só as árvores verdes: carvalho 1–2, bétula 1–3, pinheiro 1–3 e abeto 2–3;
  - os galhos mortos, tocos, decalques, chão e a versão de outono ficam de fora;
  - o eixo é convertido de Z para cima para Y para cima;
  - as texturas são reduzidas;
  - o resultado é gravado em `public/assets/north-entrance/toronto-tree-pack.glb`, carregado pelo mesmo gerenciador de assets da estação e dos GLBs do parque.
  - O arquivo de origem não entra no repositório (8,5 MB); o script registra o SHA-256 dele.
- **Mapeamento por espécie:**
  - bordo e carvalho: GLBs do High Park perto (iteração 4) e carvalho do pack no resto;
  - copa arredondada e em taça: carvalho do pack;
  - colunar e honey locust: bétula;
  - pinheiro: pinheiro;
  - abeto: abeto.
- **Os modelos procedurais da iteração 4 deixam de ser desenhados.** Até o pack carregar, as árvores não aparecem; o carregamento é o mesmo da estação.
- **Desempenho:**
  - as árvores do pack têm de 200 a 1.700 triângulos;
  - por isso, as copas largas do fundo (e todas no Low) viram **impostores**: o próprio modelo do pack, renderizado uma vez ao carregar, numa imagem sobre dois planos cruzados (4 triângulos);
  - as coníferas continuam como modelo real, porque já são leves (200 a 290 triângulos);
  - o desbaste é maior (High: 5 m / 10 m; Balanced e Low: 6 m / 12 m);
  - as árvores de fora da cena são divididas por quadrante, para a câmera não desenhar as de trás.

**Resultado da iteração 5:**

- **Pack:** `toronto-tree-pack.glb` tem 1,3 MB (a origem, 8,5 MB), com 10 árvores e 4 texturas de 512 px. Está aprovado no `check-pages-dist`.
- **Ajustes de cor:**
  - as texturas pintadas à mão ficavam escuras sob o nosso sol, então o material é clareado, puxado para o verde;
  - o efeito `leafGlow` dos GLBs do parque amarelava o pack e foi descartado;
  - o impostor usa material sem iluminação, porque a luz já vem na imagem e num material iluminado as faces de trás ficavam pretas.
- **Testes:**
  - `npm test` passa (262 testes de JS mais 11 de Python);
  - o teste de árvores verifica o mapeamento de espécie para modelo existente no pack, o crédito CC-BY nos metadados do GLB e o tamanho do arquivo;
  - o build e o `check-pages-dist` passam.
- **`station-export` completo:** os quatro perfis passam, sem travadas, pop-ins, erros ou requisições falhas.

| Perfil | FPS mín. | Chamadas máx. | Triângulos máx. (iteração 4) |
| --- | --- | --- | --- |
| desktop High | 59,8 | 217 | 3,34 M (3,23 M) |
| desktop Balanced | 60 | 191 | 1,95 M (2,12 M) |
| mobile Balanced (emulado) | 60 | 188 | 1,93 M (≈2,1 M) |
| mobile Low (emulado) | 60 | 101 | 0,59 M (0,61 M) |

- **Limitações:**
  - o pack tem só quatro famílias (carvalho, bétula, pinheiro e abeto), então tília, olmo e honey locust usam o carvalho ou a bétula mais próximos na forma;
  - os impostores parecem planos quando vistos bem de cima;
  - a criação dos impostores usa um contexto WebGL temporário, descartado logo depois;
  - as chamadas de desenho subiram com os quadrantes (+22 no Balanced);
  - o mobile só foi testado em emulação.


### Iteração 6: menos árvores (pedido do usuário, 2026-12-10)

- **Pedido:** diminuir um pouco o número de árvores para aliviar o desempenho.
- **Decisão:** espaçamentos maiores; a regra de manter o tronco maior não muda.
  - Cena: 5 m (antes 3,5 m).
  - Anel próximo e fundo: 7 m / 14 m no High (antes 5 / 10) e 8 m / 16 m no Balanced e no Low (antes 6 / 12).
  - Bosques do entorno: grade de 15 / 18 / 22 m em High / Balanced / Low (antes 10 / 12 / 16).
- **Resultado:**
  - cerca de 20% menos árvores no entorno e 55% menos nos bosques;
  - a cena fica com 127 árvores sólidas (antes 134).
  - `npm test` passa (262 testes de JS mais 11 de Python).
- **`station-export --profiles desktop-high,desktop-balanced,mobile-low`:** todos passam, sem travadas nem erros.

| Perfil | FPS mín. | Chamadas máx. | Triângulos máx. (iteração 5) |
| --- | --- | --- | --- |
| desktop High | 59,7 | 215 | 3,01 M (3,34 M) |
| desktop Balanced | 60 | 191 | 1,90 M (1,95 M) |
| mobile Balanced (emulado, rodada à parte) | 60 | 189 | 1,89 M (1,93 M) |
| mobile Low (emulado) | 60 | 101 | 0,59 M (0,59 M) |

- **Leitura:** o ganho é pequeno no Balanced e no Low, porque as árvores do fundo já eram impostores de 4 triângulos. O peso restante das árvores está nas próximas, que usam o modelo completo:
  - as árvores de rua da cena (~0,19 M);
  - a borda do High Park (~0,23 M);
  - o bosque do parque dentro da cena (~0,16 M).
- **Rodada à parte:** o mobile Balanced foi medido sozinho antes do PR (`--profiles mobile-balanced`), e assim os quatro perfis ficaram cobertos.

## Notas posteriores
*(append-only)*
- 2026-12-10: [0018](0018-bloor-ate-keele-e-dundas-west.md) passa os planos de ruas a uma grade espacial (mesmo resultado, 14 s → 80 ms no recorte novo), estende meio-fio, postes e docas ao recorte inteiro, monta prédios, casas e árvores por setor e compartilha as texturas de canvas entre setores. As árvores de bosque do recorte viram impostores abaixo do High.

- 2026-12-10 · [0041](0041-acabamento-de-cruzamentos.md) — A pintura das ciclovias passa a preencher os conflitos continuamente, os separadores seguem a seção local e os remendos do asfalto ficam mais discretos.

- 2026-12-10 · [0043](0043-distrito-da-cn-tower.md) — Os contornos e partes dos marcos do distrito da CN Tower (e os prédios `building=bridge` do SkyWalk) saem dos prédios genéricos: são desenhados por GLBs gerados em `tools/landmarks/`.

- Nota (2026-12-10, spec 0043, revisão 5): volumes OSM repetidos não são mais desenhados em duplicidade (`trimNested`), volumes elevados (`building:min_level`/`min_height`) começam na altura deles e o plano próximo da câmera no corredor passa a 0,3 m (paredes piscando). Decisões desta spec mantidas.

- Nota (2026-12-11, spec 0043, revisão 7): `building:colour` e `building:material` (glass/concrete) do OSM têm precedência sobre a paleta ilustrativa; prédios contidos em prédios de outro setor são desenhados uma vez (`containers`). Decisões desta spec mantidas.

- 2026-12-22: a [spec 0114](0114-carros-na-bloor.md) leva os carros da Bloor de uma ponta à outra do mapa, um a cada 200 m por sentido.
