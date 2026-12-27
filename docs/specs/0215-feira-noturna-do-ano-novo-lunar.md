# 0215 · Feira noturna do Ano Novo Lunar no gramado do Stanley Barracks

- **Status:** implementada (validação do dono e FPS em celular pendentes)
- **Data:** 2026-12-27
- **Área:** render, mapa-dados, performance
- **Depende de:** 0043 (obstáculos e prédios de landmark), 0133 (Exhibition Place), 0153 (luz da noite sem luzes reais), 0174 (CNE Midway, o modelo de plano e construtor por setor)
- **Afeta:** `src/toronto-corridor.js` (a feira entra no setor e as árvores saem do chão dela), `src/spawn-link.js` (`?spawn=night-market`); `src/night-market.js`, `src/night-market-build.js`, `tests/night-market.test.js`
- **Specs lidas antes de começar:** README, INDEX, 0133, 0153, 0174, 0211 (a barraca do High Park, ainda aberta)

## Contexto
O dono mandou um print do jogo (4140 m E, −2110 m N, olhando para o sul, com o prédio de tijolos à frente) e quatro fotos de um evento do Ano Novo Lunar que houve nesse lugar: fileiras de lanternas vermelhas penduradas em treliças pretas, uma ponte vermelha em arco sobre um lago raso e escuro, cerejeiras cor-de-rosa, lanternas âmbar de papel flutuando, um chafariz iluminado e um painel vermelho e verde-azulado com pagodes e o letreiro "Waterfront Night Market". Pediu um espaço com barraquinhas de venda e, no meio, onde os caminhos desenham um padrão no gramado, um jardim chinês bem parecido com as fotos.

O lugar é o gramado diante do **Stanley Barracks** (o prédio de tijolos de três andares, OSM 34530532), no Exhibition Place, setor `toronto:20:10`.

## Decisão
1. **Plano próprio** (`src/night-market.js`), no mesmo molde do CNE Midway: um quadro de coordenadas `u`/`v` girado −29° (o eixo comprido do prédio), com origem em (4150, 2146). Tudo fica num só setor. Cada peça tem posição de mundo, colisão e rótulo.
2. **O jardim**, do desenho das fotos: lago de 27 × 12,5 m com moldura de treliça preta e saias que descem até o gramado (o chão varia ±0,3 m), quatro postes vermelhos de canto com telhadinho e esfera dourada, **ponte vermelha em arco** com corrimãos, corrimão preto interno e dois patamares com degraus de palco, 58 lanternas quadradas âmbar flutuando, um chafariz iluminado, o **painel de fundo** (duas folhas: pagodes, galhos de cerejeira e "WATERFRONT NIGHT MARKET") sobre treliça, e **catorze cerejeiras** de flor falsa rosa.
3. **Lanternas e treliças:** cinco pórticos de treliça preta cruzam o jardim; entre eles correm onze cabos com cerca de 250 lanternas vermelhas de comprimentos diferentes, com borla. Com `quality: low` a densidade cai.
4. **Dezoito barraquinhas** brancas (tendas de pico) em volta: duas fileiras ao norte (com um vão na frente da chegada), uma coluna em cada lado e quatro ao sul. Cada uma tem letreiro com o que vende, em inglês (dumplings, bubble tea, espetinhos, waffles de ovo, bao, macarrão, rolinhos, taiyaki, mochi, frutas cristalizadas, chá, lanternas, brinquedos, frutas, batata espiral, takoyaki, manga, bebidas de soja), mercadoria no balcão e lâmpadas. **São cenário:** o dono não disse que se compra nelas, então não há interação (a barraca de cachorro-quente do High Park, spec 0211, continua sendo a única com compra).
5. **Noite sem luz real (0153):** o brilho é um atributo por vértice lido contra `night.amount`: lanternas, lâmpadas, brasas e chafariz acendem à noite; o painel e os letreiros têm emissivo; duas lavagens aditivas (roxo e azul) iluminam o painel, como nas fotos. Halos de pontos (`lampHalos`) nas lanternas e nas tendas. Nada se move nem calcula por quadro.
6. **Chão da feira:** nenhuma árvore (OSM, da cidade ou estimada) fica dentro do retângulo `PLAZA` (+1,5 m); as demais continuam. Os caminhos do OSM ficam como estão e passam por baixo das tendas e do lago.
7. **Colisão:** tendas, lago, painel, pés dos pórticos e cerejeiras bloqueiam; as lanternas ficam acima da cabeça. A ponte é só visual: o lago a separa, ela anda em volta.
8. **Link de teste:** `?spawn=night-market` (ou `?spawn=4139.58,2127.2,-2.635` na forma de coordenadas, a uns 17 m do ponto do print do dono) põe a personagem na entrada norte, olhando o eixo do jardim; `&hour=21:30&hold` para ver à noite.

## Alternativas consideradas
- Ponte para andar em cima: precisaria de convés com altura própria (como `toronto-spans.js`) e de rampas nos dois patamares; o pedido era "bem parecido", não atravessável. Fica como follow-up se o dono quiser.
- Barracas com compra: ele não disse o que vendem nem se compra; deixei cenário com letreiros e mercadoria. Fácil de ligar depois ao mecanismo de `shops.js`.
- Plano alinhado aos eixos do mundo: as tendas e o jardim ficariam tortos em relação ao prédio e aos caminhos, que seguem o eixo dele.
- Lanternas como `InstancedMesh`: mais leve, mas separaria o brilho por vértice e a mesma lógica de noite; a malha única mesclada já atende (≈ 25 mil triângulos nas lanternas).

## Impactos e riscos
- **Custo:** cerca de 62 mil triângulos no setor `toronto:20:10` em `high` (51 mil em `low`), uma malha de estruturas, uma de letreiros, uma de painéis, o lago, a lavagem e um `Points`. FPS em celular real **não medido** (regra do `AGENTS.md`).
- O corredor só chama o construtor no setor da feira; nos outros o retorno é nulo e o custo é zero.
- O letreiro leva o nome do evento real, só como texto de cenário; sem logotipo nem a arte dele.
- Conflito esperado com outras PRs: `src/toronto-corridor.js` e `src/spawn-link.js` (uma linha cada).

## Resultado
Feira no mapa, vista no navegador de dia (14:00) e à noite (21:30) em: chegada pelo norte, a ponte e o lago, as tendas por perto e a vista aérea. `tests/night-market.test.js` (setor único, prédios e ruas livres, nenhuma peça sobreposta, chegada livre, letreiros em inglês, orçamento de triângulos). FPS em celular real não medido; chafariz e flutuantes estáticos (sem animação).

## Notas posteriores
*(append-only)*
