# 0099 · Reforma da St Clair Ave e streetcar 512 com embarque

- **Status:** implementada
- **Data:** 2026-12-21
- **Área:** mapa, render, transporte, controles, performance
- **Depende de:** 0086, 0087, 0088, 0090, 0095, 0096
- **Afeta:** 0077, 0085, 0086, 0087, 0088, 0090, 0095, 0096
- **Specs lidas antes de começar:** INDEX, 0074, 0077, 0085, 0086, 0087, 0088, 0089, 0090, 0095, 0096

## Contexto
Pedido do usuário: na região da St Clair, melhorar gráficos e árvores e arrumar a avenida inteira como foi feito na Eglinton; colocar o streetcar indo e voltando, com porta que abre só nos pontos, 5 s parado para dar tempo de entrar, sem embarque em movimento. Em seguida: o túnel precisa parecer um túnel, com o ponto logo antes dele; o streetcar entra no túnel e desaparece.

## Decisão
1. **Uma seção só para a avenida (Dufferin à Yonge).** O importador (`finish_right_of_way`, `tools/toronto_corridor.py`) desloca os nós do OSM para uma seção única em volta do eixo do streetcar: trilhos a ±1,75 m, plataformas de 3,05 a 5,3 m, pistas de 5,6 m com centro a 8,2 m, calçadas de 3,2 m com centro a 12,6 m. Nenhum nó anda mais de 4,5 m. As regras de "avenida pronta" da 0095 (calçada larga, mobiliário fora da faixa de caminhar) passam a valer para as duas pistas de mão única da St Clair (`tidyAvenue`).
2. **Lojas.** A janela `ST_CLAIR` do seletor põe a avenida toda no estilo Forest Hill Village: 145 prédios novos (519 no total com os da spec 0098). Prédios `train_station` ficam fora.
3. **Linha (`src/streetcar-line.js`, pura).** `public/data/toronto-streetcar.json` traz eixo, trajeto, plataformas do OSM e cruzamentos. São 14 paradas: St Clair West Station, Spadina, Russell Hill, Dunvegan, Avenue Rd, Deer Park, St Clair Station e a volta pela Yonge. Oito carros param em todas, abrem por 5 s, fecham e só então andam. Eles freiam se ela estiver no trilho.
4. **Embarque (`src/streetcar-ride.js`, puro).** Só com a porta toda aberta, carro parado e ela do lado da plataforma. A bordo ela vai com o carro, a câmera gira junto e o arrasto continua livre. Ela desce em qualquer parada seguinte; na última, antes do túnel, desce sempre.
5. **Túnel (`src/streetcar-tunnel.js`).** Rampa de 78 m que desce 5 m entre muros, fachada de concreto com o nome da estação e interior iluminado que escurece até o preto. O chão é uma grade de 8 m, larga demais para uma vala de 7 m; por isso o chão e as superfícies da rua são recortados no shader só nos dois setores das rampas. O carro escurece ao entrar e some. A rampa é sólida para a personagem.
6. **Rua.** Plataformas com faixa amarela, abrigo, grade e placa; canteiros plantados; postes e rede aérea; 426 lugares de árvore na calçada; carros nas duas pistas. As árvores em forma de bolha do Churchill Park e da Tower Hill Plaza viraram árvores de espécie dos setores.

**É estimado:** a seção única, a rampa (comprimento, inclinação, acabamento), velocidades, intervalo entre carros, canteiros, postes, árvores novas e o desenho do veículo. **É do OSM:** traçado dos trilhos, lugar e nome das plataformas, bocas do túnel. A parada da St Clair Station fica 84 m adiante no laço, porque a plataforma real está dentro do prédio da estação, que o jogo não abre.

## Alternativas consideradas
- Cavar a rampa na grade do terreno: a célula de 8 m afundaria as pistas ao lado.
- Planos de corte do Three.js: exigem ligar o recorte local no renderer inteiro e só tratam uma rampa por material.
- Reaproveitar a máquina de estados da balsa (0074): ela é uma viagem com tela de escolha; aqui o carro anda sempre e ela entra ou sai quando a porta abre.
- Streetcar só quando ela chega perto: o tempo de espera e o encontro dos dois sentidos deixariam de ser coerentes.

