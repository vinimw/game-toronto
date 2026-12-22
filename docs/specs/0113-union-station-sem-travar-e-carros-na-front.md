# 0113 · Union Station sem travar, com paredes no lugar e carros na Front St

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-22
- **Área:** performance, render, mapa-dados
- **Depende de:** 0019 (setores do corredor e exterior da Union), 0043 (marcos do distrito), 0072 (`quayTrafficPlan`), 0096 (setores montados em etapas, carros só perto dela)
- **Afeta:** 0019 (decisão 7, exterior da Union), 0043 (filtro dos volumes de marcos); `src/toronto-corridor.js`, `src/union-station.js`, `src/toronto-scene.js`
- **Specs lidas antes de começar:** INDEX, 0019, 0043, 0072, 0096, 0099, 0101, 0102, 0109

## Contexto
O dono relatou que a região da Union travava e aparecia errada, e pediu carros na rua. O print mostrava o Great Hall apoiado só nas colunas, com os prédios de trás visíveis entre elas, e grama em volta.

Causas encontradas:
- **Travada.** Nos setores do distrito da CN Tower, cada prédio e cada parte era comparado por amostragem com o contorno de todos os marcos da cidade. A lista passou de 2 000 contornos com as lojas novas. O setor da estação (`34:4`) levava 5,7 s em um único quadro, e a conta se repetia sempre que ela saía e voltava.
- **Prédio flutuando.** O OSM mapeia o contorno da estação e as peças que ficam sobre o telhado (a partir de 12, 14 e 17 m), mas não o corpo que as sustenta. O contorno era desenhado com 9,3 m e sem parede ao longo das colunas.
- **Nome invisível.** O lado da Front St era escolhido pela rua mais próxima do setor, que fica atrás da estação.

## Decisão
1. **Teste de caixa antes da amostragem.** Os contornos dos marcos e suas caixas são calculados uma vez, e só os que se sobrepõem são amostrados. O resultado é o mesmo.
2. **Corpo da estação.** A faixa de 24 m do contorno junto à Front St sobe até a base das peças do telhado (17 m), com duas fileiras de janelas. Atrás das colunas a parede recua 6 m e há um teto (loggia). O resto do contorno continua baixo, como galpão dos trens. O nome fica no friso, voltado para a Front St. A profundidade, o recuo e as janelas são ilustrativos.
3. **Chão pavimentado** entre a Simcoe St e a Yonge St, da faixa logo ao norte da King St até a ferrovia: o ladrilho de chão do setor usa um material de concreto. Os gramados mapeados continuam por cima.
4. **Carros na Front St**, da Simcoe até a Church St: uma faixa por sentido, 28 carros (14 no perfil Low), desenhados e simulados só quando ela está perto. A Front St E é mão única depois da Yonge, então os carros para oeste descem a Yonge e viram à direita. Eles param para ela, mas não nos semáforos, como na Eglinton e na St Clair.

## Alternativas consideradas
- **Remover prédios da região.** Descartada: os prédios não eram a causa; a conta repetida era.
- **Mover a montagem do setor para um worker.** Descartada: muito maior, e desnecessária depois da correção.
- **Calçada desenhada por cima da grama** (como em Midtown). Testada e descartada: deixava faixas de grama e somava triângulos.
- **Pôr as vias da Front St no arquivo de visão geral do mapa.** Descartada: outra PR aberta regera esse arquivo. As vias saem dos setores já importados, por `tools/build-front-street.mjs`.

## Impactos e riscos
- O filtro de volumes não pode mudar o que é desenhado: comparado por hash nos 56 setores do distrito e do entorno.
- Os carros somam poucos desenhos por quadro, com metade da quantidade no perfil Low.

## Resultado
- Preparar o setor `34:4`: de 5 679 ms para 16 ms (Node); `32:4`: de 777 para 20 ms; `33:4`: de 392 para 2 ms. No navegador, a mesma etapa foi de 3 746 para 15 ms.
- Custo por quadro na vista do print, com a fachada nova e os carros: de 233 para 239 chamadas de desenho e de 1,23 para 1,30 milhão de triângulos.
- Os 56 setores comparados têm os mesmos volumes de antes.
- 662 testes do jogo (já com as PRs 108 e 109) e 17 do importador passaram; build passou. Novos testes em `tests/union-station.test.js`.
- Medido num MacBook Pro (M4 Pro, Chrome, 2 rodadas por versão, percurso pela Front St a 9 m/s): o maior quadro ao chegar à Union caiu de 3,1–3,8 s para 0,1–0,3 s, e os quadros acima de 250 ms caíram de 22 para 3 por rodada. O FPS contínuo variou demais entre rodadas para comparar.
- **Fica de fora:** um engasgo de 0,6–0,7 s em (6171, 924), a oeste da Union, que já existia: a orla monta cada zona em um só quadro (`buildZone`, `src/toronto-waterfront.js`). Ao carregar setores ainda há quadros de 0,1 a 0,3 s. Celular não medido.

## Notas posteriores
*(append-only)*
