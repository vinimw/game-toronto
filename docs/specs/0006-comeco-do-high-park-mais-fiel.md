# 0006 · Começo do High Park mais fiel à referência

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** render, assets, performance
- **Depende de:** 0001 (itens de vegetação, obstáculos e entrada norte), 0004 (luz, sombra única, chão pintado, `leafGlow`), 0005 (preparo e pré-compilação do setor da entrada)
- **Afeta:** `src/north-entrance-art.js`, `src/high-park-streaming.js` (setores `dressing`), `src/world.js` (obstáculos físicos), `docs/art/high-park-north-entrance.md`, `docs/WORLD_STREAMING.md`; 0004 (custo de triângulos e chamadas de desenho do setor da entrada)
- **Specs lidas antes de começar:** 0001, 0002, 0004, 0005

## Contexto
Com a spec 0004 mesclada, o usuário pediu mais fidelidade ao **começo do High Park** (a chegada pelo portão norte), usando `docs/references/target-look.webp` como alvo. As árvores (inclusive as sakuras) ficam como estão. O que separa a chegada da referência é a falta de **mobiliário e vegetação baixa**: dois caminhos vazios cercados de grama lisa e troncos, sem bancos, postes, lixeira, placa, arbustos floridos, pedras nem cerca. A referência mostra exatamente isso, com luz quente e sombras manchadas por cima.

## Decisão
Criar uma camada de **decoração da chegada** (`src/entrance-dressing.js`), montada junto com a arte da entrada norte e feita só de geometria e texturas procedurais (sem arquivos novos em `public/`):

1. **Mobiliário:** bancos de ripas de madeira com estrutura verde-escura, postes de luz com lanterna e bandeiras, lixeiras, uma placa de entrada "High Park" com telhadinho e uma cerca baixa de madeira com tela, no estilo da referência.
2. **Vegetação baixa:** arbustos de cartões de folha (atlas procedural em canvas, `alphaTest`, `leafGlow`) com núcleo escuro opaco, parte deles com flores brancas em cachos; tufos de grama e canteiros de margaridas e flores do campo ao longo das bordas dos caminhos; pedras com musgo.
3. **Posicionamento determinístico** a partir dos caminhos OSM reais (estações ao longo do caminho, lado e afastamento), checando folga de caminhos, prédios, água e troncos, para que nada fique sobre o caminho nem dentro de uma árvore. Cada peça sólida (banco, poste, lixeira, placa, cerca, pedra grande) vira obstáculo físico circular.
4. **Orçamento:** geometria mesclada em poucas chamadas de desenho (sólidos, folhagem, placa e tela), na faixa de milhares de triângulos, sem instâncias por quadro e sem mudar o mapa de sombra.

## Alternativas consideradas
- **Modelos GLB de bancos e arbustos:** descartado. Exigiria arquivos novos em `public/` (barrados pelo `check-pages-dist`) e licenças; a escolha do usuário foi "procedural".
- **Só ajustar cor e luz do chão:** descartado. A 0004 já fez isso; o que falta na cena são objetos.
- **Instanciar cada peça separadamente:** descartado. Muitas chamadas de desenho para um ganho nulo; mesclar é mais barato no celular.
- **Decorar o parque inteiro:** descartado. O pedido é o começo; estender depende de medir FPS em celular.

## Impactos e riscos
- **Desempenho:** poucos milhares de triângulos e 4 chamadas de desenho a mais no setor da entrada; sem sombra projetada pelos arbustos. FPS em celular físico **não foi medido**.
- **Colisão:** novos obstáculos circulares perto do caminho; mantidos fora do eixo caminhável para não bloquear a rota principal.
- **Precisão:** a decoração é cenográfica e ilustrativa, não registra mobiliário real do parque. A placa não reproduz uma placa existente.
- **Carregamento (0005):** as texturas de canvas nascem no momento da montagem do setor; o preparo do setor deve cobri-las para não haver pop-in.

## Resultado
Camada de decoração da chegada, montada junto com a arte da entrada norte (`installEntranceArt`):

- `src/entrance-dressing-plan.js`: plano puro e determinístico a partir dos caminhos OSM 174188399 (calçada principal) e 719504921/1366720320 (estrada de terra à esquerda). Gera 11 peças de mobiliário (4 bancos, 4 postes, 2 lixeiras, 1 placa), 10 vãos de cerca de madeira com tela ao longo da estrada, 40 arbustos (metade florida), 7 pedras, ~70 tufos de grama e ~160 canteiros de flores. Respeita a folga de caminhos, prédios, água e troncos mapeados, e devolve 65 obstáculos físicos (bancos, placa e cerca em retângulo orientado; postes, lixeiras, arbustos e pedras grandes em círculo).
- `src/entrance-dressing.js`: geometria mesclada. Sólidos com cores por vértice e contato escurecido junto ao solo (8,7 mil triângulos, 1 chamada), cartões de folhagem e flores com normais suaves, `alphaTest` e `leafGlow` (4,5 mil triângulos, 1 chamada), a placa com textura de canvas (1 chamada) e a tela da cerca translúcida (1 chamada). Total: 13,2 mil triângulos e 4 chamadas de desenho, contra 1,7 milhão de triângulos e 163 chamadas da cena toda.
- `src/entrance-dressing-textures.js`: atlas de folhas, hortênsia, margaridas e flores do campo, tela e placa, todos desenhados em canvas. Nenhum arquivo novo em `public/`.
- `src/world.js` adiciona os obstáculos junto com os das árvores da entrada. Árvores e sakuras não foram alteradas.
- `tests/entrance-dressing.test.js` (6 testes): plano determinístico, nada sobre caminhos ou troncos, obstáculos únicos e fora da calçada principal, plano vazio sem os caminhos mapeados, orçamento de triângulos e de chamadas.

