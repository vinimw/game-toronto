# 0138 · Carros e streetcar na Spadina

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-24
- **Área:** mapa-dados, render, performance
- **Depende de:** 0043, 0072, 0099, 0102, 0115, 0134
- **Afeta:** 0099 (o código da linha de streetcar passa a servir duas linhas), 0072 (carros da Queens Quay cedem a vez ao streetcar), 0102 (mapa ao sul da Bloor), `src/streetcar-*.js`, `src/toronto-traffic.js`, `src/toronto-scene.js`, `src/toronto-corridor.js`, `src/map-loader.js`, `src/world.js`, `tools/import_toronto_city.py`, `public/data/toronto-context/`
- **Specs lidas antes de começar:** 0043, 0072, 0087, 0099, 0102, 0109, 0115, 0127, 0134

## Contexto
Pedido do dono: "na spadina precisa ter carros e se possível o street car passando também", com uma imagem da ponte da Spadina sobre a ferrovia. A rua e os trilhos existiam, mas estavam vazios.

## Decisão
1. **Carros** (`spadinaTrafficPlan`): duas faixas por sentido, da Bloor até antes da Queens Quay, com o modelo e as regras das outras avenidas (0115). Um carro a cada 80 m, no máximo 88. Semáforos sempre verdes, como na Yonge.
2. **Streetcar 510** (`public/data/toronto-spadina.json`, gerado por `tools/build_spadina.mjs`): segue os trilhos do OSM, do túnel ao norte da Sussex Ave até o laço da Queens Quay e de volta. São 12 carros, que abrem as portas nas paradas do OSM. O pedido foi só ver passar, então **não há embarque** (`boarding:false`).
3. **Reuso da 0099:** linha, simulação, veículo, rampa e túnel são os da St Clair. Uma linha sem `section` não ganha plataformas, canteiros nem árvores; os fios seguem os trilhos.
4. **Quem dá a vez.** Na Queens Quay o 510 cruza as faixas de carros: eles param para o streetcar, e o streetcar espera o carro que já está no trilho.
5. **Spadina Crescent:** no lado oeste só cabe uma faixa ao lado do trilho. A faixa de dentro se junta à de fora naquele trecho.
6. **Buraco no mapa.** Entre a Richmond e a Front nenhum arquivo do OSM cobria a Spadina: não havia rua, calçada nem trilho. `tools/fetch_toronto_spadina.py` arquiva a faixa, e o importador acrescenta ruas, calçadas e trilhos.
7. **Caminho livre:** postes, semáforos e árvores gerados dentro do espaço do streetcar ou da rampa saem (`trackClear`).

## Alternativas consideradas
- Streetcar só no trecho da imagem: apareceria e sumiria no meio da rua.
- Traçado desenhado à mão: não acompanharia os trilhos que o jogo já desenha.
- Embarque como na St Clair: não foi pedido e exige paradas acabadas. Fica como continuação possível.
- Prédios nos quarteirões vazios de King e Spadina: outra entrega, com as fachadas da PR 81.

## Impactos e riscos
- Desempenho: carros e streetcars só são desenhados perto dela; a simulação do 510 roda sempre e não cria malhas.
- Importação: além dos acréscimos, saíram cerca de 20 árvores da base da cidade que ficariam coladas nas ruas novas.
- Os carros aparecem e somem nas pontas do trajeto, como na Yonge.

## Resultado
- Spadina com 4 rotas de carros (2 por sentido, cerca de 3,3 km) e 12 streetcars numa linha de 6,8 km, com 18 paradas.
- O mapa ganhou a rua, as calçadas, as transversais e os trilhos entre a Richmond e a Front (setores 26 a 28, linhas 2 a 6).
- **Verificação:** `tests/spadina.test.js` (dados reproduzíveis, linha contínua, todas as paradas servidas, distância dos carros ao trilho e à rampa, nenhuma batida e ninguém preso na Queens Quay); os 818 testes, os 17 do importador e o build do Pages passam. Imagens no Chromium com `tools/review/spadina.mjs`: ponte, King, Dundas, Spadina Crescent, rampa e laço, e a ponte em tela de celular.
- **Não medido:** FPS em aparelho real, porque a máquina de teste não tem placa de vídeo.
- **Ficou de fora:** embarque no 510; prédios nos quarteirões ainda vazios em volta de King e Spadina.
- **Link de teste:** `?spawn=5792,1214,0.5`, na calçada ao lado da ponte.

## Notas posteriores
- 2026-12-26: a [spec 0185](0185-carros-ambiente-em-quase-todas-as-ruas.md) põe carros ambiente nas outras ruas e as mantém fora da Spadina, dos trilhos e da rampa do túnel.
