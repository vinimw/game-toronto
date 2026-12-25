# 0043 · Distrito da CN Tower em alta fidelidade (Toronto V5)

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** mapa-dados, render, assets, performance, ui, build-tooling
- **Depende de:**
  - 0019 (corredor V4, setores `reserved`, metrô, objetivo da Union, skyline com placeholder);
  - 0018 (HRDEM, grade de 200 m, Massing);
  - 0017 (ruas e prédios);
  - 0041/0042 (acabamento e pintura viária).
- **Afeta:**
  - 0019, decisão 8: os setores `reserved` viram jogáveis e o placeholder da CN Tower sai;
  - `toronto-skyline.js`, `toronto-corridor.js`, `toronto-objectives.js`, `local-map.js`, `main.js`;
  - importador (`import_toronto_city.py`, `toronto_corridor.py`);
  - o Review Export ganha o pacote V5.
- **Specs lidas antes de começar:** INDEX, 0017, 0018, 0019, 0040, 0041, 0042

## Contexto
A V4 (0019) leva a personagem a pé e de metrô até a Union e reserva o distrito da CN Tower. Hoje há 21 setores `reserved` e uma silhueta provisória sem colisão. O pedido V5 é reconstruir o exterior do distrito com fidelidade de marco:
- CN Tower;
- Rogers Centre;
- Ripley's Aquarium;
- Roundhouse Park e Toronto Railway Museum;
- SkyWalk;
- ponte da John St (Rod Robbie);
- Metro Toronto Convention Centre;
- Bremner Blvd, Lower Simcoe St e John St.

Tudo no mesmo mundo contínuo, com rota a pé real Union → CN Tower → aquário → Rogers Centre → Roundhouse → Union.

**Decisões do usuário (2026-12-10):**
- GLBs gerados por script Node + Three.js, porque o Blender não está instalado;
- fotos de referência do Wikimedia Commons (licença livre) só no Review Export, e o repositório guarda os links;
- SkyWalk só por fora, sem conexão interna inventada;
- PR único.

## Base auditada (HEAD `98db2f6`)
- **Referencial:** origem 43.65235, −79.465; x para leste, z para sul. Os setores de 200 m não mudam.
- **Posições OSM no referencial local:**
  - Union Station (via 14744491): ~(6880, 735);
  - CN Tower (via 32742038, `height=553`): ~(6222, 1074), a sudoeste da Union;
  - Rogers Centre: via 7969701;
  - Ripley's Aquarium: via 197447638;
  - John Street Roundhouse: via 24008403;
  - turntable: via 179490240;
  - SkyWalk: via 32023075, `bridge=yes`, `indoor=yes`, `layer=1`;
  - Rod Robbie Bridge: via 1385897212;
  - Convention Centre: vias 32023077 e 34320520;
  - entrada da CN Tower: nó 768961090.
- **Setores:** os 21 `reserved` cobrem as colunas 28–35 e as linhas 3–7.
- **Fontes já em cache e versionadas:**
  - OSM V4 (`tools/data/toronto-v4.osm-source.json.gz`, bbox −79.454, 43.637, −79.372, 43.676);
  - Massing 2025;
  - Centreline;
  - HRDEM;
  - Street Trees;
  - Sidewalk Inventory.

  Todas cobrem o distrito.
- **Modelos:** o personagem e as árvores são GLB carregados pelo `assets` (fetch versionado). Prédios e estações são geometria procedural por setor. O metrô tem portal na Union. O skyline é um arquivo próprio com placeholder `placeholder-v5`.

## Decisão
1. **Dados (fase A)**
   - Bremner Blvd, Lower Simcoe St (ao sul da Front), Rees St, Navy Wharf Ct e John St entram como eixos do corredor. Os setores do distrito passam de `reserved` a `playable`.
   - Os contornos dos marcos (CN Tower, Rogers Centre, aquário, Roundhouse, turntable, Convention Centre, SkyWalk, ponte) saem da geração genérica de prédios. Vão para um arquivo próprio, `data/toronto-landmarks.json`, com contorno OSM, alturas, nós de entrada e fontes.
   - Os demais prédios continuam no pipeline da 0019.
