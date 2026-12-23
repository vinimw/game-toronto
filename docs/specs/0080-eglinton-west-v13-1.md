# 0080 · EC Toronto, Northern District Library e Sake Bar Kushi no corredor Eglinton West (Toronto V13.1)

- **Status:** implementada, com pendências abertas até o ok do Vinicius (ver *Pendências abertas*); não dar como fechada antes disso
- **Data:** 2026-12-19
- **Área:** landmark, render, colisão, mapa-dados, ui, performance
- **Depende de:** 0043 (pipeline de landmarks: quadro, near/far, colisão pela planta, mapa), 0077 (Midtown, estação Eglinton, caixas e eixos do corredor), 0078 (âncoras, travessias automáticas de Midtown), 0079 (padrão de landmark de Midtown)
- **Afeta:** `tools/fetch_toronto_midtown.py` (modo `west`), `tools/data/toronto-midtown.osm-source.json.gz`, `tools/toronto_corridor.py` (`AXES`, `MIDTOWN_BOXES`, `LANDMARKS`), dados gerados (`toronto-city.osm.json`, `toronto-landmarks.json`, `toronto-overview.json`, `toronto-skyline.json`, setores `toronto_20..26_-27..-32`), `public/assets/landmarks/{ec-toronto,northern-district-library,sake-bar-kushi}-*.glb`, `tools/landmarks/` (gerador novo, glifos K U H I), `src/eglinton-west.js` (novo), `src/spawn-link.js` (novo), `src/main.js` (`?spawn=`), `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `tools/check-pages-dist.mjs`; revisão 1: `src/toronto-ground.js` (`SMOOTH_ZONES`), `public/assets/landmarks/north-toronto-community-centre-near.glb`, glifos A B Y Z 2 5 7; revisão 2: `src/toronto-street-art.js` (marcas com as ruas de borda), glifos M 1 4, `MIDTOWN_REFERENCE` (236106304, 42474461)
- **Specs lidas antes de começar:** INDEX, 0043, 0077, 0078, 0079

## Contexto
Task V13.1 do board (issue #58): recriar a EC Toronto (124 Eglinton Ave W, Suite 200) como landmark de memória, com o corredor real a pé desde a estação Eglinton, e, pelo adendo do dono, estender o corredor até o **Sake Bar Kushi** (257 Eglinton Ave W) e incluir a **biblioteca do bairro** (TPL Northern District, 40 Orchard View Blvd). Tudo só por fora: sem interiores, sem menu, sem memórias inventadas. Pedido do dono durante a task: um link de teste que já coloque a personagem no local novo.

## Identificação (fontes)
- **EC Toronto**: OSM way 78288184 (`building=office`, 4 andares, `addr 124 Eglinton Avenue West`), lado norte da Eglinton, entre Edith Dr e Henning Ave. Anúncios de locação (Avison Young, LoopNet, CommercialCafe): prédio de escritórios de 4 andares, 1987, reformado em 2023. A escola fica no 2º andar (página oficial da EC). O dono não indicou outro endereço nem outra época: vale o prédio atual.
- **Biblioteca**: OSM node 291954268 (`amenity=library`, "Toronto Public Library - Northern District", 40 Orchard View Blvd) dentro do pódio 56476847 (2 andares; nota OSM: biblioteca no térreo, escritórios no 2º e 3º, apartamentos acima), com a torre do Stanley Knowles Co-op (`building:part` 167925820, níveis 2 a 17) por cima; entrada principal mapeada (node 1300861036) no lado leste. Arquivo digital da TPL: prédio de concreto de 1975, Pentland and Baker Architects. É a filial óbvia do bairro (uma quadra ao norte da Eglinton, a 100 m da Yonge); fica registrada como a interpretação do "library nearby" do adendo.
- **Sake Bar Kushi**: OSM node 6358860983 (`amenity=restaurant`, "Kushi Sake Bar", 257 Eglinton Ave W), dentro da fileira térrea de lojas 104938638 (`building=retail`, lado sul da Eglinton, logo a oeste da Oriole Pkwy). Fachada real não verificada em fonte aberta; BlogTO (2013) só descreve o interior.
- Orientação conferida: Eglinton corre de ESE para WNW; a EC fica ao **norte** da avenida (frente para o sul), o Kushi ao **sul** (frente para o norte), a biblioteca de frente para a Orchard View (ao sul dela) com a Helendale Ave atrás.

## Decisão
1. **OSM a oeste**: o arquivo de Midtown (0077) parava em −79,4065, sem a quadra do Kushi. `fetch_toronto_midtown.py west` baixou a faixa 43,7025–43,7075 N × 79,4095–79,4065 W e só **acrescentou** elementos que não estavam arquivados (3056), sem trocar os existentes, para não mexer nos setores aprovados.
2. **Corredor**: o eixo `Eglinton Avenue West` vai até −79,4072 (passando a Oriole Pkwy até a Highbourne Rd); `MIDTOWN_BOXES` ganha a caixa da faixa oeste (x 4470–4712, z −5960…−5700), então ali valem calçadas pavimentadas, travessias automáticas e o resto do tratamento de Midtown. O setor `toronto:22:-30` virou jogável; os setores `toronto_20..24_-27..-32` novos são de contexto.
3. **Três landmarks** no pipeline da 0043: `ec-toronto` (78288184), `northern-district-library` (56476847 + parte 167925820, entrada 1300861036) e `sake-bar-kushi` (104938638). Saem dos setores genéricos e são sólidos pela planta.
4. **Modelos gerados** (`tools/landmarks/eglinton-west.mjs`, geometria original, sem textura):
   - EC (near, 68 KB): bloco de escritórios dos anos 80, térreo envidraçado entre pilares de concreto pré-moldado, três andares de painéis com janela em fita, platibanda e casa de máquinas; entrada no meio da frente da Eglinton com marquise e faixa de letreiro **sem texto**.
   - Biblioteca (near 396 KB, far 9 KB): pódio de concreto de dois andares com vidro alto entre aletas nas frentes de rua, fascia profunda, a torre de tijolo com faixa de janelas por andar; vestíbulo de vidro e marquise na entrada leste. O far é a silhueta (a torre se vê da Yonge).
   - Kushi (near, 68 KB): fileira térrea de estuque com três vitrines e faixas de letreiro; a unidade do Kushi (a do meio, sob o ponto OSM) em madeira escura, vidro quente, cortina de tecido na porta, duas lanternas vermelhas e placa com "KUSHI" em letras de caixa (fonte própria do projeto; glifos K U H I adicionados).
5. **Âncoras** (`src/eglinton-west.js`, `content: 'pending'`, ids estáveis para a V17/V19): `ec-toronto:entrance`, `ec-toronto:eglinton-view`, `northern-district-library:entrance`, `northern-district-library:orchard-view`, `sake-bar-kushi:entrance`, `sake-bar-kushi:eglinton-view`. Todas em calçada, fora de qualquer prédio, voltadas para o assunto.
6. **Descoberta e mapa**: três chegadas `discovery` (7 m, por fora), com texto em inglês só com fatos públicos; a biblioteca usa a entrada mapeada; EC e Kushi a porta calculada da planta. Contorno e rótulo saem pelo desenho de landmarks do mapa.
7. **Links de teste** (`src/spawn-link.js`): `?spawn=<id da âncora>` (ou o id do landmark, que vale a âncora `:entrance`) coloca a personagem nesse ponto seguro, virada para o assunto, **em qualquer build** (inclusive GitHub Pages), com um aviso "Test link: you start at …". Com `&character=woman` (ou `man`) entra direto sem a tela de escolha. Ids desconhecidos são ignorados. Os flags de desenvolvimento `?city=`/`?at=` continuam valendo e têm precedência.

## Alternativas consideradas
- Baixar de novo toda a área de Midtown — rejeitada: traria edições novas do OSM para setores já aprovados.
- Esticar a caixa de Midtown inteira para oeste — rejeitada: mexeria em quadras residenciais ao norte e ao sul fora do escopo; uma caixa só para a faixa basta.
- Escrever "EC" ou o logotipo na fachada da EC — rejeitada: sem referência visual aberta da sinalização real e marca de terceiros; fica a faixa de letreiro vazia.
- Spawn por URL só em desenvolvimento (como `?city=`) — rejeitada: o dono testa pelos links do Pages.
- Filial da biblioteca de Locke ou de Forest Hill — rejeitadas: a Northern District é a do bairro e a mais próxima do corredor.

## Impactos e riscos
- Dados: setores do Midtown a oeste mudaram (faixa nova); `toronto_25_-30` e `toronto_26_-32` só perderam o prédio que virou landmark. Fora de Midtown nada muda.
- Desempenho: três GLB near (68 + 396 + 68 KB) carregam a 300–400 m; o far da biblioteca (9 KB) fica sempre.
- `edges()` de `the-parker.js` acerta a normal pelo sinal da área, o que falha em plantas com reentrâncias como a da biblioteca; `eglinton-west.js` usa a própria `edges()` com teste de ponto na planta. `prism()` só desenha paredes para fora em anéis de área positiva; o gerador inverte os demais.

## Resultado
- **Arquivos**: `tools/fetch_toronto_midtown.py`, `tools/toronto_corridor.py`, `tools/landmarks/eglinton-west.mjs`, `tools/landmarks/build-landmarks.mjs`, `tools/landmarks/letters.mjs`, `src/eglinton-west.js`, `src/spawn-link.js`, `src/main.js`, `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `tools/check-pages-dist.mjs`, `tools/review/eglinton-west.mjs` (vistas, medição e os três links de spawn), `tests/eglinton-west.test.js` (7 testes), `tools/test_import_toronto_city.py`, dados e GLBs gerados.
- **Testes**: `npm test` 437/437 (JS) e 14/14 do importador; `npm run build` e build do Pages com `PAGES_BASE_PATH=/game-toronto/` + `check-pages-dist` OK. Cobertura: identidade e orientação das plantas, setores sem os prédios e com a faixa nova, orçamento dos GLBs, colisão, âncoras seguras (fora de landmarks e de prédios genéricos), descobertas nas portas, caminho a pé da estação Eglinton e de The Parker até as seis âncoras, e `?spawn=`.
- **Medição** (`tools/review/eglinton-west.mjs`, Chrome com GPU Metal no Mac do dono, perfil desktop-balanced, 10 vistas, sem erros de console): 118 a 371 draw calls e 1,11 a 2,23 M de triângulos na cena inteira (a vista aérea é o máximo); o HUD marcou 60 FPS / 16,7 ms em todas as vistas (limite do vsync). **p95 de quadro e celular não foram medidos**: medir no aparelho antes de expandir o mapa (AGENTS.md).
- **Links de spawn conferidos**: os três abriram com a personagem em 5044 E · 5970 N (EC), 5257 E · 6227 N (biblioteca) e 4676 E · 5843 N (Kushi), o modelo near carregado e a descoberta disparada.
- **Limitações**: as três fachadas são interpretação (cores, ritmo de janelas, alturas de andar, entradas, divisão da fileira de lojas e o visual do Kushi estimados); EC sem letreiro; nenhum interior; a frente real do Kushi não foi verificada; o setor `toronto:22:-30` (Avenue Rd) tem dados de Midtown só até x 4470.
- **Checklist manual**: pegar o metrô até Eglinton e andar pela Eglinton W até a EC, seguir até o Kushi e voltar; subir pela Duplex/Orchard View até a biblioteca; ir e voltar de The Parker/Broadway; comparar fachadas e ruas com o lugar real; conferir marcadores no mapa, colisão e o celular; testar os links `?spawn=`.

