# 0010 · Zoológico e objetos mais bonitos, sem serrilhado e com animais vivos

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** render, assets, performance
- **Depende de:** 0001 (setor `high-park:zoo-exhibits`, obstáculos de cerca), 0004 (luz, sombra única), 0006 (mesher de decoração, materiais `propsFinish`/`foliageFinish`, `water-edge`, tela e placa procedurais)
- **Afeta:** `src/high-park-zoo.js`, `src/zoo-animals.js` (novo), `src/zoo-animation.js` (novo), `src/scene-resources.js` (descarte do esqueleto), `src/dressing-mesher.js`, `src/entrance-dressing.js`, `src/terrain-surface-drape.js`, `src/world.js` (telhado dos abrigos), `src/main.js` (antialias), `tests/zoo-animals.test.js` e `tests/zoo-animation.test.js` (novos); 0006 (reuso dos materiais e do mesher)
- **Specs lidas antes de começar:** 0001, 0002, 0004, 0006, 0007–0009 (só para não colidir números)

## Contexto
O usuário pediu "melhorar os gráficos dos objetos e do zoo": o zoo está "bem fictício e com muito serrilhado", e quer um desenho "mais bonito, gráfico, com um pouco mais de detalhe bem feito". Hoje os animais são caixas com `flatShading`, as árvores do zoo são icosaedros facetados, a cerca de tela e as bordas finas pintam degraus, e em celular (`pointer: coarse`) o WebGL é criado **sem MSAA** (`antialias:!mobile`), o que serrilha todo contorno fino.

## Decisão
1. **Antialias no celular:** criar o contexto WebGL com MSAA também no celular (GPUs móveis são em blocos e resolvem MSAA na própria memória do bloco, custo baixo), mantendo o limite de pixel ratio. `?aa=0` desliga para teste de FPS. A tela de arame deixa de usar recorte duro (`alphaTest`) e passa a misturar com alpha e mipmap, que não serrilha.
2. **Animais modelados de verdade:** corpos feitos de elipsoides suaves (normais suaves, sem `flatShading`), membros afilados com articulação, pescoço, cabeça com focinho, olhos, orelhas, rabo, chifres e galhadas em tubos afilados. Pelagem por vértice (barriga clara, dorso escuro, extremidades escuras) mais ruído de pelo no shader (novo tipo de superfície `fur`). Espécies com traços próprios: bisão (corcunda, barba), iaque (saia de pelos), lhama (pescoço longo, orelhas em banana), rena (galhada), mufla e carneiro-de-barbária (chifres e juba), emu, capivara, pavão (leque com "olhos").
3. **Objetos do zoo:** cerca com postes afilados e capa, trilho central, tela fina e suave; abrigo com telhado de duas águas e tábuas; fardos retangulares e redondos, cocho de madeira com água, pedras com musgo (mesma `rock` da 0006), poças com `pondWater` e margem (`buildWaterEdge`), placas maiores com moldura e texto nítido, sombra de contato sob animais e props.
4. **Árvores do zoo:** tronco com base alargada e galhos, copa de cartões de folha (`bushCards`) em vez de icosaedros facetados.
5. **Abrigos mapeados no zoo:** telhado de quatro águas com beiral no lugar da caixa chata.
6. **Chão dos cercados:** textura procedural de terra e grama (tile de ruído) multiplicando a cor por vértice, em vez de triângulos grandes de cor chapada.
7. Tudo continua procedural (nenhum arquivo novo em `public/`) e mesclado em poucas chamadas de desenho; os recursos (materiais e texturas) pertencem à raiz do zoo e são descartados com ela.

## Escopo ampliado: animais vivos
Pedido seguinte do usuário, ainda na mesma PR: "fazer os animais com animação, andar um pouco, nada muito grandioso, mas dar intenção de cenário vivo".
- Cada animal vira uma `SkinnedMesh` própria com um esqueleto rígido de nove ossos (corpo > pescoço > cabeça, quatro pernas, rabo, extra para o leque do pavão); cada parte do modelo segue um só osso. Uma chamada de desenho por animal, sem animação de vértices no shader.
- Comportamento (`src/zoo-animation.js`): ficar parado respirando e olhando ao redor, pastar (ou bicar, no pavão), e caminhar alguns metros até um ponto sorteado dentro do cercado, com marcha em pares diagonais, balanço do corpo, pescoço e rabo. Pavão macho abre e fecha o leque de tempos em tempos. Pesos e velocidades por espécie.
- Limites: cada animal só pisa onde `zooWalkable` permite (dentro da cerca com margem, longe de prédios, props, poças e árvores), e para ou desvia quando outro animal está à frente. Os pavões do caminho vagam num raio de ~3 m e fora dos cercados.
- Custo: só animais a menos de 85 m da câmera são atualizados; o relógio é movido pelo `onBeforeRender` do chão do zoo, então nada roda sem o zoo à vista. A sombra de contato dos animais é uma malha única cujas quadrículas acompanham cada um.
- Alternativa descartada: animar vértices no shader (balanço por parte) — mais barato em chamadas, mas sem marcha nem pescoço real, e difícil de ficar crível.