2. **Marcos como GLB gerado (fases B–D)**
   - `tools/landmarks/build-landmarks.mjs` lê os contornos OSM do arquivo de marcos e gera `public/assets/landmarks/*.glb` com Three.js e GLTFExporter. É reprodutível: o script é a fonte.
   - Cada marco fica no próprio referencial local: origem no centroide do contorno OSM, eixo +x para leste e +z para sul, metros. Só uma translação é aplicada em runtime. Não há escala nem offset vertical arbitrário: a base fica na cota do HRDEM no centroide.
   - **CN Tower:**
     - 553,33 m no total;
     - núcleo hexagonal com três pernas curvas que formam um Y e se fundem ao hexágono abaixo do pod principal;
     - fuste de 335 m de concreto;
     - pod de 7 andares entre ~335 e ~367 m, com terraço e piso de vidro a 342 m, observação a 346 m, restaurante 360 a 351 m e EdgeWalk a 356 m;
     - SkyPod a 446,5 m, com teto do edifício a 457,2 m;
     - mastro de ~96–102 m até 553,33 m;
     - base e entrada na Bremner (290 Bremner Blvd).
     - As medidas que nenhuma fonte dá (diâmetro do pod, largura da base, larguras do fuste) são **estimadas de fotos de referência**, com confiança registrada no manifesto. Nunca são apresentadas como oficiais.
     - Há LOD perto (malha detalhada: anéis de janela, faixas, nervuras das pernas) e LOD longe (silhueta leve, sempre visível no skyline).
     - A iluminação fica em malhas separadas (`lighting:*`), desligadas de dia.
   - **Rogers Centre:**
     - contorno OSM de 77 nós, altura 86 m no OSM ("31 andares" na Wikipedia);
     - teto de 4 painéis na configuração fechada documentada: painel norte fixo, dois painéis do meio, painel sul semicircular;
     - faixas de fachada, portões, rampas e as esculturas "The Audience" só como volume, sem réplica da obra.
     - Sem interior.
   - **Ripley's Aquarium:** casca facetada de painéis de alumínio, fachada de vidro e a "crosta que se abre" da entrada principal (descrição da Wikipedia), escadaria e praça. Sem interior.
   - **Roundhouse:**
     - contorno OSM semicircular, 32 portas de baia de madeira, tijolo e vidro;
     - turntable de 37 m (120 ft) na posição OSM;
     - trilhos radiais alinhados às baias;
     - caixa d'água e torre de carvão (existência documentada, dimensões estimadas);
     - Don Station e trilhos da ferrovia em miniatura nas vias OSM.
     - **Locomotivas:** só a CN 6213 (4-8-4), documentada, como volume simplificado sem inventar detalhes. Nenhum trem aleatório.
3. **SkyWalk, pontes e ruas (fase E)**
   - O SkyWalk e a ponte da John St são modelados por fora na posição OSM, com apoios, vidro e guarda-corpo. Têm colisão nos apoios e não são caminháveis por cima: o mundo é um campo de altura único (`terrain.at`), e uma passarela caminhável exigiria vários níveis no movimento, fora do escopo.
   - A rota jogável é externa e documentada: Front St → Lower Simcoe St (passagem sob a ferrovia, rua pública ao ar livre) → Bremner Blvd → entrada da CN Tower.
   - Ruas, calçadas, travessias, semáforos, luminárias e árvores vêm do pipeline 0017/0041/0042 com os dados OSM do distrito. A Bremner ganha o acabamento de praça onde o OSM mapeia áreas de pedestre.
4. **Integração (fase F)**
   - Um único gerente de marcos (`toronto-landmarks.js`) é dono dos GLBs. A silhueta longe da CN Tower fica sempre carregada. Os detalhes de cada marco entram quando a personagem está a menos de ~700 m e saem com histerese. Não há duplicata entre setores.
   - A colisão é ativada com o setor do contorno e cobre a base da torre, o contorno do estádio, do aquário e da Roundhouse e os apoios das pontes.
   - O placeholder da 0019 sai.
   - O `?evening=1` (só em dev) acende as malhas de iluminação para prévia.
5. **Jogo**
   - Nova chegada `cn-tower`, um ponto de descoberta na calçada em frente à entrada (nó OSM 768961090). O marcador é discreto e diferente da aura azul do TTC.
   - Ao chegar: registra a descoberta, mostra "CN Tower", marca como visitada e mantém a exploração livre.
   - Sem memórias novas, sem elevador e sem decks.
   - **Início do jogo (pedido do usuário, 2026-12-10):** a personagem começa no distrito da CN Tower, no gramado ao norte da Bremner Blvd (~90 m ao sul da torre, de frente para ela). A cena de Toronto abre pela entrada `start` de sempre, os setores do distrito são montados antes de a tela abrir (como na saída do metrô), e ela é posicionada lá. O objetivo passa a ser CN Tower → Union Station → estações da Bloor. Os deep links de dev (`?city`, `?at`) continuam valendo. Como a câmera de seguir nunca inclina para cima (pitch mínimo 0,08) e de perto só mostra o pé das pernas, o jogo abre com uma tomada da torre inteira (~750 m a sul-sudeste, 200 m de altura, ~2,6 s parada) que desliza até a câmera atrás dela em ~2,6 s; qualquer movimento pula a pausa.
   - **Olhar para cima (pedido do usuário, 2026-12-10):** a câmera de seguir ganha um ângulo `lookUp` separado da órbita. Arrastar para cima além da inclinação mínima levanta a vista até 0,9 rad, e arrastar para baixo desfaz isso antes de a órbita subir. Perto da torre (< 900 m, à frente da câmera) há um leve levantamento automático (até 0,22 rad) para o fuste entrar no quadro sem tirar a personagem da tela. A órbita, a colisão da câmera e os limites de pitch da 0016/0017 não mudam.
