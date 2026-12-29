# 0121 · Sons e música na rua

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** ui, personagem, performance, assets
- **Depende de:** 0120 (sons da casa, relógio dos passos e `stride` dos avatares), 0109 (o que é desenhado sob os pés), 0019 (Config)
- **Afeta:** 0109, 0118, 0120; `src/street-sounds.js`, `src/audio-output.js`, `src/home/home-sounds.js`, `src/settings.js`, `src/main.js`, `src/street-footing.js`, `src/toronto-corridor.js`, `src/toronto-scene.js`, `src/world.js`, `src/man-character/man-avatar.js`, `tools/check-pages-dist.mjs`, `docs/art/asset-licenses.md`
- **Specs lidas antes de começar:** 0019, 0109, 0118, 0120

## Contexto
O dono pediu som também na rua: passos, corrida, pássaros e uma música de fundo bem tranquila, em repetição e baixa. Sobre os sons da casa, ele já tinha pedido passos sem atraso, mais baixos e naturais.

## Decisão
- **Passos**: a mesma gravação CC0 de concreto da varanda (0120), agendada pelo mesmo relógio, que desconta a latência do áudio. A corrida usa outros cinco passos da gravação, com mais grave. O personagem masculino passa a informar `stride` também ao correr.
- **Grama**: gravação CC0 própria. Toca no High Park fora dos caminhos pavimentados e, na cidade, só onde um gramado mapeado é a camada de cima. Chão sem mapeamento conta como calçada, porque som de grama na calçada incomoda mais do que o contrário.
- **Pássaros**: dez cantos de uma gravação CC0, sem o zumbido e os insetos. Toca um a cada 3,5 a 10 s, com distância e lado sorteados, e com mais frequência no High Park. Não há um laço que se reconheça.
- **Música**: composta para o jogo e gerada por `tools/art/build_street_music.mjs`, sem samples: piano elétrico, cordas suaves, baixo e bateria leve, 72 bpm, 24 compassos, 80 s. As notas e o eco que passam do fim continuam no começo, então a repetição não tem emenda.
- **Dentro de casa**: a música continua, com menos da metade do volume. Os pássaros param, porque lá é noite.
- **Config**: "Music" liga e desliga a música, separada de "Sounds". Cada uma tem seu volume. Os padrões mudaram na revisão 1.
- **Carregamento**: os arquivos (cerca de 880 KB) são baixados depois da tela de carregamento e do primeiro toque. Com a música desligada ou em zero, ela não é baixada.
- `src/audio-output.js` reúne o que a casa e a rua usam: um só `AudioContext`, o desbloqueio no primeiro toque e a pausa em segundo plano.

## Revisão 1 (2026-12-23)
O dono ouviu e pediu para tirar a música e usar os volumes da imagem que enviou.
- **Padrão novo**: som em 55% e música em zero. O controle da música continua no Config, e o arquivo só é baixado se alguém aumentar o volume.
- **Quem já tinha configurações salvas**: a versão 1 gravava todos os valores em qualquer mudança, inclusive os padrões. Um valor salvo igual ao padrão antigo (70% e 50%) passa para o novo; outros valores ficam. A partir de agora só é gravado o que a pessoa escolheu.

## Alternativas consideradas
- Música pronta com licença livre: não achamos uma faixa CC0 com origem verificável nas fontes acessíveis. Para trocar, basta substituir o arquivo e ajustar `MUSIC`.
- `<audio loop>` para a música: gasta menos memória, mas o MP3 deixa um silêncio na emenda.
- Som ambiente de pássaros em laço: a repetição fica evidente e o vento da gravação cobre a música.
- Sons de trânsito: fora do pedido.

## Impactos e riscos
- A música decodificada ocupa cerca de 15 MB de memória (24 kHz, estéreo).
- No iPhone, a chave de silencioso pode calar o jogo.
- O piso próprio de um marco dentro de um parque mapeado pode soar como grama.

## Resultado
- Criados: `src/street-sounds.js`, `src/audio-output.js`, `tests/street-sounds.test.js`, `tools/art/build_street_music.mjs`, `tools/art/build_street_sounds.mjs`, `public/assets/audio/`. Alterados: os arquivos em **Afeta**.
- **Verificado**: 719 testes JavaScript passam, com build e `check-pages-dist`. No Chromium, com as duas personagens: cada pé que pisa toca um passo na calçada e na grama, andando e correndo; os passos de casa continuam; nada é baixado durante o carregamento; Config desliga a música e os sons em separado (também em 390×700). Na emenda da música, o salto entre amostras fica abaixo do usual dentro dela.
- **De fora**: os sons foram conferidos por medição, não de ouvido. A avaliação de como soam é do dono. Celular real não foi testado.

## Notas posteriores
*(append-only)*
- 2026-12-25 · [0145](0145-passos-naturais-na-rua-e-na-grama.md): os passos da rua, da corrida e da grama têm gravações novas; `build_street_sounds.mjs` virou `build_street_birds.mjs`.
- 2026-12-27 · [0197](0197-sons-da-cidade-e-musicas-calmas.md): sons de carros e obras, e três músicas calmas à escolha (o volume padrão da música passa a 40%).

- 0242: [Música baixa na apresentação](0242-musica-baixa-na-apresentacao.md) reutiliza o MP3 original e os pontos de loop na apresentação, com ganho menor e player encerrado antes da partida.
