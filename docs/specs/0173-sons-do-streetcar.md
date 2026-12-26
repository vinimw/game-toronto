# 0173 · Sons do streetcar: motor elétrico e portas

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, performance
- **Depende de:** 0099 (o 512 St Clair e suas portas), 0138 (a linha 510 de Spadina), 0121 (saída de áudio e volume "Sound" da Config)
- **Afeta:** 0121; `src/streetcar-sounds.js`, `src/main.js`
- **Specs lidas antes de começar:** 0099, 0121, 0138

## Contexto
O dono notou que o streetcar é silencioso. Pediu o som das portas abrindo e um barulhinho elétrico dele andando.

## Decisão
- **Sintetizados no navegador** (Web Audio), sem arquivos novos para baixar e sem licença a registrar.
- **Motor**: dois osciladores (serra e triângulo) por um filtro passa-baixa, cuja altura sobe com a velocidade (110 a 440 Hz, topo em 28 m/s), mais um ruído marrom grave de rodas nos trilhos. Parado, fica mudo; os sons de aceleração e frenagem vêm da própria velocidade do carro.
- **Portas**: ao começar a abrir, um sopro de ar e uma batida grave. Ao começar a fechar, três bips de aviso, o sopro e a batida.
- **Distância**: os até 3 carros mais próximos (das duas linhas) soam, com volume que cai com a distância e some aos 110 m. Dentro do carro, o som é constante e mais abafado.
- **Volume**: segue o controle "Sound volume" e a chave "Sounds" da Config. Mudo dentro de casa e na tela de carregamento.

## Alternativas consideradas
- Gravações CC0 de streetcar: sem fonte confirmada de licença e mais um download; a síntese basta e acompanha a velocidade de graça.
- Um som por carro sem limite: custo de áudio no celular; limitado a 3 vozes.

## Impactos e riscos
Três vozes de áudio ativas só perto da linha; nada é criado antes do primeiro toque (o áudio já fica bloqueado até lá). A altura usa 28 m/s como topo (velocidade da PR 171); com 11 m/s o som fica mais grave, sem quebrar.

## Resultado
`src/streetcar-sounds.js` novo, ligado em `src/main.js` (volume e atualização por quadro); `tests/streetcar-sounds.test.js`. Verificado no Chromium: o contexto de áudio roda, os carros próximos entram em `streetcarSoundReview()` e não há erro. O timbre em si depende de ouvir; validação do dono pendente.

## Revisão 1 (2026-12-26)
O dono enviou o vídeo de referência da TTC (12 s, áudio do bonde chegando a uma parada). Os sons continuam sintetizados; o áudio do vídeo não entra no jogo. Medido no áudio (FFT):
- **Motor**: zumbido de meio, quase estável entre 310 e 340 Hz ao andar (grave de 90 a 140 Hz só ao frear), e pouca energia abaixo de 250 Hz (15 a 20%). O motor passou a ir de 130 a 330 Hz, com filtro mais aberto, e o ruído das rodas passou de grave (160 Hz) para faixa média (centro em 330 Hz).
- **Sino**: uma batida metálica a cerca de 3,9 s, com parciais em 190, 287, 366 e 425 Hz, que some em cerca de 0,3 s. Novo som: duas batidas, tocadas uma vez quando o carro se aproxima da parada (entre 40 e 12 m dela).
- **Aviso das portas**: tom perto de 1,55 kHz (com harmônico em 3,4 kHz) pulsando a cerca de 6 vezes por segundo. Substitui os três bips. A duração (1,3 s) é estimativa minha.
- **Estimado, não medido**: volumes relativos, a duração do aviso, o momento do sino em relação à parada e o sopro/batida das portas (o trecho do vídeo não traz a porta abrindo de forma clara).

## Revisão 2 (2026-12-26)
O dono ouviu a revisão 1 e disse que ainda não parecia o bonde real (sem dizer qual parte). Comparei a saída real do jogo (renderizada offline com o mesmo código, `OfflineAudioContext`) com o áudio do vídeo da TTC, também em espectrograma:
- O vídeo não tem um zumbido de motor tonal: é ruído de faixa larga entre 150 e 450 Hz, com pancadas de trilho (linhas verticais), um sino grave, um chiado de freio que cai de cerca de 2,3 para 1,5 kHz ao parar, e o aviso de 1,05 e 1,55 kHz com harmônicos pulsando.
- Três versões, escolhidas por `?streetcarSound=a|b|c` (padrão `b`): **a** é a da revisão 1 (tom de motor); **b** é guiada pelo ruído, com as pancadas de trilho a cada 7 m, o chiado de freio e o sino grave; **c** é a `b` mais um zumbido elétrico agudo e baixo que sobe com a velocidade.
- Medida (diferença média de espectro em terços de oitava, cruzeiro do vídeo contra o render): a 5,2 dB, b 2,7 dB, c 2,5 dB. Sino e aviso ficaram entre 8 e 19 dB nas três, porque o trecho do vídeo tem ruído de fundo; essa medida não distingue as versões e não substitui ouvir.
- Se a síntese não chegar perto, o caminho é uma gravação de bonde com licença CC0 (a rede deste ambiente bloqueia os sites de sons; precisaria liberar o host).

## Revisão 3 (2026-12-26)
O dono ouviu as três versões e escolheu a **b**. Ela é a única que fica: removidos a versão a (motor tonal), a c (zumbido elétrico) e o parâmetro `?streetcarSound=`. O som final é o descrito na revisão 2 para a b: ruído de rodas em faixa média, pancadas de trilho a cada 7 m, chiado de freio, sino grave e aviso pulsante das portas.

## Notas posteriores
*(append-only)*