6. **Mapa:** os marcos com contorno e nome; a rota sugerida Union → CN Tower; o distrito deixa de ser hachurado.
7. **Referências:** `docs/references/cn-tower-district.json` registra fonte, data, licença, confiança e o elemento 3D que cada referência apoia. As fotos do Commons ficam só no Review Export.
8. **Precedência entre fontes:** posição e contorno vêm do OSM; altura vem do Massing, depois do OSM, depois do valor oficial ou da Wikipedia; medidas que faltam são estimadas de fotos e marcadas como tal. Divergências ficam registradas aqui.

## Alternativas consideradas
- **Modelar no Blender.** Descartada: o Blender não está instalado, e o usuário escolheu o script Node.
- **GLB de terceiros (Sketchfab etc.).** Descartada: licença e procedência incertas, e não segue o contorno OSM.
- **SkyWalk caminhável.** Descartada: exigiria níveis múltiplos no movimento e uma conexão interna à Union, fora do escopo.
- **Manter os marcos no pipeline genérico de prédios com Massing.** Descartada: viram caixas e cúpulas genéricas, exatamente o que o pedido proíbe.

## Impactos e riscos
- **Custo de render:** a CN Tower é vista de quilômetros. O LOD longe precisa ser leve, e o detalhe entra por distância. Medir desktop e mobile.
- **Tamanho:** os GLBs precisam ser compactos (sem texturas grandes; materiais por cor e rugosidade, mapas procedurais pequenos).
- **Dados:** o reimport muda setores do distrito. Os arquivos fora do distrito não podem mudar (comparação por hash).
- **Saves:** a nova chegada `cn-tower` entra na lista de chegadas, e os saves antigos continuam válidos.

## Divergências de fonte registradas
- **Altura total:** 553,33 m no pedido, 553,3 m na Wikipedia, 553 m na cntower.ca e no OSM. Vale 553,33.
- **SkyPod:** 446,5 m no infobox e 447 m na tabela da Wikipedia. Vale 446,5.
- **Antena:** 44 peças na Wikipedia e 39 na cntower.ca (sem efeito no modelo). Comprimento de ~102 m na Wikipedia e 96,1 m de "spire" no infobox. A antena vai de 457,2 m até 553,33 m (≈96 m).
- **Ponte da John St:** "Rod Robbie Bridge" no OSM (via 1385897212) e "John Street Bridge" na Wikipedia. Usa-se o nome do OSM, com o da Wikipedia como alternativo.
- **SkyWalk:** a Wikipedia registra a recomendação de demolição de 2014 (Union Centre). O OSM atual ainda a mapeia, e vale o OSM.
- **cntower.ca:** a página "facts and figures" responde 404 e foi usada `/history`.

## Resultado
- **Implementado** em `feat/toronto-cn-tower`: distrito jogável com CN Tower, Rogers Centre, Ripley's, Roundhouse, SkyWalk e ponte Rod Robbie como GLBs gerados por script. O jogo começa no distrito, com chegada `cn-tower`, TTC, mapa e streaming por distância. As revisões 1–12 (abaixo) registram os ajustes feitos a partir dos prints do usuário.
- **Mudanças de decisão no caminho** (registradas nas notas, sem reescrever a decisão original):
  - a ponte Rod Robbie ficou caminhável (revisão 9, substitui "não caminhável" da decisão 3);
  - a passagem da Lower Simcoe é ao ar livre (nota na 0018);
  - os cortes verticais do corredor ferroviário viraram muros com tampa (revisões 10–11);
  - prédios da 3D Massing preenchem o que falta no OSM (revisão 12).
- **Tamanho dos GLBs:** 4,5 MB no total.
  - CN Tower: 457 KB perto e 50 KB longe;
  - Rogers Centre: 2,0 MB perto e 113 KB longe;
  - Roundhouse: 1,2 MB;
  - Ripley's: 345 KB;
  - SkyWalk: 127 KB;
  - ponte: 123 KB.
- **Verificação:** 303 testes, build e `check-pages-dist` passando. Teste manual do usuário no navegador (travessia da ponte, passagem da Lower Simcoe, Front St, base da CN) aprovado.
- **Pendente (registrado, fora deste PR):** o Review Export completo (`tools/review/cn-tower-walk.mjs`, 4 perfis, 8 comparações, vídeo e zip) foi adiado a pedido do usuário. Na última execução, a primeira perna (início → CN Tower) não concluiu nenhum trecho em ~10 min; isso precisa ser investigado antes de gerar o pacote. O roteiro agora escreve o progresso por trecho no stderr.

## Notas posteriores
*(append-only)*
- 2026-12-22 · [0114](0114-riverdale-park-por-do-sol.md): a luz noturna da CN Tower e as janelas do skyline acendem só na área do pôr do sol (`src/sunset.js`); no resto do jogo é dia.

