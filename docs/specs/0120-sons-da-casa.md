# 0120 · Sons dentro da casa

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui, personagem, performance
- **Depende de:** 0118 (casa, ações e `updateHome`), 0019 (Config e `settings.js`)
- **Afeta:** 0019, 0118; `src/home/home-scene.js`, `src/home/home-actions.js`, `src/main.js`, `src/settings.js`, `src/styles.css`, `src/character.js`, `src/approved-character/avatar.js`, `src/man-character/man-avatar.js`, `tools/check-pages-dist.mjs`, `docs/art/asset-licenses.md`
- **Specs lidas antes de começar:** 0004, 0019, 0109, 0118

## Contexto
O dono pediu sons na casa: passos, cozinha, campainha quando o delivery chega e café sendo feito. O jogo ainda não tinha nenhum som.

## Decisão
- **Sons gerados no código** (`src/home/home-sound-synth.js`): ruído filtrado e tons que decaem. A única gravação é a dos passos da varanda (revisão 1). As funções são puras e sempre dão o mesmo resultado, então os testes conferem o som sem navegador.
- **Passos**: tocam quando o pé encosta no chão, no ritmo da animação de cada personagem (revisão 1). Madeira, azulejo no banheiro e piso da varanda, com variações.
- **Cozinha**: faca na tábua, depois fritura com estalos e espátula, repetida enquanto cozinha; o prato na mesa no final.
- **Café**: motor, água borbulhando e gotas; vapor no final.
- **Campainha**: "ding-dong" quando o Uber Eats chega na porta, ouvida em todos os cômodos. O aviso passou de "Knock, knock!" para "Ding-dong!".
- **Posição**: cada som sai do seu lugar, mais baixo de longe e do lado certo do fone.
- **Config**: "Sounds" liga e desliga, "Volume" ajusta. Ligado por padrão em 70%, salvo com as outras configurações. `settings.js` ganhou `LEVELS`, para valores de 0 a 1.
- **Navegador**: a página só pode tocar som depois do primeiro toque, clique ou tecla. Em segundo plano, o áudio pausa. Sair de casa para tudo.

## Revisão 1 (2026-12-23)
O dono pediu som ao comer e ao beber, passos sem atraso e mais baixos, e outro som na varanda.
- **Atraso**: o passo só era pedido depois de o pé encostar, e o áudio ainda leva um tempo para sair. Agora cada avatar expõe `stride` (fase e ritmo da caminhada, com um pé no chão nas fases 0 e 0,5), e `createStepClock` agenda o passo antes, descontando a latência informada pelo navegador.
- **Volume dos passos**: metade do anterior.
- **Varanda**: o som gerado, oco e longo, saiu. No lugar, cinco passos curtos de uma gravação CC0 em concreto (cris, Freesound nº 167685), sem o eco do corredor. Arquivo de 35 KB, gerado por `tools/art/build_balcony_steps.mjs`. Se não carregar, usa o som do azulejo.
- **Comer**: garfo no prato e mordidas. **Beber**: dois goles e a xícara no balcão. Gerados no código, porque não achamos gravação livre.

## Alternativas consideradas
- Gravações com licença livre — mais realistas, mas exigem download, crédito e conferir a licença de cada uma. Continuam possíveis: basta trocar o `buffer` de um som.
- `THREE.Audio` — o jogo só precisa de volume e lado, e a câmera não é a posição de quem ouve.
- Passos por distância andada — sairiam do ritmo dos pés, que muda entre as personagens.
- Sons também na cidade — fora do pedido.

## Impactos e riscos
- Gerar os sons leva cerca de 0,2 s na primeira entrada, durante a tela de carregamento, e ocupa cerca de 5 MB de memória. Em celular fraco, deve demorar mais.
- No iPhone, a chave de silencioso pode calar o jogo.

## Resultado
- Criados: `src/home/home-sound-synth.js`, `src/home/home-sounds.js`, `tests/home-sounds.test.js`, `public/assets/home/balcony-steps.wav`, `tools/art/build_balcony_steps.mjs`. Alterados: os arquivos em **Afeta**.
- **Verificado**: 702 testes passam, com build e `check-pages-dist`. No Chromium, com as duas personagens e em 390×780 com toque: cada ação toca o seu som, um passo por pé, e Config silencia e muda o volume.
- **De fora**: os sons foram conferidos por medição (duração, nível, frequências), não de ouvido. A avaliação de como soam é do dono. Celular real não foi testado.

## Notas posteriores
*(append-only)*
- 2026-12-23 · [0121](0121-sons-e-musica-na-rua.md): a rua ganhou sons e música. O relógio dos passos, o corte dos clipes e o `AudioContext` foram para `src/audio-output.js`; os sons da casa não mudaram.
