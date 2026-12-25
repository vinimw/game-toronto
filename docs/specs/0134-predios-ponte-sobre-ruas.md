# 0134 · Prédios-ponte sobre ruas e relevo das ruas (Mount Pleasant Rd e outras)

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render, build-tooling
- **Depende de:** 0043 (volumes elevados por `min_height`), 0072 (regrade das ruas, decks de ponte), 0078 (`MIDTOWN_EDITS`), 0085 (pontes sobre terra), 0097 (Mount Pleasant ao norte da Eglinton)
- **Afeta:** `src/toronto-ground.js`, `src/toronto-spans.js`, `src/map-loader.js`, `public/data/toronto-land-spans.json`, `tools/build_land_spans.mjs`, `src/toronto-corridor.js`, `src/toronto-buildings.js`, `tools/toronto_corridor.py`, `public/data/toronto-context/toronto_34_-13.json` e `toronto_31_-3.json`
- **Specs lidas antes de começar:** 0043, 0078, 0097, 0119

## Contexto
Na Mount Pleasant Rd (6815 m E · 2531 m N) um prédio de tijolos de dois andares atravessava a rua inteira e o asfalto terminava nele.

## Decisão
No OSM o prédio (way 1002170070) é `building=yes` com `layer=1` e sem altura: um prédio-ponte, e a rua continua por baixo. O mesmo acontece na Elizabeth St (way 1364392677, `layer=2`, entre os hospitais). Os dois ganham `min_height` (5 m e 6 m) e `height` (9 m e 11 m) em `BRIDGE_BUILDINGS`, aplicado junto das edições da spec 0078, e os JSON dos setores foram ajustados do mesmo jeito. O desenho e a colisão já respeitam `min_height` (spec 0043), então a rua fica livre e o prédio vira uma passarela fechada.

**Revisão 1 (teste no Mac com GPU):** com o prédio suspenso a personagem ainda parava numa parede invisível: a faixa de recuo da fachada (spec 0083) continuava no chão. Prédios com `min_height` ≥ 2,5 m saem de `facingEdges` e do recuo das fachadas (`src/toronto-corridor.js`), e a ponte ganha a face de baixo (`soffit`, `src/toronto-buildings.js`). Teste novo: nenhuma aresta de recuo na ponte.

**Revisão 2 (pedido do dono):** o prédio suspenso da Mount Pleasant não agradou: a rua deve ficar livre, sem prédio flutuante. A passarela de tijolos (way 1002170070) liga duas alas da escola dos dois lados da rua e não há lote livre ao lado; as pontas dela são menores que o recuo da rua. Ela foi removida (`drop` em `MIDTOWN_EDITS`, JSON do setor ajustado); as alas da escola ficam como estão. A ponte da Elizabeth St continua elevada.

**Revisão 4 (teste no Mac, GPU):** o meio das pontes ficou reto, mas as entradas ainda mergulhavam e faltava asfalto nas pontas. Correções: pontes de várias ways do OSM ligadas pela ponta (Sherbourne St N, Bloor St E, Bathurst St) viram um deck só (antes cada way virava um deck que terminava no meio do vale: rampas de 25 a 48 %); `clearUnderDecks` corta só o que está mais de 3 m abaixo do deck (as rampas de acesso mantêm o asfalto); a suavização das ruas usa janela de 48 m e ignora amostras de outro nível (rua sob a ponte, terraço); pontes cortadas na borda do mapa (Glen Rd) ficam sem deck. Ruas acima de 14 %: 1 789 → 266; quebras acima de 10 %: 2 057 → 121.

Os carros do trânsito (`src/toronto-traffic.js`) agora se apoiam na rua sob as rodas (eixos a 1,3 m do meio) e inclinam o nariz nas subidas e descidas; antes ficavam sempre na horizontal e a frente entrava no asfalto nas ladeiras.

