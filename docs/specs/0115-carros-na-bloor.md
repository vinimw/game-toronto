# 0115 · Carros na Bloor St inteira, menos do que na Yonge

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** render, mapa-dados, performance
- **Depende de:** 0017 (trânsito da Bloor e da High Park Ave), 0018 (setores), 0096 (carros só em volta dela), 0109 (`createTraffic` atual)
- **Afeta:** `src/toronto-traffic.js` (`trafficPlan`, `createTraffic`), `src/toronto-street-art.js` (`sectionAt`), `src/toronto-scene.js`, `src/map-loader.js`, `tools/import_toronto_city.py` (`bloorDrives` no overview), `public/data/toronto-overview.json`, `tests/bloor-traffic.test.js` (novo)
- **Specs lidas antes de começar:** INDEX, 0017, 0072, 0096, 0099, 0109

## Contexto
Pedido do dono, com um print da Bloor Street West em 3752 m E, 1251 m N: "nessa av tbm devem ter carro mas com menos frequencia". Só o trecho dentro da cena original (perto do High Park, 1,4 km) tinha carros.

## Decisão
- **A Bloor inteira que existe no mapa**, 7,6 km, da borda oeste à borda leste. O overview leva as pistas da Bloor St W e E (`bloorDrives`, com tags e precisão total), que são emendadas ao trecho da cena original. É uma rua só para os carros, então nenhum carro some ou aparece na emenda.
- **Menos carros:** um a cada 200 m por sentido, em média. A Eglinton tem um a cada 115 m e a Yonge um a cada 65 m. São cerca de 76 carros ao todo (metade no Low), espalhados desde o início.
- **Faixa:** uma rota por sentido, na faixa de fora, medida a partir da borda interna da ciclovia. Os carros não entram na ciclovia nem cruzam a linha central.
- As conversões à direita na High Park Ave e os carros estacionados continuam como na 0017.
- Os carros são desenhados a até 420 m dela e são sólidos a até 60 m, como na 0096. Param para ela e mantêm distância.
- `createTraffic` ganhou dois campos opcionais por origem do plano, `spacing` (metros entre carros) e `every` (segundos entre entradas). Planos sem esses campos se comportam como antes.

## Alternativas consideradas
- Um trânsito separado só para o trecho novo: descartado; os carros sumiriam e apareceriam em 1208 m E, onde a cena original termina.
- Usar `avenueTrafficPlan` (duas faixas por sentido): descartado; a Bloor tem uma faixa por sentido e ciclovia em quase todo o trecho.
- Semáforos que mudam: fora do pedido. Nenhuma rua com carros cruza a Bloor, então os sinais seguem verdes, como nos outros cruzamentos sem carros na transversal.

## Impactos e riscos
- O trecho perto do High Park também passa à nova frequência.
- O trânsito da Bloor anda mesmo com ela longe (a rota passa pela cena original, que está sempre montada); custa cerca de 0,1 ms por passo e nada é desenhado além de 420 m.
- Com o Riverdale Park (spec 0114), o mapa ganhou um segundo pedaço da Bloor St E, no viaduto, separado deste por um trecho que não existe no mapa. Ele e a Danforth ficam sem carros nesta spec.
- A Front St W e a região da Union ficam fora desta spec.

## Resultado
Conferido no jogo no ponto do print, na calçada ao lado e perto da St George (5225 m E, 1682 m N, segundo print do dono): carros nas duas mãos, à direita da linha central e fora da ciclovia. Testes novos em `tests/bloor-traffic.test.js`: rotas contínuas de ponta a ponta, carros fora da ciclovia, um carro a cada 150 a 270 m por sentido durante dez minutos simulados sem sobreposição, e parada diante dela no ponto do print. `sectionAt` passa a pular as emendas já percorridas, com o mesmo resultado, porque a Bloor tem mais de cem trechos. O importador foi executado de novo e só o overview mudou. FPS em celular real não foi medido.

Link de teste: `?spawn=3772,-1264,1.87`.

## Notas posteriores
*(append-only)*
- 0119 (2026-12-23): o tráfego passou a respeitar faixas mais estreitas que o carro (`CAR_HALF`).
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md) (revisão 1): a Yonge do centro ganha carros próprios (`yongeTrafficPlan`), da Bloor à Front.
- **2026-12-24, spec 0138:** a Spadina ganhou carros com o mesmo sistema (`spadinaTrafficPlan`).
