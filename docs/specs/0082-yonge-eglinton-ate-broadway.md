# 0082 · Fachadas da Yonge Street entre Eglinton e Broadway

- **Status:** implementada (validação em aparelho físico pendente)
- **Área:** render, assets, performance
- **Depende de:** 0017 (lotes de fachadas), 0018 (setores), 0077 (Midtown e terreno), 0080 (marcos vizinhos).
- **Specs consultadas:** INDEX, 0017, 0018, 0077 e 0080.
- **Afeta:** representação comercial no recorte Yonge–Eglinton a Broadway em `src/toronto-buildings.js`.

## Decisão

Usar as plantas e os pontos comerciais OSM já importados para diferenciar as unidades com frente para a Yonge. Priorizar o Yonge Eglinton Centre em 2300 Yonge, o TD na esquina oposta e o Tim Hortons de rua em 2377 Yonge. As capturas fornecidas orientam composição, materiais e cores. O [diretório do Centre](https://yongeeglintoncentre.com/directory), o [Cineplex](https://www.cineplex.com/theatre/cineplex-cinemas-yongeeglinton-and-vip) e o [diretório do bairro](https://yongeeglinton.com/restaurants-bars-cafes-2/) sustentam as identificações. O ponto OSM 524113889 identifica a unidade da Broadway. A presença dos demais comércios vem do snapshot OSM do jogo. Larguras de vitrines, modulação e tipografia são aproximações artísticas. As capturas não entram no jogo.

## Alternativas

Um letreiro por edifício perde a divisão entre estabelecimentos. Modelos completos por imóvel teriam custo de geração e streaming maior. Geometria e sinalização em lotes permitem detalhar as fachadas sobre as plantas existentes.

## Verificação

Comparar a esquina de Yonge/Eglinton, a subida pela Yonge e a chegada pela Broadway em enquadramentos equivalentes de desktop e mobile. Conferir as duas esquinas, a leitura dos letreiros e a ausência de sobreposição das vitrines. Registrar FPS em dispositivo móvel antes de expandir a área.

## Resultado

- Yonge Eglinton Centre com base envidraçada, volumes de fachada claros, átrio e letreiros do shopping, Cineplex, Winners, Pickle Barrel, Sephora e LCBO. A esquina oposta ganha os painéis verdes do TD.
- Vitrines divididas por unidade ao longo do trecho com pontos OSM e frente identificável para a Yonge. Em Broadway, a faixa preta, letras cursivas vermelhas e porta dupla vermelha destacam a unidade do Tim Hortons, ao lado da Mizzica e da Grazie.
- As fachadas reutilizam os lotes e o atlas dos setores. A representação conserva as plantas OSM, o relevo e as colisões existentes. As lojas intermediárias refletem a extração OSM disponível, sem confirmação individual da ocupação atual. O átrio, o volume do cinema e a tipografia foram simplificados para o jogo.
- Build de produção e testes de geometria e posicionamento passaram. As capturas do cruzamento, do TD, do trecho comercial e da Broadway foram inspecionadas no Chrome em desktop e com viewport de iPhone 13 emulada. O HUD indicou 60 FPS nessas vistas estáticas. Falta percorrer o trecho e medir FPS em celular físico.

## Revisão · Praça, vitrines e personagem de rua

O recuo do Centre recebe piso modular e mobiliário baixo, em arranjo interpretado a partir da praça nas referências fornecidas. O desenho deixa livres os acessos do TTC e a circulação pela esquina. As lojas recebem composições diferentes de porta, vitrine, marquise, cores e mostruário conforme o comércio. Um personagem fictício em situação de rua descansa junto à fachada do Tim Hortons com sua mochila e um copo. A figura é ambiental e carrega no setor da Broadway. Nenhum desses elementos exige uma textura ou um asset baixado.

As unidades da fileira de BMV Books e Post-Nup Pub acompanham o greide da calçada por loja. A referência exata de cada vitrine intermediária continua aproximada. Build e testes focados passaram. Revisão visual da praça, do comércio e do personagem no Chrome, com medição em aparelho físico ainda pendente.

## Revisão · Cobertura comercial e esquina nordeste

Atribuir as unidades térreas nomeadas do mapa às suas frentes de rua, inclusive quando os pontos ficam próximos. Pontos com o mesmo nome normalizado no mesmo prédio representam uma única unidade. Preservar os nomes do OSM e conferir as âncoras comerciais em fontes próprias: [Indigo](https://www.indigo.ca/pages/stores/278-indigo-yonge-and-eglinton), [entrada norte do Centre](https://yongeeglintoncentre.com/yecaccessibility), [Shoppers Drug Mart](https://www.shoppersdrugmart.ca/store-locator/store/0841?lang=en), [Metro](https://www.metro.ca/en/find-a-grocery/338), [Galleria](https://canadiangrocer.com/galleria-supermarket-opens-express-store-midtown-toronto), [TTC](https://www.ttc.ca/en/subway-stations/eglinton-station), [The Burger's Priest](https://www.theburgerspriest.com/en/locations/on/toronto/2-eglinton-ave-east) e [Moru](https://www.morukatsu.ca/). Na esquina nordeste, diferenciar o TD e os restaurantes do conjunto eCondos e incluir assentos no recuo. No Centre, colocar o Indigo na frente norte pela Yonge e indicar o Metro como comércio interno. No Edison Centre, sinalizar a unidade de 2345 Yonge. As posições e dimensões exatas das portas sem referência confirmada são aproximadas.

A frente de 2345 Yonge recebe um pódio visual contínuo sob as partes OSM existentes, com vitrines e letreiro do Shoppers Drug Mart. O Indigo recebe vitrine de livraria e letreiro próprio no lado norte do shopping. O Galleria mantém o nome OSM e ganha vitrine de mercado. O RBC usa o nome do próprio edifício quando não há um ponto comercial separado. As vitrines intermediárias usam os nomes e a ordem dos pontos mapeados, com divisão visual estimada. A sinalização de rua não reproduz cada unidade interna do shopping. O build e os testes de nomes e posicionamento passaram. As vistas do TD, Edison Centre, Galleria e Indigo foram conferidas no Chrome. Medição em celular físico pendente.

## Revisão · Eglinton Station e Yonge–Manor

Ativar os acessos fotografados de Eglinton para a mesma estação da Line 1, com aura no lado da calçada. Corrigir o vão indevido entre partes verticais do prédio da primeira captura e limitar a arborização em frente ao TD ao conjunto de quatro árvores. Estender o corredor jogável da Yonge em torno de Manor Road, abrangendo duas quadras ao norte e ao sul e as frentes transversais de Manor. Usar a malha OSM importada e os nomes comerciais mapeados, com destaque para [Açaí Brazil, 2039 Yonge](https://acaibrazil.ca/) e [Padaria Toronto, 5 Manor Rd E](https://www.mybia.ca/food). Os acessos da estação são conferidos com o [TTC](https://www.ttc.ca/subway-stations/eglinton-station). A alternativa de deslocar lojas para os setores existentes foi descartada porque perderia o endereço e a continuidade com o bairro.

A extensão usa o arquivo OSM do recorte `yonge-manor` e conserva a mesma projeção e o mesmo HRDEM. A última fileira incompleta de dados, rumo a Davisville, permanece como entorno. O açaí mantém a grafia do ponto OSM no letreiro. O renderizador fecha por baixo o balanço do sétimo pavimento do antigo Postal Station K. A frente do TD fica limitada a quatro árvores candidatas mapeadas. Os portais de Canada Square (392509132) e do pavilhão em Eglinton West (13003549645) compartilham o destino Eglinton. A chegada preferencial é pela calçada de Canada Square.

Verificação da revisão: os dois portais abriram o menu de Eglinton no Chrome. A viagem de ida e volta via St Clair West terminou na calçada de Canada Square. Foram comparadas as vistas da torre, da esquina do TD e das fachadas da Yonge–Manor. Testes JavaScript, build e checagem do pacote Pages passaram. As lojas de rua usam o cadastro OSM, com fachadas interpretadas onde faltam referências. A medição em celular físico segue pendente.

## Revisão · Continuidade até Davisville

Prolongar a Yonge de Manor até o cruzamento de Davisville com dados OSM e entorno suficiente atrás da última quadra. Reparar a depressão abrupta ao lado da calçada perto da interseção fotografada, preservando o desnível natural mais longe da rua. A loja de açaí continua no endereço importado. Evitar prolongar a avenida com geometria fictícia.

O recorte `yonge-davisville` foi arquivado e importado com a origem existente. A área ganha oito setores jogáveis e a Yonge encaixa nas divisas de Manor a Davisville, com o entorno continuando adiante. O fundo da escavação em Yonge/Soudan baixava mais de 15 m no HRDEM; o piso estimado foi ajustado à cota das calçadas próximas com a rotina de preenchimento existente. A malha e a altura usada pela personagem recebem o mesmo terreno. Build, checagem Pages e testes focados passaram. A jogabilidade dos pontos de Manor, Belsize e Davisville foi conferida no Chrome. A medição em celular físico segue pendente.

## Revisão · Arquitetura reconhecível da Yonge

Usar as capturas anexadas para interpretar materiais e volumes, com geometria original sobre as plantas OSM. Em Canada Square, trocar a leitura de sobrado por um pavilhão de vidro sob marquise mineral. No Centre, acentuar a entrada vertical envidraçada, painéis claros e frente do cinema. No Art Shoppe, distinguir o pódio envidraçado de Farm Boy e Staples da malha volumétrica das sacadas. Em Manor, modelar os detalhes Tudor junto à Padaria e Midnight Cookie, diferenciar as vitrines de ambos os lados do Açaí Brazil e recuperar a identidade do St. Louis de 2050 Yonge. As dimensões finas são interpretadas. As portas e o sistema de metrô existentes são preservados. Referências de identidade: [Farm Boy](https://www.farmboy.ca/stores/yonge-and-soudan/), [Staples](https://stores.staples.ca/on/toronto/office-supplies-ca-70.html), [The Cube](https://projects.pilkington.com/show/6696/Yonge-Eglinton-Centre-Complex.aspx) e [St. Louis](https://locations.stlouiswings.com/on-toronto-5101).

Resultado: o pavilhão de Canada Square ganhou vidro modulado, embasamento e coroamento mineral. Os volumes OSM do Cube e do cinema receberam fachadas envidraçadas, com painéis metálicos e sinalização em relevo no Centre. As paredes de 2149 Yonge distinguem os letreiros e a base comercial da malha de sacadas. Na Manor, uma entrada residencial separa as composições comerciais, com madeira escura e trepadeira estilizada. O St. Louis ganhou letreiro alto, marquise e terraço com guarda-corpo. As novas peças usam os lotes existentes. Build, pacote Pages e testes focados passaram. Foram inspecionadas vistas no Chrome desktop e mobile emulado. A medição em celular físico segue pendente.

## Notas posteriores · 0116

A [spec 0116](0116-personagem-sentado-no-tim-hortons.md) substitui a figura procedural ambiental junto ao Tim Hortons pelo personagem sentado fornecido pelo dono e pertences autorais, carregados e descartados com o setor da Broadway.
