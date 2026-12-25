# 0147 · Universidade de Toronto (campus St. George) completa e fiel

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-25
- **Área:** mapa-dados, render, performance
- **Depende de:** 0043 (marcos: importador, gerador, GLBs near/far, runtime), 0085 (marco com partes OSM e entorno), 0100/0104 (marcos com `walkable` e `keepGround`), 0133 (links de teste e âncoras), 0134 (prédios que passam sobre vias: a mesma planta vazada)
- **Afeta:** o gerador genérico de prédios (`src/toronto-buildings.js`, revisão 1), 0043 (mais 13 marcos e dois campos), 0133 (novos `?spawn=`), o mapa detalhado `public/data/toronto-map-detail.json` (regenerado com os 13 marcos), 0077 (as quadras gramadas do campus não viram praça pavimentada)
- **Specs lidas antes de começar:** INDEX, 0043, 0083, 0085, 0089, 0100, 0104, 0119, 0133, 0134

## Contexto
O dono pediu a Universidade de Toronto "bem completa": os prédios históricos do campus St. George, as passagens que atravessam os prédios e um campo de futebol bonito, "bem réplica". Até aqui o campus era a malha genérica de prédios extrudados do OSM, sem janelas, telhados ou passagens, e o Varsity Stadium era um polígono verde.

## Decisão
Treze marcos novos pelo pipeline da 0043, cada um desenhado a partir do contorno OSM (e dos pátios internos e das `building:part`):

- **Prédios (11):** University College, Hart House, Soldiers' Tower, Trinity College, Knox College, Convocation Hall, Simcoe Hall, Robarts Library, Massey College, Wycliffe College e Sanford Fleming Hall. Um construtor coletivo (`tools/landmarks/uoft-campus.mjs`) com estilo por prédio (cor da parede, pedra, telhado, janelas góticas ou românicas, ameias, contrafortes), mais peças próprias: torre redonda e torre-arco do University College, arco e relógios da Soldiers' Tower, cúpula verde e colunas da Convocation Hall, concreto bruto e janelas estreitas da Robarts, letreiros em pedra.
- **Passagens:** a planta de cada prédio é o contorno menos o retângulo da passagem (`src/uoft-campus.js`, `PASSAGES`); o modelo desenha as paredes ao lado e uma laje por cima da altura livre, com arcos de pedra e piso. O obstáculo segue a mesma planta: dá para atravessar a torre do University College, o arco da Soldiers' Tower e o arco oeste da Hart House.
- **Campos:** Varsity Stadium (pista azul, gramado listrado, marcações do futebol canadense e do futebol, arquibancada com degraus, quatro refletores, placar, cerca com portões) e Back Campus Fields (dois campos de hóquei sobre grama, linhas, círculos, gols, refletores). O terreno continua caminhável; arquibancada, cerca (com portões), gols e mastros são obstáculos.
- **Dados:** `UOFT_BOX` no importador (calçadas sem `surface` do campus viram `paved`; as quadras `place=square` ficam gramadas); `landmark_layer` aceita `chain` (junta vias que formam um contorno) e `holes` (pátios, também excluídos do mapa genérico).
- **Links de teste:** `?spawn=university-college`, `hart-house`, `soldiers-tower`, `trinity-college`, `knox-college`, `convocation-hall`, `robarts-library`, `varsity-stadium`, `back-campus-fields`, e as passagens `university-college:tower-arch`, `soldiers-tower:arch`, `hart-house:arch`.

**Revisão 1 (bloqueio sem parede).** O dono ficou preso a 0,3 m de um prédio que não aparecia (Medical Sciences Building, 5683 E · 917 N). Causa, já na `main`: o prédio tem sete `building:part`, um com `building:levels` e seis só com `height`; o gerador genérico omitia o contorno (porque uma parte tinha andares) e só desenhava as partes com andares, então quase todo o prédio era colisor sem malha. Correção em `src/toronto-buildings.js`: partes só com `height` ganham andares pela altura, e quando as partes cobrem menos de 60% do contorno o resto da pegada sobe até a menor parte (Woodsworth College). A varredura (malha de cada prédio do campus contra o seu contorno, 141 prédios) não acha mais nenhum sem parede. Efeito colateral aceito: 46 prédios da cidade com esse padrão de dados passam a ter as paredes que lhes faltavam. Também: a saída do arco da torre do University College estava fechada por 30 cm; o teste agora percorre cada arco de ponta a ponta.

**Fonte x estimado.** Fonte: contornos, pátios, alturas, `min_height`, formas de telhado e a quadra/pista/arquibancada do OSM. Estimado: cores, altura de andar, tamanho e ritmo das janelas, ameias, contrafortes, a altura dos telhados (o OSM não traz `roof:height` aqui), a largura das passagens (a da Hart House é estimada: no OSM o `building_passage` ali era ambíguo), cor da pista e do gramado, refletores, placar e cerca. As referências (descrições da Wikipédia, do site da universidade e do Landmark Project) foram só lidas; nenhuma geometria, imagem ou dado do Google foi usado.

## Alternativas consideradas
- Extrudar só o contorno e pintar janelas em textura — descartado: sem passagens, sem telhados e a fachada não lê como "réplica".
- Incluir o campus em `MIDTOWN_BOXES` — descartado: ligaria a pavimentação de bulevar e deslocaria a numeração das travessias; criei `UOFT_BOX`.
- Modelar também os prédios modernos (Bahen, Myhal, Rotman…) — fora do escopo; ficam com a malha genérica, mas ganharam material e cor de fachada (`MIDTOWN_REFERENCE`).
- Um único GLB para o campus — descartado: o LOD por marco (near/far) é o contrato da 0043 e mantém o custo por distância.

## Impactos e riscos
- Peso: os GLBs near vão de 77 KB a 3,6 MB (University College o maior; Trinity 2,4 MB, Knox 2,2 MB); far todos abaixo de 100 KB. São carregados só dentro do `nearRadius` (450–700 m), como a Casa Loma (2,4 MB). Menos janelas e arcos pontudos mais simples reduziram o University College de 5,2 para 3,6 MB.
- O importador foi rodado de novo: mudam `toronto-city.osm.json`, `toronto-landmarks.json`, o skyline, o mapa detalhado e ~40 setores de contexto. A re-execução da linha de base batia byte a byte com o repositório antes das mudanças.
- Colisão: o obstáculo de cada prédio é a planta triangulada (com pátios) menos as passagens, então os pátios e os arcos ficam livres.
- Memórias salvas não são afetadas.

## Resultado
Treze GLBs near/far gerados por `node tools/landmarks/build-landmarks.mjs <ids>`, registrados em `LANDMARK_MODELS`, `landmarkObstacles` e `spawn-link`. Teste novo: `tests/uoft-campus.test.js` (registros, exclusão do mapa genérico, GLBs, passagens abertas, âncoras fora dos obstáculos, portões do estádio, campos). Revisão visual: `tools/review/uoft-viewer.mjs` (GLB isolado, rápido) e `tools/review/uoft-campus.mjs` (jogo, perfil desktop e mobile). Ficou de fora: interiores, a Front Campus além do gramado do OSM, o University College com os detalhes de pedra esculpida.

## Notas posteriores
*(append-only)*