## Revisão 1 (feedback do dono no PR #66)
- **Pedido**: Kushi bem parecido com o real; caminho até o Kushi sem ruas "quadriculadas" e com nivelamento sutil; replicar o ginásio perto da biblioteca; entorno da EC mais fiel.
- **Kushi**: refeito a partir da descrição da foto de rua que o dono mandou (só observação; nenhuma textura ou imagem do Google copiada). Fachada de tijolo escuro de 2 andares, 3 janelas de caixilho escuro no alto e ar-condicionado de janela; no térreo, da esquerda para a direita, painel de madeira envelhecida "IZAKAYA", vitrine escura com discos laranja, porta de vidro recuada sob placa branca quadrada com anel preto e "KUSHI", segunda vitrine e painel "SAKE BAR". Vizinho a oeste em painéis cinza-claros com porta preta nº 257 e janela grande. Na calçada: 4 floreiras de concreto, árvore sem folhas, poste com 2 cestos de flores, bicicletário em forma de flor e faixa verde de ciclovia em frente ao lote. A frente fica na projeção do ponto OSM do Kushi; largura de 10 m.
- **Ginásio**: interpretado como o North Toronto Memorial Community Centre (200 Eglinton Ave W, way 42474462, piscina 121510308, entrada 2065748023), o centro da Prefeitura com ginásio e piscina na cobertura ao lado do Eglinton Park, a ~375 m da biblioteca. Corpo de concreto de 9,2 m, lados da rua em vidro com aletas de madeira, deck com piscina e guarda-corpo de vidro, âncoras `north-toronto-community-centre:entrance` e `:eglinton-front`, descoberta na entrada. **A confirmar com o dono** que é esse o ginásio.
- **Ruas**: `regradeStreets` ganhou `SMOOTH_ZONES` (só a faixa da Eglinton W, x 4470–5400): janela 64 m, transição 16 m e 8 passos nas calçadas, contra 28/7/4 no resto. The Parker e Broadway mantêm o chão. O gerador de landmarks passa a calcular o chão dos 4 prédios do corredor com o terreno já regradado pelas ruas do overview, para que as bases fiquem na calçada.
- **Alternativas**: suavizar o mapa inteiro (descartado: mexe no chão de specs já fechadas); desenhar ciclovia verde em toda a Eglinton (fica para outra task: as ciclovias do OSM são `highway=cycleway` separadas e pedem mudança no renderizador de ruas).
- **Validação**: `npm test`, `npm run build` e build do Pages com `check-pages-dist`; capturas do Kushi (frente e diagonal) e do centro (frente e aérea) no Chrome com GPU Metal, 60 FPS no HUD e sem erros; `tests/eglinton-west.test.js` com 8 testes (frente do Kushi ≥ 9,5 m, vizinho ≥ 4 m, ponto OSM dentro do vão do Kushi; identidade, frente sul e piscina dentro da planta do centro; `SMOOTH_ZONES`).
- **Limitações**: entorno da EC sem mudança, por falta de referência verificada (pedir fotos ao dono); contornos de calçada serrilhados nas esquinas e a ciclovia verde contínua da Eglinton ficam de fora; fachada do centro é interpretação.