Verificação: `npm test` (187 passavam nesta etapa), build do Pages e `check-pages-dist` ok; inspeção no navegador (desktop e viewport 1280×720) sem erros novos no console, caminhada de 4 s pela calçada principal sem bloqueio.

Ficou de fora: FPS em celular físico não foi medido; o perfil Low desenha a decoração completa (sem versão reduzida); a cerca acompanha só um trecho; o fundo (colina, sinalização do zoológico) e a vegetação mais densa ao longe seguem abaixo da referência.

### Iteração 2: o percurso inteiro, não só a chegada
O usuário pediu que a decoração fosse além do começo e lembrou que esta é a versão com as cherry blossoms. Mesma spec, mesmo PR.

- `src/park-dressing-plan.js`: o mesmo vocabulário (bancos, postes, lixeiras, arbustos, pedras, tufos, flores) ao longo de **todos** os caminhos de pedestres do recorte, em células de 128 m (169 células). A sequência aleatória de cada caminho é consumida inteira em toda célula, então células vizinhas reproduzem o mesmo resultado. Postes só em caminho pavimentado (`surface` asphalt, concrete, paved ou paving_stones); bancos a cada ~50 m em pavimentado e ~110 m em terra; nada em encostas íngremes.
- Streaming (`src/high-park-streaming.js`): cada célula é um setor (id `park-dressing:ix:iz`, faixa própria `dressing`, carga a 105 m e retenção a 165 m), que entra na carga inicial (`primeSurroundings`) e em `primeArrival`. Os obstáculos físicos entram no `mount` e saem no `dispose`. Materiais e texturas de canvas são **compartilhados** entre células (uma atlas, 4 materiais), então cada célula custa só geometria; a densidade cai em Balanced (70%) e Low (45%).
- Áreas com arte própria ficam de fora: chegada (já decorada à mão), zoológico, parada do Grenadier, Maple Leaf Gardens, margem do lago, marcos do sul e Cherry Hill (com 12 m de margem).
- **Sakuras preservadas:** nada é colocado a menos de 3,2 m de uma sakura (bosque da West Road e Cherry Hill), e nenhuma árvore ou obstáculo existente é tocado (o bloqueio lê a lista de obstáculos físicos do mundo). Perto das sakuras (18 m) os arbustos são sempre floridos e as flores puxam para o rosa, em harmonia com a época das flores. Conferido no navegador no bosque da West Road, na margem do lago e na trilha de Cherry Hill: as sakuras e a arte própria da colina ficaram intactas.
- Medido sobre os dados reais (sem GPU): média de 6,5 mil triângulos por célula, pior caso 20 mil, planejamento e geometria em até ~66 ms por célula.
- `tests/entrance-dressing.test.js` agora tem 11 testes (5 novos: células, determinismo, folga de caminhos, exclusões e obstáculos únicos, bloqueio e rosa perto de sakura, orçamento por célula).

Não medido: FPS em celular físico com vários setores montados ao mesmo tempo (até cerca de 9 células de 128 m ao redor do jogador).

### Iteração 3 — acabamento gráfico

Pedido: a decoração ainda estava simples e com defeitos. Mesma spec (mesmo PR).

- Código dividido em `src/dressing-mesher.js` (acumulador de geometria com tipo de superfície por vértice), `src/dressing-props.js` (bancos com ripas e ferro curvo, postes torneados com lanterna de vidro iluminada, faixas com cauda de andorinha, lixeira com cintas e tampa, placa com telhado e pedras, cerca com mão-francesa, pedras irregulares com musgo no topo) e `src/dressing-foliage.js` (arbustos e cobertura de chão).
- Materiais: grão de madeira, ferro riscado, pedra salpicada e vidro emissivo vêm de um shader sobre as propriedades por vértice (sem texturas novas); a folhagem ganha manchas largas de luz e sombra para que dois arbustos não pareçam iguais; folhas com nervuras e brilho de borda na atlas.
- Sombra de contato: decalques suaves sob arbustos, pedras e mobiliário (1 draw call extra), sem passe de sombra.
- Tufos de grama com lâminas curvas independentes (menos espetados); densidade por célula limitada pelo comprimento de caminho para não pesar em trechos longos.
- Orçamento medido: chegada ~16,7 mil triângulos em 5 draws; células em média 8,7 mil, pior caso 19,4 mil, até 3 draws. Testes (192) e build passam. Conferido no navegador na chegada, numa célula distante e no bosque de sakuras.

