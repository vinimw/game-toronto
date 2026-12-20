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