## Revisão 2 (respostas do dono no PR #66)
- **Ginásio**: o dono confirmou o North Toronto Memorial Community Centre; só o chão mudou (modelo refeito sobre o novo nivelamento).
- **Ruas da Eglinton W junto ao Kushi** (pontos do dono: ~4620 E · 5836 N e o cruzamento com a Avenue Rd, 4557–4674 E). Diagnóstico com perfil medido no jogo: o OSM corta a Eglinton em ways de ~50 m e cada way era suavizada sozinha, então cada uma virava um patamar plano, com quedas de 2 a 2,6 m nas emendas (63,06 → 62,51 → 59,26 → 56,63 → 54,97 m). Era a "escada" e a "dobra" da pista e das calçadas. Além disso, a linha amarela dupla quebrava em x 4600, a borda entre setores: a Eglinton passa de 4 para 3 faixas logo ali, e cada setor fazia a transição sozinho.
  - `regradeStreets`: dentro de `SMOOTH_ZONES`, as amostras do eixo de todas as ruas são suavizadas juntas (gaussiana de 64 m, sem olhar a qual way pertencem). Cada célula pega a média das amostras próximas, ponderada pela distância, e a transição usa a distância mais curta. O greide segue contínuo por emendas e cruzamentos. Medido depois: a queda máxima é de 0,33 m a cada 6 m (~5,5 %) e não há desnível na seção transversal da pista e das calçadas. Fora das zonas nada muda.
  - `buildStreetSurfaces`: `markingPlan` passa a receber também as ruas de borda (as do setor vizinho), para a transição de faixas ser igual dos dois lados da borda; a pintura continua recortada no setor.
  - Alternativas: juntar as ways por nome antes de suavizar (deixa degrau nos cruzamentos); aumentar a janela por way (não resolve ways curtas). Abaulamento da pista ("crown") e meio-fio com degrau não cabem na grade de 8 m: ficam de fora.