Não medido: FPS em celular físico; perfil Low não conferido visualmente.

### Iteração 4 — água e caminho até Cherry Hill

Pedido: ajustar a água e detalhar mais o caminho da chegada, passando pelo primeiro bosque de sakuras, até a Cherry Hill. Mesma spec (mesmo PR).

- **Água** (`src/grenadier-pond.js`, `src/world.js`): o shader agora reflete um céu (azul no alto, claro no horizonte, com manchas de nuvem), tem corpo verde-azulado mais profundo, ondulação em três escalas e brilho do sol em pontos; o mesmo material vale para todos os lagos do mapa (antes só o Grenadier Pond). No Grenadier Pond, a faixa de águas rasas (mais verde, translúcida) e uma linha fina de espuma acompanham a margem, e há vitórias-régias em grupos, algumas com flor rosa.
- **Caminho até Cherry Hill** (`src/scenic-route.js`): as 21 vias OSM do trajeto portão norte → primeiro bosque → Cherry Hill (~1,36 km, calculado com `planParkConnection` e guardado como dado porque a busca leva segundos) recebem mais bancos e postes e peças novas: placas de trilha, mesas de piquenique, troncos caídos, canteiros de flores com pedrinhas e moitas de flores silvestres com tufos e arbustos nos campos abertos. Fora do trajeto nada disso aparece.
- Peças novas em `src/dressing-props.js` (`signpost`, `table`, `log`, `bed`); obstáculos físicos para mesas e troncos.
- Pedras com menos musgo e malha mais suave; núcleo dos arbustos mais claro.
- Medido: células do trajeto continuam abaixo de 30 mil triângulos e 3 draws; testes (193) e build passam. Conferido no navegador: lago e margem, trecho entre o bosque e a Cherry Hill.

Não medido: FPS em celular físico; Low não conferido visualmente.

### Iteração 5 — água e margem mais reais

Pedido: a água ainda estava simples (lago pequeno com paredão marrom reto e superfície lisa). Mesma spec (mesmo PR).

- **Margem** (`src/water-edge.js`, `src/high-park-terrain.js`): o paredão vertical marrom virou um barranco inclinado com gradiente de cor (grama, solo, lama úmida), com inclinação proporcional à altura; os contornos grosseiros do OSM dos lagos pequenos são arredondados (Chaikin) para a água, o corte do terreno e a margem, sem mexer no polígono de colisão.
- **Água rasa e espuma:** faixas translúcidas verde-azuladas a partir da linha d'água e uma linha de espuma que pulsa com o relógio, em todos os lagos.
- **Plantas:** juncos nas águas rasas e vitórias-régias (algumas com flor) nos lagos; o Grenadier Pond mantém seus juncos e arbustos de margem.
- **Movimento** (`src/grenadier-pond.js`): o shader da água passa a ter ondas viajando em duas direções sobre o ruído, ondulação mais rápida e brilho do sol; o material vale para todos os lagos.
- Testes (197) e build passam; conferido no navegador no lago pequeno do jardim e na margem do Grenadier Pond. O movimento foi conferido pelo código (relógio compartilhado), não por captura.

Não medido: FPS em celular físico; Low não conferido visualmente.

## Notas posteriores
*(append-only)*

- 2026-12-09: a spec [0010](0010-zoo-e-objetos-mais-bonitos.md) reutiliza o mesher, o `propsFinish` (com o novo tipo `fur`), `bushCards`, `rock` e `buildWaterEdge` desta spec para o zoo.
- 2026-12-09: a spec [0015](0015-do-high-park-a-estacao-a-pe.md) leva a caminhada para além do portal norte. O segundo pilar do portão (posicionado por foto) fica a 0,3 m da calçada OSM 1507795250, então a rota de revisão e o mapa passam pela abertura de pedestres entre os pilares 0 e 1. A arte e a colisão do portão não mudaram. O dressing da entrada não entra na área urbana ao norte da Bloor.
- 2026-12-09: com a revisão "cena Toronto" da [0015](0015-do-high-park-a-estacao-a-pe.md), o `north-gate.glb` e os pilares sólidos (`entranceGateBlocks`) também aparecem na cena Toronto, sobre chão plano, nas mesmas coordenadas. A arte da entrada dentro do parque não mudou.
- 2026-12-09: a [0016](0016-borda-do-high-park-vista-de-toronto.md) exporta a lista das árvores da entrada (`entranceTrees`) e as desenha também na cena Toronto, menos as duas que lá cairiam sobre a Bloor e a calçada da Colborne Lodge Dr. A arte do parque não mudou.