**Revisão 3 (vídeo do dono andando pela Mount Pleasant até a Bloor, e carros estranhos):** as ruas tinham subidas, degraus e faixas tortas. Duas causas no relevo, não nas faixas:
1. A Mount Pleasant passa por uma ponte de 110 m sobre o Rosedale Valley (OSM 3998143, `bridge=yes`). O HRDEM é o chão do vale, 16 m abaixo, e a rua mergulhava até 40 % de inclinação (e os carros junto). Faltava o deck.
2. O regrade das ruas (spec 0072) nivelava cada way do OSM sozinho; as ways têm 25 a 60 m, então cada uma virava um patamar, com degrau na junção (só as zonas de `SMOOTH_ZONES` suavizavam junto).
Correção na raiz: (a) todas as ruas passam a ser suavizadas junto com as que se ligam a elas (o caminho das zonas vale em todo o mapa; as zonas só mudam os parâmetros); (b) `tools/build_land_spans.mjs` acha todas as pontes mapeadas (`bridge=yes`) cujo chão fica 2,5 m ou mais abaixo da reta entre as pontas e gera `public/data/toronto-land-spans.json`, um deck reto entre os encontros com `fill` (a rua fica na linha do deck nas rampas, em vez de afundar na terra); 12 decks, entre eles Mount Pleasant (2), Bloor St E, Sherbourne St N, Spadina Ave (2), Bathurst St (2), Dundas St W, Glen Rd, Aldburn Rd, Elm Ridge Dr, Ridelle Ave; (c) o que passa por baixo de um deck (Rosedale Valley Rd) é cortado ali (`clearUnderDecks`), como já era com os trilhos, porque o chão é uma função só de x,z e a rua subiria no deck.
Medido nas ruas do mapa (394 458 amostras a cada 4 m): inclinação acima de 14 % de 1 789 para 438; quebras de inclinação acima de 10 % de 2 057 para 137. Na Mount Pleasant a inclinação máxima caiu de 98 % para 14 % entre a Bloor e o vale. `tests/street-grade.test.js` guarda esses números e confere que o arquivo de decks é o que a ferramenta gera.

## Alternativas consideradas
- Remendar só a Mount Pleasant: o vídeo mostrou o mesmo padrão em outras ruas e a medida confirmou (Bathurst, Spadina, Bloor E, Sherbourne), então a correção ficou na raiz.
- Descartar os prédios: a ponte é real e some da paisagem.
- Regra genérica em tempo de execução para todo `layer>=1`: muitos são telhados e coberturas já tratados à parte; arriscado. Uma varredura achou só estes dois sobre ruas com nome.

## Impactos e riscos
Só dois prédios mudam. Não há custo de FPS. Revisão 3 muda o chão de ruas do mapa inteiro (`regradeStreets`), então mexe em toda altura de rua e de quem anda nela (carros, personagem, mobiliário); o custo de CPU do regrade subiu de 1,9 s para 4,8 s no Node (carga do mapa). O importador reproduz os dois ajustes (não rodei o importador completo: depende do download do OSM).

## Resultado
Dois ajustes de dados, a saída do recuo e a face de baixo, `tests/bridge-buildings.test.js` (a planta cruza a rua e o vão livre é de pelo menos 5 m e 6 m). Em captura no jogo (software, lenta) o prédio da Mount Pleasant aparece suspenso; a captura direta da rua por baixo não terminou de carregar no contêiner. Testes: 800 de JS (suíte inteira) e importador. Os arquivos `toronto-map-detail.json` e `toronto-land-spans.json` foram regerados. **Fica de fora:** carros e caminhada conferidos no jogo com GPU (feito no Mac do dono, ver a PR); as ruas ainda com inclinação acima de 14 % são morros reais (Glen Rd, Sherbourne St N); conferência visual do dono; outros prédios de `layer` ≥ 1 sobre vielas particulares.

## Notas posteriores
*(append-only)*

## Revisão 5

- Teste no Mac (commit beb059a): faixas bege cruzavam a Mount Pleasant nas duas pontas da ponte (z -2258..-2264 e z -2361..-2367). Causa: o calçamento de bulevar do Midtown (retângulos de concreto de 12 m ao longo de ruas primárias/secundárias, `plazas`) cobria o asfalto sobre o deck e nas rampas.
- Correção: `src/toronto-corridor.js` não gera esse calçamento onde o segmento da rua está sobre um deck ou a até `half+4` m dele.
- Os degraus de 40-70 cm (Spadina, Dundas) ficam como estão: um ajuste na borda do deck foi testado e piorou a rampa sul da Mount Pleasant (12 % → 17 %), então foi desfeito.
- Validação: suíte completa (802) passa; capturas de cima das duas pontas sem faixa bege.