- **EC Toronto** (foto de rua do dono, só como observação; nada copiado do Google). O prédio virou dois volumes:
  - a oeste, cortina de vidro azul-escuro com grade de montantes e uma faixa azul e magenta no topo, sem letras;
  - a leste, tijolo cor de areia com fileiras regulares de janelas de moldura escura;
  - no centro, a entrada recuada sob um pórtico de tijolo com pilares e cantos de tijolo vermelho, porta de vidro, "124" em cima e dois degraus.
  - O térreo tem pilares de tijolo e quatro lojas: mercearia com letreiro "MARKET" e bancas de frutas e flores; uma vitrine escura; uma loja de material de arte com um emblema redondo vermelho liso (sem logotipo nem marca); e uma loja de vitrines vermelhas e brancas.
  - Na calçada: banco, bicicleta parada, placa e a faixa verde da ciclovia junto ao meio-fio.
  - Vizinhos via `MIDTOWN_REFERENCE`, só onde o OSM não diz nada: o escritório atrás (236106304) ganha `building:material=glass` e o prédio de apartamentos a oeste (42474461), concreto claro.
- **Validação**: `npm test` (JS + importador), `npm run build` e build do Pages com `check-pages-dist`. Capturas antes e depois na Eglinton W (x 4600–4650, cruzamento da Avenue Rd) e da EC, no Chrome com GPU Metal: 60 FPS no HUD, sem erros. Teste novo de continuidade do greide com ways curtas.
- **Limitações**: sem carros estacionados (o avatar atravessaria os modelos); letreiros das lojas genéricos (só "MARKET"); proporções e cores estimadas; cruzamento da Avenue Rd ainda sem meio-fio em relevo.