## Alternativas consideradas
- **Modelos GLB de animais:** descartado. Arquivos e licenças novos em `public/`, barrados pelo `check-pages-dist`, e o pedido anterior foi "procedural".
- **FXAA/SMAA em pós-processamento:** descartado. Exige render target extra e passe de tela cheia a cada quadro, mais caro e mais borrado que MSAA em GPU de bloco.
- **Só aumentar o pixel ratio:** descartado. Custa mais fill-rate que MSAA e não resolve a tela com alpha.
- **Pelagem em cartões (shells):** descartado por custo de overdraw no celular; ruído no shader dá o efeito de pelo a custo zero de geometria.

## Impactos e riscos
- **FPS no celular:** MSAA e mais triângulos nos cercados. Mitigar: animais em ~1,3 mil triângulos, só dentro do raio de carga do zoo (105 m), `?aa=0` para comparar. **Não medido em aparelho real.**
- Obstáculos e posicionamento não mudam (`zooPlacements`, `zooFenceObstacles` intactos).
- O mesher compartilhado ganha um tipo de superfície novo (`fur`); o shader `propsFinish` precisa continuar compilando para os outros usos da 0006.

## Resultado
- **Antialias:** `main.js` cria o contexto com MSAA em qualquer aparelho (`?aa=0` desliga). Tela de arame e folhas deixaram de ser recorte duro: a tela é mesclada com alpha e mipmap (sem `alphaTest`), as folhas continuam em `alphaTest` e se beneficiam do MSAA. As vistas do Review Export (`tools/review`) continuam com o perfil próprio (balanceado sem antialias), por decisão da 0001.
- **Animais** (`src/zoo-animals.js`): elipsoides suaves, membros afilados, pescoço, cabeça com focinho, olhos, orelhas, rabo, chifres/galhadas em correntes de tubos; novo tipo de superfície `fur` no `propsFinish` (ruído de pelo por pixel) e barriga clara por normal. Espécies com traços próprios (corcunda e barba do bisão, saia do iaque, orelhas e pescoço da lhama, galhada da rena, chifres curvos de mufla e carneiro-de-barbária, penas do emu, leque com "olhos" do pavão). Poses de pasto e olhar variam por animal.
- **Objetos do zoo** (`src/high-park-zoo.js`): cerca com postes afilados, dois trilhos e tela fina com mipmap; abrigo com telhado ondulado, tábuas e piso de palha; comedouro com fardo retangular e fardo redondo com cintas; cocho de madeira com água; pedras da `rock` da 0006; poças com `pondWater` (movimento) e margem `buildWaterEdge`; placas 1024 × 256 com moldura, patas e texto nítido; árvores com tronco alargado, galhos e copa de cartões de folha; sombra de contato sob animais e props; chão dos cercados com textura de terra e grama.
- **Chão sem rachaduras:** `drapeSurfaceUniform` divide todos os triângulos de um cercado até a mesma profundidade, então vizinhos concordam na aresta (a versão adaptativa deixava T-junctions que mostravam o terreno como linhas claras).
- **Abrigos mapeados no zoo** (`world.js`): telhado de quatro águas com beiral em vez de caixa chata.
- **Orçamento:** o zoo todo tem cerca de 105 mil triângulos em ~15 malhas (uma por cercado, uma para cercas soltas, uma para o caminho), então a câmera só desenha os cercados à vista; a geração leva ~0,2 s no desktop. Contra uma linha de base de dezenas de milhares de triângulos antes, é bem mais pesado. **Não medido em celular real.**
- **Verificação:** 200 testes (novos: modelos de animais finitos, apoiados no chão, dentro de 3,2 mil triângulos e com normais suaves; drape sem T-junction), `npm run build` e capturas no navegador (modo celular da pane) em vários cercados.
- **Animação:** 35 animais com esqueleto próprio (~38 chamadas de desenho a mais, uma por animal, mais a sombra única); simulação de 4 minutos por animal em teste sem sair da área permitida nem encostar em outro; poses de pasto sem enterrar a cabeça; marcha em pares diagonais; só o pavão macho abre o leque. Verificado no navegador: animais pastam, olham e caminham; marcha vista em página de teste.
- **Fora do escopo / pendente:** FPS e memória em aparelho real (agora com chamadas a mais por animal); perfil `low` sem versão mais leve do zoo; materiais do Review Export não regenerados; animais não reagem à presença da personagem.

## Notas posteriores
*(append-only)*
