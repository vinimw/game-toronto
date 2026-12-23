# 0120 · Sons dentro da casa

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui, personagem, performance
- **Depende de:** 0118 (casa, ações e `updateHome`), 0019 (Config e `settings.js`)
- **Afeta:** 0019, 0118; `src/home/home-scene.js`, `src/home/home-actions.js`, `src/main.js`, `src/settings.js`, `src/styles.css`
- **Specs lidas antes de começar:** 0004, 0019, 0109, 0118

## Contexto
O dono pediu sons na casa: passos, cozinha, campainha quando o delivery chega e café sendo feito. O jogo ainda não tinha nenhum som.

## Decisão
- **Sons gerados no código** (`src/home/home-sound-synth.js`): ruído filtrado e tons que decaem. Não há gravação, arquivo novo, licença a creditar nem download. As funções são puras e sempre dão o mesmo resultado, então os testes conferem o som sem navegador.
- **Passos**: tocam quando o pé termina de avançar e encosta no chão, lido dos ossos da personagem em uso. Quatro variações para cada piso: madeira, azulejo no banheiro e deck na varanda.
- **Cozinha**: faca na tábua, depois fritura com estalos e espátula, repetida enquanto cozinha; o prato na mesa no final.
- **Café**: motor, água borbulhando e gotas; vapor no final.
- **Campainha**: "ding-dong" quando o Uber Eats chega na porta, ouvida em todos os cômodos. O aviso passou de "Knock, knock!" para "Ding-dong!".
- **Posição**: cada som sai do seu lugar, mais baixo de longe e do lado certo do fone.
- **Config**: "Sounds" liga e desliga, "Volume" ajusta. Ligado por padrão em 70%, salvo com as outras configurações. `settings.js` ganhou `LEVELS`, para valores de 0 a 1.
- **Navegador**: a página só pode tocar som depois do primeiro toque, clique ou tecla. Em segundo plano, o áudio pausa. Sair de casa para tudo.

## Alternativas consideradas
- Gravações com licença livre — mais realistas, mas exigem download, crédito e conferir a licença de cada uma. Continuam possíveis: basta trocar o `buffer` de um som.
- `THREE.Audio` — o jogo só precisa de volume e lado, e a câmera não é a posição de quem ouve.
- Passos por distância andada — sairiam do ritmo dos pés, que muda entre as personagens.
- Sons também na cidade — fora do pedido.

## Impactos e riscos
- Gerar os sons leva cerca de 0,2 s na primeira entrada, durante a tela de carregamento, e ocupa cerca de 5 MB de memória. Em celular fraco, deve demorar mais.
- No iPhone, a chave de silencioso pode calar o jogo.

## Resultado
- Criados: `src/home/home-sound-synth.js`, `src/home/home-sounds.js`, `tests/home-sounds.test.js`. Alterados: os arquivos em **Afeta**.
- **Verificado**: 700 testes passam, com build e `check-pages-dist`. No Chromium, com as duas personagens e em 390×780 com toque: cada ação toca o seu som, os passos batem com o contato do pé, e Config silencia e muda o volume.
- **De fora**: os sons foram conferidos por medição (duração, nível, frequências), não de ouvido. A avaliação de como soam é do dono. Celular real não foi testado.

## Notas posteriores
*(append-only)*