## Pendências abertas até o ok do Vinicius
O dono aprovou a V13.1 por ora (revisões 1 e 2), mas esta spec só fecha quando ele der o ok destes itens. Cada item vai para uma task própria, com spec própria, quando for detalhado.
- **Parkwood (6 Parkwood Ave):** ajustes pendentes, inclusive no próprio prédio, a detalhar com o dono (ele mandou referência de rua). Fica aberto até ele dar o ok de Parkwood.
- **Região de The Parker e da Eglinton:** itens pendentes, a detalhar. Os resíduos conhecidos desta PR:
  - carros estacionados não colocados (a personagem atravessaria os modelos);
  - meio-fio em relevo e abaulamento da pista, que não cabem na grade de 8 m do terreno;
  - contornos serrilhados de calçada nas esquinas;
  - a ciclovia verde contínua da Eglinton só aparece em frente ao Kushi e à EC;
  - as fachadas são interpretações; a faixa do topo e as lojas da EC não têm texto, fora "MARKET" e "124";
  - a frente real do Kushi não foi conferida no local (só pela foto do dono).

## Notas posteriores
*(append-only)*
- 2026-12-20 — [0083](0083-chinatown-v15.md): `spawn-link.js` passou a incluir as âncoras de Chinatown e do Street Grill Bar (`?spawn=chinatown:spadina-dundas`, `?spawn=street-grill-bar`).
- 0095: a Eglinton Ave W continua a oeste da faixa (arquivo `toronto-north-west`); os setores da faixa só ganham o que estava fora das caixas antigas.
- [0126](0126-salvar-e-continuar-em-outro-aparelho.md): links com `?spawn=` não leem nem mudam o lugar salvo.