## Impactos e riscos
- **Performance:** o desenho dos carros usa 10 draw calls, 4.800 triângulos por carro e só existe a menos de 420 m. A simulação roda sempre, sem malhas. O descarte no shader fica restrito aos dois setores das rampas.
- **Medição em celular real não foi feita** nesta PR.
- **Dados:** 1.004 setores jogáveis; o modelo do Churchill Park ficou menor sem as árvores.
- **Junção com a spec 0098** (lojas da Eglinton): o seletor de lojas foi rodado de novo com as duas janelas e a lista é a união exata das duas PRs.

## Resultado
Arquivos novos: `src/streetcar-{line,ride,service,stops,tunnel,vehicle}.js`, `public/data/toronto-streetcar.json`, `tests/st-clair-streetcar.test.js`. Verificado com os testes e no jogo (Chromium, renderização por software): embarcar na St Clair West, viajar e descer na Spadina; embarcar na St Clair Station; túnel, plataformas, lojas e árvores em capturas.

## Notas posteriores
*(append-only)*

### Revisão 2 (2026-12-22): teste do usuário na avenida pronta
Pedido: o chão pisca na área das árvores (4153 E, 3515 N); o streetcar pisca com ela dentro, "talvez fazer visão para o streetcar em si, e quando sair volta à personagem"; um banco na rua (4194 E, 3560 N); algo flutuando na biblioteca Wychwood.

1. **Chão da mata.** O piso da mata e o gramado do parque ficavam na mesma altura (1,5 cm). O piso subiu para 3 cm, o gramado deixou de ser desenhado debaixo da mata (`clearOfWoods`) e o gramado e o piso dos setores perderam o fator de inclinação do `polygonOffset`, que nas dobras do terreno puxava a camada de baixo para cima.
2. **Streetcar em movimento.** O carro avançava no fim do quadro, com outro relógio, e ficava a uma distância variável dela e da câmera. A bordo, `service.advance` move os carros antes de posicionar as duas. Duas peças do modelo com faces no mesmo plano e cores diferentes (saia e batente) foram separadas.
3. **Visão do streetcar (`src/streetcar-camera.js`, pura).** A câmera orbita o carro, fica sempre sobre a rua e acima dos carros, e não usa as colisões da câmera a pé, que encurtavam a distância e escondiam árvores a cada poste. Arrasto e zoom continuam livres. Entra e sai em 0,9 s. A bordo ela anda até a terceira porta, onde o abrigo não cobre a câmera na descida.
4. **Banco na rua.** O OSM escreve "St. Clair" com ponto; as regras de avenida pronta (0095) procuravam sem ponto e nunca valeram na St Clair. Agora valem para bancos, lixeiras, caixas de correio, paraciclos, postes e largura de calçada, e os bancos ficam a pelo menos 1,6 m dos troncos.
5. **Biblioteca.** O banco era uma tábua sem pés na altura do piso do prédio. Virou um banco completo apoiado no chão; o vidro da porta, no mesmo plano do tijolo, foi para a frente.

**Alternativas:** visão da cabine em primeira pessoa (não mostraria a porta nem a parada); manter a câmera a pé com suavização (ainda esconderia árvores e saltaria em cada obstáculo); só mudar o banco apontado (os outros móveis da avenida continuariam sem regra).

**Validação:** cinco testes novos em `tests/st-clair-streetcar.test.js` e o jogo no Chromium (renderização por software): distância entre câmera e carro constante na aceleração, com quadros irregulares; embarque, viagem e descida; os três lugares revistos. Celular real não medido.

- **2026-12-22, spec 0105:** a altura dos trilhos no trecho coberto do túnel deixou de valer para os pés dela; ela caía da rua para dentro do túnel.
- **2026-12-24, spec 0138:** o código da linha serve também ao 510 da Spadina (`streetcarLines`); a St Clair não muda.
