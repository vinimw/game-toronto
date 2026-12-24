# 0135 · Calçadas de ponte sobre ruas (viaduto da Bloor St E sobre a Mount Pleasant Rd)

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
