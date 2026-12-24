# 0143 · Calçadas de ponte sobre ruas (viaduto da Bloor St E sobre a Mount Pleasant Rd)

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-24
- **Área:** mapa-dados, render
- **Depende de:** 0134 (decks e nivelamento das ruas), 0018 (superfícies das ruas)
- **Afeta:** `src/toronto-corridor.js`, `tests/bridge-walks.test.js`
- **Specs lidas antes de começar:** 0134, 0083

## Contexto
Em 6880–6908 m E · 2155–2201 m N a Bloor St E é um viaduto curto (OSM 27294055, `bridge=yes`, `layer=1`) sobre as pistas da Mount Pleasant Rd, com calçadas de ponte próprias (42980677 e 42980678). O chão do jogo tem uma altura só por ponto: a calçada de ponte caía sobre o asfalto da Mount Pleasant como tiras bege atravessando a pista (vídeo do dono).

## Decisão
Calçadas e passarelas com `bridge` que cruzam o eixo de uma rua de carro sem `bridge` não são desenhadas (`dropWalksOverStreets`, depois de `clearUnderDecks`). A rua de baixo mantém o asfalto; a rua da ponte continua.

## Alternativas consideradas
- Cortar a rua de baixo: some a Mount Pleasant, que é a rua mais usada no trecho.
- Camadas de chão (como o Gardiner): resolve de verdade, mas é uma mudança grande do modelo de chão; fica para quando houver mais cruzamentos assim.

## Fora desta spec
A rampa de 24–31 % na entrada oeste da Bloor E (7590, -2194) é a descida real da rua até o cruzamento; mexer nela sobe a ponte inteira e exige o chão em camadas.

## Validação
- `tests/bridge-walks.test.js`; suíte completa.
- Captura de cima do cruzamento sem tiras sobre o asfalto.

## Revisão 1
- Teste no Mac: a passarela independente de (6805,-2499) a (6838,-2509) (resto do conector da escola, cujo prédio foi removido na spec 0134) caía como faixa bege sobre a Mount Pleasant. Toda calçada com `bridge` que cruza uma rua de carro sem `bridge` deixa de ser desenhada (a de (6849,-2055), sob um prédio-passagem suspenso, também).
- Entrada oeste do Viaduto da Bloor (7590,-2194), rampa de 24-31 %: a rua caía 3 m nos últimos 10 m antes do deck por causa da borda do vale (o terreno cai antes do início do `bridge=yes`). `tools/build_land_spans.mjs` alarga a aproximação desse deck (28 m, até o terreno ficar calmo: < 6 % em 8 m); a rua corre nivelada (~2 m) até o viaduto. Em Mount Pleasant, Sherbourne, Bathurst e Aldburn alargar a aproximação só trocou os degraus de lugar, então só a Bloor (`WIDE_APPROACH`) usa.

## Revisão 2 (passarela de vidro sobre a Mount Pleasant, 6884 m E · 2043 m N)
- A personagem não passava pela Mount Pleasant sob a passarela de vidro entre os dois prédios: a passarela (OSM 995774008) tem `building:min_level=1` e `layer=1`, sem `min_height`, e a faixa de recuo de fachada (spec 0083) criava barreiras invisíveis na rua sob ela. `raised()` em `corridorWorld` agora também vale para `building:min_level` ≥ 1 (sem recuo e sem fachada).
- Varredura em todos os setores: 20 prédios ou partes elevados cruzam ruas de carro. Com as personagens andando pelos eixos das ruas, só restou bloqueio em `Sterling Road` (1672,-67): o prédio industrial 67741496 (Nestlé, `layer=1`) tem o contorno inteiro sobre a rua, com a parte elevada só no conector; fica como pendência (não pedido).

## Revisão 3 (Sterling Road, Nestlé Canada)
- O contorno do prédio industrial 67741496 inclui o conector elevado entre as duas alas como parte do contorno no chão (a parte 1563400794 tem `min_level=2`), e isso era uma parede de tijolo sobre a Sterling Road (1672,-67): o jogador parava dos dois lados. `splitConnector` (em `corridorWorld`) divide o contorno nas duas alas; o conector continua sendo a parte elevada.
- Teste no Mac: com o contorno dividido a parte do conector (centro sobre a rua) não era mais desenhada. O conector agora é um prédio elevado próprio (`building:levels=3`, `building:min_level=2`, id `…c`) e a parte original sai de `buildingParts` para não ser desenhada duas vezes.