## Nota de revisão visual (2026-12-10, pedido do usuário: "deixe essa área exatamente igual ao que é")

Comparação com as fotos do manifesto (`docs/references/cn-tower-district.json`) e falhas corrigidas:

1. **Luzes noturnas acesas de dia.** O GLTFLoader tira os `:` dos nomes (`lighting:cn-tower` chega como `lightingcn-tower`), então o filtro `startsWith('lighting:')` nunca casava: a faixa de LED das pernas (a faixa branca), o anel do pod e as luzes de aviação apareciam de dia. `src/toronto-landmarks.js` agora aceita os dois nomes.
2. **Metal e vidro escuros demais.** A cena de Toronto não tem mapa de ambiente, então `metalness` só escurece. `tools/landmarks/lib.mjs` limita metalness a 0,15 em todos os marcos; o Ripley's ganhou painéis de alumínio claros e vidro azul-acinzentado, como na foto 5.
3. **Entrada da torre.** As paredes da base a até 40 m da entrada mapeada (nó 768961090) viram a fachada de vidro vermelho com faixa branca (foto 2); o pavilhão de ingressos (237587646) é de vidro com beiral branco. Sem letreiros.
4. **Chão pavimentado.** O importador exporta `plazas` por setor: áreas OSM pedestres (`highway=pedestrian|footway` + `area=yes`, `area:highway`, `place=square`) e estacionamentos de superfície, com o `surface` do OSM (pedra, concreto, asfalto, madeira). Elas são desenhadas por baixo dos canteiros verdes e só dentro de `V5_PAVING_BOX` (o distrito, ao sul da ferrovia). Os setores aprovados da V4 não mudam; os arquivos sem praças não ganham a chave.

**Lacuna de dados registrada:** a praça oeste da torre (foto 2) não está mapeada como área no OSM, só pelas calçadas. Ela continua com o chão padrão. Pela regra de fontes, nada é inventado: a correção certa é no OSM.


## Nota de revisão de fidelidade 2 (2026-12-10, "prédios mal colocados", escadas, bares)