## Revisão 6

- Mancha verde na pista oeste da Spadina (5719, 1100): tampa de vala (`trench-caps`) invadia o asfalto. `buildTrenches` recebe `onStreet` (de `ground.onStreet`, ruas de carro do overview) e não desenha a tampa onde o meio dela cai sobre uma rua.
- Dundas (1626, 136): conferido de cima, a borda é calçada e talude; sem asfalto faltando.
- Sherbourne sul: a calçada separada da rua com gramado no meio é o mapeamento do OSM (`sidewalk=separate`); sem piso faltando.

## Revisão 7

- Manchas beges na Mount Pleasant ao norte da ponte (z ≈ -2405): o calçamento de bulevar só era retirado a `half+4` m do deck; agora a `half+30` m.
- Manchas marrons nas bordas da pista na ponta norte da ponte da Bathurst (5131, 1308): são o terreno do corte da ferrovia subindo sobre a borda da pista; não são tampas de vala (testado). Fica registrado como limitação conhecida.

## Revisão 8

- Degraus de 36-61 cm (Spadina, Dundas): a linha do deck de um `fill` ia reta da borda de uma aproximação à da outra e ficava até meio metro abaixo da rua no corte; `at()=max(terreno, deck)` dava então o degrau onde o terreno cai. Agora a linha parte do nível da rua na borda externa (`abutment` com `f=1`) e só inclina entre os pontos em que o terreno passa a cair mais de 0,75 m (`e0`/`e1` em `spanDecks`). As duas pistas da Spadina viram um deck só (`tools/build_land_spans.mjs` junta vãos paralelos a menos de 45 m).
- Fresta verde na emenda de duas vias com leve curva (Mount Pleasant, 6857,-2386): `buildStreetSurfaces` fecha a junta com um disco quando duas vias se encontram com desvio entre 1° e 34°.
- Rampa de 24 % da entrada oeste da Bloor E (7590,-2188): é a descida real da rua até o cruzamento com a Mount Pleasant, que é um viaduto sobre a avenida; fica para a PR do viaduto.

## Revisão 9

- Teste no Mac (62e98fe): a Spadina tinha dois decks no mesmo lugar, o da orla (`toronto-waterfront.json`, que já cobre as duas pistas) e o novo de `toronto-land-spans.json`; o chão seguia o antigo e a laje do novo aparecia sobre o asfalto (até 36 cm). `tools/build_land_spans.mjs` agora ignora pontes a menos de 30 m de um vão do `toronto-waterfront.json`; os vãos da Spadina saíram do arquivo (10 decks).

## Revisão 10

- Dundas (1652,147), degrau de 36 cm: o terreno da rua era mais alto que a linha do deck até a beira do corte e caía depois, e `at()=max(terreno, deck)` mostrava o salto. Cada ponta de um deck `fill` ganha um nível de saída (`ye0`/`ye1`): o maior terreno logo antes da beira do corte, no máximo 5 % acima do nível externo; a linha vai do nível externo até ele, e dele ao da outra ponta.
- Mount Pleasant (6854,-2403): sobra um degrau de uns 20 cm na ponta norte. Dois ajustes (média das amostras do abutment; suavização de 4 m na ponta) o tiravam mas empurravam a rampa sul acima de 12 %; foram desfeitos.

## Notas posteriores

- [0141](0141-contador-do-mapa-e-deploy.md): os contadores de `toronto-city.osm.json` não tinham acompanhado a retirada do conector sobre a Mount Pleasant Rd.
- 2026-12-25 · [0147](0147-universidade-de-toronto-st-george.md): as passagens do campus da Universidade de Toronto usam a mesma ideia (planta menos o corredor, laje por cima da altura livre) para os marcos.