1. **Apoio dos marcos no terreno.** O `y = 0` de cada modelo era o chão HRDEM no centro do contorno; o Rogers Centre tem 10 m de desnível sob ele (flutuava até 6 m) e o Ripley's 4,6 m. Agora é o chão **mais baixo** sob o contorno (`landmarkBaseY`, mesmo valor no gerador e no runtime). Diverge da regra dos prédios genéricos (0018: piso no ponto mais alto com plinto) de propósito: estes marcos são construídos na encosta que sobe da Bremner Blvd para a torre, com entradas e escadas no lado baixo da rua.
2. **Detalhes do chão do distrito** (`src/cn-district-details.js`), só nos setores marcados `district: 'cn-tower'` pelo importador (os que tocam `V5_PAVING_BOX`), tudo do OSM:
   - escadas `highway=steps` (19 lances mapeados): degraus que seguem o HRDEM entre as pontas, com muretas laterais sólidas que param 1 m antes das pontas e abrem onde outra calçada passa; onde o HRDEM é mais plano que um espelho, só os focinhos no chão. Escadas rolantes e internas (`conveying`, `indoor`) ficam de fora;
   - muros `barrier=retaining_wall|wall`: do lado baixo até 0,9 m (arrimo) ou 1,2 m (muro) acima do lado alto, estimativa; `height` do OSM vence. Abertos a até 1,6 m de uma calçada ou rua mapeada;
   - canteiros `leisure=garden` com menos de 400 m² (os canteiros elevados da praça): mureta de 0,45 m e topo de terra e grama, sólidos;
   - barracas de comida: nós `amenity=fast_food|ice_cream|cafe` no térreo, fora de prédios e marcos (le Grill, sorvete, limonada, Beavertails), quiosque de 3,0 × 2,2 m sem marca, sólido. Restaurantes e bares que ficam dentro de prédios (The Rec Room e Steam Whistle na Roundhouse, 360 Restaurant, Ripley's Café) não ganham volume próprio.
3. Rotas a pé revalidadas: início → CN Tower, CN → Ripley's → Roundhouse → Union e CN → Rogers (Gate 6) passam sem bloqueio. O ponto de revisão a 4 m do Gate 5 do Rogers fica ao lado de uma escada, e a última reta até ele passa na mureta; o roteiro de revisão usa o Gate 6.

## Nota de revisão de fidelidade 3 (2026-12-10, bugs dos prints do usuário)

1. **Personagem enterrada na escadaria do Ripley's.** As partes OSM da frente (degraus e patamares de 0,1–3 m) eram extrudadas a partir da base do modelo e ficavam até 2,5 m acima do chão por onde se anda. Agora são uma superfície de pedra deitada sobre o HRDEM (células de 1 m) com focinhos escuros a cada 35 cm de subida (estimativa). O chão do jogo já sobe da Bremner até a entrada.
2. **Escadas duplicadas.** Lances `highway=steps` dentro do contorno ou de uma parte de um marco são do modelo do marco e não são desenhados de novo pelo distrito.
3. **Lances tortos.** Cada degrau do distrito tem o topo no chão HRDEM sob o seu centro, não mais numa reta entre as pontas. Muretas laterais só em lances retos (dois nós OSM); em lances com curva, as peças não se encontravam.
4. **Roundhouse.** Cada estrutura do parque fica no chão mais baixo do próprio contorno (Don Station e Cabin D estão a 120 m da base). Trilhos e dormentes seguem o chão em peças de até 3 m. O vagão preservado (`building=transportation`) é um vagão (caixa no eixo longo, dois truques, teto plano), não mais uma casa com telhado de pirâmide.
5. **Portões do Rogers.** Com a base no canto mais baixo, os portões 2, 12 e 14 (5,9–9 m acima, no lado do pódio) ficavam enterrados. Agora cada portal fica no chão do próprio portão.
6. **Lascas de grama no leito dos trilhos e nas praças.** No distrito as camadas de chão ficam a 1–2 cm umas das outras: gramados 0,015, faixa ferroviária 0,028, praças 0,04 e calçadas 0,056. A 2–3 mm, os triângulos de camadas sobrepostas se cruzavam nas encostas. Fora do distrito, a ordem aprovada da 0019 não muda. As praças agora ficam acima dos gramados: uma praça mapeada dentro de um parque é pavimentada, e os canteiros pequenos são elevados pelo módulo do distrito.

## Nota de revisão 4 (2026-12-10, rua, estádio e CN Tower à distância)

1. **Rua com chão atravessando o asfalto (Bremner Blvd, ~6170,1330).** O HRDEM tem células de 8 m. Ao lado da Bremner o chão cai 8 m dentro de uma única célula, e o drape de 3 m cruzava as dobras dos triângulos do chão. Com isso, a grama aparecia por cima do asfalto. No distrito, asfalto, calçadas e camadas de chão agora usam `drapeExact` (`src/toronto-ground.js`), que corta cada triângulo nas arestas e diagonais das células do chão: cada pedaço fica exatamente sobre o seu triângulo. Fora do distrito, o drape aprovado (0019) não muda.
2. **Rogers Centre mais próximo das fotos.**
   - Teto quase branco. Há um emissivo fraco no lugar do mapa de ambiente, no lado oposto ao sol de noroeste.
   - As três emendas dos painéis viram um ressalto de 2,2 m (ESTIMADO). Arcos e nervuras agora são vigas em relevo, não faixas planas.
   - O pódio ganha aletas verticais de concreto a cada 6 m (ESTIMADO) e faixas de vidro mais finas.
   - O muro do anel tem uma faixa de janelas do concourse superior a 23–28 m (ESTIMADO).
   - O modelo `near` passa de 0,98 para 1,8 MB e de 21 mil para 37 mil triângulos.
3. **CN Tower vista de longe (o ponto mais importante do mapa).**
   - A silhueta `far` é desenhada sem a névoa da cena, que apagava tudo a partir de 3,6 km, e recebe uma névoa leve própria: até 50 %, de 0,9 a 7,9 km.
   - A partir de 3,8 km, ela é desenhada como uma cópia em escala na mesma linha de visão (`skylinePlacement`). O ângulo na tela é o mesmo, e o plano distante da câmera (4,2 km) não corta a torre.
   - Conferido a 3,1 km e a ~6 km (borda do High Park): a torre aparece acima do skyline e das árvores, no tamanho angular real.
   - A cena própria do High Park (fora do corredor) continua sem a torre.

## Nota de revisão 5 (2026-12-10, paredes que piscam ou faltam)

O print do usuário mostrava a Roundhouse com o telhado flutuando e janelas fora da parede. Ele relatou que outros prédios do mapa piscam. A revisão encontrou cinco causas. As três últimas valem para o mapa todo e afetam as specs 0017 e 0019, sem mudar as decisões delas.

1. **Roundhouse no contorno real.** O modelo usava um anel ideal com um único raio externo, mas o contorno OSM fica a 72–103 m da plataforma giratória. Por isso as paredes ficavam fora da planta, o telhado avançava sobre o parque e as janelas flutuavam no gramado. Agora:
   - paredes, cornija e telhado seguem o contorno 24008403;
   - o lanternim corre ao longo do arco (ESTIMADO: 12 m para dentro, 3 m de largura);
   - as 32 portas ficam nas arestas voltadas para a plataforma giratória, e as janelas nas demais.
2. **Precisão de profundidade.** Com o plano distante em 4,2 km (0019) e o próximo em 0,1 m, a precisão a 300 m era de ~5 cm, e os detalhes de fachada piscavam. No corredor, o plano próximo passa a 0,3 m. A câmera fica a pelo menos 3,5 m da personagem, então o plano maior não corta nada perto dela.
3. **Volumes repetidos.** O OSM às vezes desenha o mesmo volume duas vezes: prédio dentro de prédio, `building:part` dentro do contorno ou dentro de outra parte. Com as duas cópias desenhadas, as paredes ficavam no mesmo plano e piscavam. O `trimNested` (`src/toronto-buildings.js`) resolve assim:
   - o volume que tem ≥ 90 % da área dentro de um maior é descartado quando não é mais alto que ele;
   - quando é mais alto, só é desenhado a partir do topo do maior.
   - Levantamento: 54 pares prédio/prédio, 1 504 parte/prédio e 295 parte/parte.
4. **Volumes elevados.** Há 59 prédios com `building:min_level`/`min_height` (passarelas e pontes entre prédios). Antes eram blocos sólidos desde a rua. Agora começam na altura deles, não têm embasamento e não bloqueiam a passagem a partir de 2,5 m.
5. **Duplicatas do SkyWalk.** No distrito, um volume genérico com ≥ 40 % dentro de um contorno, parte ou extra de um marco pertence ao marco e não é desenhado de novo. Exemplo: os segmentos de vidro 951773294 e 951773298–300 do SkyWalk.

## Nota de revisão 6 (2026-12-10, Rogers Centre fiel à foto 4, com letreiro)

**Exceção à regra "sem letreiros" desta spec, decidida pelo usuário em 2026-12-10.** O Rogers Centre recebe o nome "ROGERS CENTRE" em vermelho duas vezes na fachada sul, perto do topo do muro, como na foto 4.
- As letras são de bastão, feitas de caixas (`tools/landmarks/letters.mjs`). É uma fonte própria e não copia o logotipo nem a tipografia da marca.
- Medidas: 3,4 m de altura, a 0,7 m da face, na frente das aletas.
- Continuam fora do modelo: banners de jogadores, logotipos de times, bandeiras e as outras regras de "sem marca" (quiosques, exposições, entrada da CN Tower).

Outras mudanças a partir da foto 4:
- **Teto:** borda dos painéis como uma faixa branca e grossa em arco (ESTIMADO 3,4 m), nervuras finas e mais claras, teto mais claro.
- **Faixa verde-escura do concourse:** a 8,5–11,5 m acima da rua de cada trecho (o terreno sobe até 9 m ao redor do estádio).
- **Pódio:** aberturas horizontais só em pavimentos alternados, com vidro mais claro.

O modelo `near` passa a ter 40 mil triângulos e 1,95 MB.

## Nota de revisão 7 (2026-12-11, texturas de prédios, ponte e vidro vermelho)

1. **Prédio dentro de prédio de outro setor.** A torre Oracle fica dentro do contorno do Convention Centre (North Building), mas cada um cai num setor diferente. Por isso o `trimNested` da revisão 5 não os comparava, e as fachadas de tijolo e de vidro se misturavam. Agora:
   - o importador grava `containers` (prédios de outros setores que contêm ≥ 90 % de um prédio do setor);
   - em tempo de execução eles entram no teste, mas não são desenhados;
   - mudaram só 7 arquivos de setor.
2. **Cor e material do OSM.** `building:colour` (hex) e `building:material` têm precedência sobre a paleta ilustrativa:
   - `glass` usa fachada de vidro (passarelas, por exemplo);
   - `concrete` usa a parede de concreto, sem varandas em prédios baixos.
   - Isso afeta a 0017 em todo o mapa, mas só onde o OSM tem essas tags.
3. **Ponte Rod Robbie.** O piso listrado era sombra de uma superfície de face dupla. Virou uma laje fechada.
4. **Vidro vermelho da base da CN Tower.** Agora fica só nas paredes do prédio da entrada voltadas para ela. Antes, a parede norte de 40 m sobre a ferrovia e o prédio vizinho também eram vermelhos.
5. **Trilhos sobre ruas rebaixadas.** Um pedaço de trilho sobre uma rua cujo chão fica ≥ 2 m abaixo do leito (12 m ao longo do trilho) não é mais desenhado no asfalto. No lugar dele vai um tabuleiro de ponte na altura do leito.

## Nota de revisão 8 (2026-12-11, passagem inferior da Lower Simcoe)

O print em (6477, 978) mostrava a rua subindo por cima da ferrovia, com uma faixa larga de asfalto e os trilhos desenhados sobre ela. A causa é o HRDEM: é chão nu e guarda a superfície do corredor ferroviário sobre a passagem inferior. O OSM mapeia a rua como `tunnel=yes`, `layer=-1`, `maxheight=4.65`. Mudanças:

- **Importador.** Grava `underpasses`: as 4 vias de `OPEN_UNDERPASSES`, com a meia-largura calculada por `lanes` e pela ciclovia.
- **Terreno.** `torontoGround(..., {underpasses})` rebaixa o terreno ao longo dessas vias, numa cópia dos dados. O perfil é uma rampa reta entre os dois portais, e a faixa vai até a meia-largura + 7 m, porque a grade é de 8 m.
- **Rua.** A rua desce e passa por baixo, como na realidade. As faixas e a ciclovia seguem as tags do OSM (2 + 1 faixas de mão única).
- **Trilhos.** Os trechos sobre a rua rebaixada viraram um tabuleiro: uma laje por segmento de rua cruzado, cobrindo a largura da rua + 4 m de cada lado. Os trilhos passam por cima, na altura do leito.
- **Alcance.** As passagens de York St e Bay St, nos setores V4 aprovados, não mudam.

## Nota de revisão 9 (2026-12-11, ponte Rod Robbie caminhável e passagem da Lower Simcoe)

1. **Ponte Rod Robbie caminhável (pedido do usuário).** A decisão original desta spec era "tabuleiro não caminhável; a rota usa a Lower Simcoe". Ela continua registrada acima e passa a ser substituída por esta nota.
   - `standingSurface` (`landmark-crossings.js`) põe a personagem em cima do tabuleiro, com o mesmo perfil que `crossings.mjs` desenha: rampa entre os níveis das cabeceiras + arco de 0,6 m.
   - Os pilares deixam de bloquear; os dois guarda-corpos bloqueiam, em peças de 4 m, e as cabeceiras ficam abertas.
   - Trilhos e muros de arrimo sob o tabuleiro (até 2,2 m e 1 m além dele, respectivamente) não bloqueiam. Os muros também não são desenhados ali, porque atravessavam o tabuleiro.
   - A colisão é 2D, então embaixo da ponte vale o mesmo que em cima. Lá embaixo só há leito ferroviário, que já não é caminhável.
2. **Passagem da Lower Simcoe como uma estrutura só.** O enquadramento é o da via mais larga:
   - um tabuleiro sobre todas as vias da passagem (ruas e calçadas), do primeiro ao último trilho (+3 m);
   - os trilhos sobre ele numa altura única;
   - muros de concreto além das calçadas externas onde a rua fica > 1 m abaixo do terreno a 9 m. Esses muros têm colisão.
   - `world.city.underpasses` vem do importador (revisão 8).

## Nota de revisão 10 (2026-12-11, cortes verticais: corredor ferroviário e passagem da Lower Simcoe)

O HRDEM tem células de 8 m. Por isso um muro de arrimo de 6–9 m (o corredor ferroviário sob a ponte Rod Robbie) e as paredes da passagem da Lower Simcoe viravam taludes de terra de 8–16 m. Os muros eram degraus baixos, meio enterrados no talude. Solução (`src/trenches.js`):

- **Importador.** Grava `cutWalls`: os `barrier=retaining_wall` do OSM dentro de `V5_PAVING_BOX`, sem os metadados de contribuidor.
- **Trechos tratados.** Ao longo de cada muro, a cada 2 m: nível alto (o mais alto entre 6 e 12 m para o lado alto) e nível baixo (o mais baixo entre 6 e 20 m para o outro lado). O lado alto é decidido por maioria, uma vez por muro. Só entram trechos com desnível ≥ 2,5 m e longe das passagens inferiores.
- **Terreno.** Numa cópia do HRDEM: os vértices até 9 m do lado alto sobem ao nível alto, e os até 16 m do lado baixo descem ao nível baixo.
- **Passagem da Lower Simcoe.** As duas paredes externas ficam além das calçadas externas. O nível alto vem do terreno antes do rebaixamento (16 m para fora); o nível baixo, do terreno rebaixado.
- **Desenho.** Muro de concreto contínuo do nível baixo ao alto + 0,9 m de parapeito, sem degraus. Atrás dele, uma "tampa" com o próprio material do chão, no nível alto, cobrindo o que sobra do talude dentro da célula de 8 m: 8 m de largura nos muros de arrimo, 16 m na passagem.
- **Personagem e colisão.** Ela pisa na tampa (`standingSurface`) e o muro tem colisão. Sob a ponte Rod Robbie, o muro e a tampa ficam abaixo do tabuleiro e não bloqueiam.
- **Peças antigas.** As peças de muro da revisão 4 (`cn-district-details.js`) sobre um trecho tratado não são mais desenhadas. As paredes da passagem da revisão 9 passam a ser estas.

## Nota de revisão 11 (2026-12-11, correções dos cortes verticais e da Front St)

Quatro prints do usuário, com as coordenadas:

1. **(6344, 883) e (6309, 884), Front St: prédio sobre um pedestal.** O Convention Centre (North Building, 32023077) apoiava o piso no ponto mais alto sob a planta, porque o terreno cai 11,7 m entre a Front St e o corredor. Isso deixava um pedestal de ~6 m sobre a rua (era assim desde a V4).
   - Regra nova, que substitui a da 0011/0018 só para esses casos: um prédio cujo terreno varia mais de 4 m sob a planta fica no terreno mediano ao longo das paredes (amostra a cada 3 m). Ele encosta na rua e entra no terreno onde o chão é mais alto.
   - Prédios com variação ≤ 4 m não mudam.
2. **(6309, 884): caixa branca na pista.** Era o food truck "Don Juan's" (nó OSM `amenity=fast_food` mapeado onde ele estaciona). Quiosques sobre a pista de uma rua de carros (meia-largura = 1,75 m × faixas + 0,5 m) não são desenhados.
3. **(6470, 940): tabuleiro da passagem da Lower Simcoe quase na rua.** Um pedaço de trilho na borda norte media o leito dentro da vala (−33,2 m em vez de −29,5 m), e o topo do tabuleiro usava o mínimo. Agora o topo é o menor leito dentro de 1 m da mediana; todos os pedaços sobre a rua continuam no tabuleiro.
4. **(6188, 1063): cabeceira sul da ponte Rod Robbie.**
   - O modelo da ponte foi gerado sobre o terreno original, mas o jogo o posiciona sobre o terreno ajustado: a base subiu 1,67 m (o Rogers Centre, 0,15 m). Agora `build-landmarks.mjs` usa o mesmo terreno do jogo, com passagens e cortes. Todos os marcos foram regerados; só a ponte, o Rogers e o SkyWalk mudaram.
   - O caminho além da cabeceira era desenhado no talude, abaixo da "tampa" do corte, e aparecia em triângulos. Agora a tampa faz parte do chão: `at()` = máximo(grade, tampas). Caminhos, móveis, prédios e a personagem seguem a tampa; os ladrilhos do chão continuam na grade de 8 m, por baixo.
   - Os trechos são divididos em pedaços de 16 estações: 200 mil consultas de `at()` levam ~0,1 s.

## Nota de revisão 12 (2026-12-11, prédios da 3D Massing que faltam no OSM)

O usuário apontou o Tiny Toronto (tinytoronto.ca) como referência de mapa completo. É uma obra de terceiros, sem licença aberta: não usamos nada dele. A página "About" diz que os prédios vêm do conjunto 3D Massing da Prefeitura (open.toronto.ca/dataset/3d-massing, OGL – Toronto), que já é a nossa fonte de alturas (0019).

**Decisão.** No retângulo do distrito (`V5_PAVING_BOX`), uma peça da Massing vira prédio quando:
- tem altura medida (AVG_HEIGHT e MAX_HEIGHT > 0) de 3 m ou mais e pelo menos 20 m² de área;
- menos de 30 % da área está sob um prédio, parte de prédio ou marco do OSM.

Esses prédios são marcados com `source: toronto-3d-massing` e `osmId` 9e12 + índice. Resultado: 5 prédios (21,5 m, 14,1 m, 5,0 m, 4,3 m e 3,8 m).

**Precedência.** Onde as fontes divergem, vale o OSM: ele define o contorno, e os andares (`building:levels`) vêm antes da altura da Massing (0019). A Massing só preenche onde o OSM não tem prédio.

**Alternativa descartada.** Usar as peças da Massing como partes (base + torre) em prédios do OSM. Os três candidatos já têm `building:levels` no OSM, e a peça de 144 m é a torre vizinha, que já existe no OSM como outro prédio. A regra não acrescentaria nada.

**Dado inconsistente.** Algumas peças da Massing têm AVG_HEIGHT > 0 e MAX_HEIGHT = 0 (uma delas, na Bathurst, viraria uma torre falsa de 58 m). As peças novas exigem as duas alturas > 0; nenhuma peça do conjunto tem as duas iguais a zero. O uso de `massingHeight` nos prédios do OSM não muda.

- 2026-12-12, [0065](0065-tela-de-selecao-de-personagem.md): a pedido do usuário, o jogo volta a começar no portão do High Park; o início na CN Tower e a câmera de abertura saíram.
- 2026-12-17 — Spec 0072: a Gardiner (`motorway*` + `bridge`) deixou de ser desenhada no chão também no distrito; agora é um tabuleiro elevado (`toronto-gardiner.js`).

- 2026-12-17 (spec 0072, revisão das pontes): os muros do fosso param sob os tabuleiros da Spadina e da Blue Jays Way (`src/toronto-spans.js`).
- 2026-12-19 — [0078](0078-the-parker-v12.md): o pipeline de landmarks passa a ter landmarks fora do distrito (The Parker, Midtown) e um landmark `walkable` (o parque de 100 Broadway Ave: o contorno não é parede); pisos de landmark com `polygonOffset` −2 em `toronto-landmarks.js`.
- 2026-12-22: a [spec 0113](0113-union-station-sem-travar-e-carros-na-front.md): os volumes que pertencem a um marco passam por um teste de caixa antes da amostragem; o resultado é o mesmo.
- 2026-12-25 · [0145](0145-universidade-de-toronto-st-george.md): mais 13 marcos (campus St. George e dois campos) pelo mesmo pipeline; `landmark_layer` aceita `chain` e `holes`.
