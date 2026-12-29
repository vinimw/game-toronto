# 0197 · Sons da cidade (carros e obras) e três músicas calmas

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, performance, assets
- **Depende de:** 0121 (sons e música da rua, `audio-output.js`), 0185 e 0191 (carros ambiente), 0096, 0099, 0109, 0113, 0127, 0138 (carros das avenidas), 0019 (Config)
- **Afeta:** 0121 (a música ganha opções e o volume padrão sobe de 0 para 40%), 0173 (mesmo estilo de som sintetizado); `src/city-sounds.js`, `src/street-sounds.js`, `src/settings.js`, `src/main.js`, `src/toronto-scene.js`, `src/styles.css`, `tools/art/build_street_music_options.mjs`, `tools/check-pages-dist.mjs`, `docs/art/asset-licenses.md`
- **Specs lidas antes de começar:** 0121, 0145, 0173, 0185, 0191, 0195, 0078, 0127

## Contexto
O dono disse que o jogo ainda é silencioso demais. Pediu sons de rua (carros passando, barulho de obra onde há construção) e uma música bem calma que fique repetindo, com volume ajustável no Config para ele escolher o ponto e nos dizer como fica, ou trocar o som.

## Decisão
- **Sons da cidade, sintetizados** (`src/city-sounds.js`, Web Audio, nenhum arquivo para baixar, mesmo estilo dos sons do streetcar, spec 0173):
  - **Carros**: os 4 carros em movimento mais próximos (até 95 m) têm voz própria: rolagem grave dos pneus, chiado da banda de rodagem, motor que sobe com a velocidade e um leve efeito Doppler. O volume cai com a distância e o lado (esquerda/direita) segue a câmera. Os carros são os mesmos que aparecem na tela: a cena expõe `carsNear(x, z, raio)`, que reúne os carros ambiente (0185), os das avenidas (0096, 0099, 0109, 0113, 0127, 0138) e os da Queen's Quay. Um carro parado só fica em marcha lenta.
  - **Fundo da cidade**: um sopro grave sempre presente e um chiado de tráfego que cresce com o número de carros em volta (até 170 m): rua de bairro quase silenciosa, avenida cheia de carros. No High Park o fundo fica a menos da metade. Dentro de casa, na tela de carregamento e sem a cena da cidade, não há som de cidade.
  - **Obras**: cinco canteiros do mapa (a torre com guindaste da Redpath, a escavação ao lado, Yonge e Soudan, 77 Clarendon, Yonge e Gerrard; as caixas vêm da spec 0078/0082/0085/0127). Perto de um deles (audível até 170 m da borda) tocam o motor diesel em marcha lenta, marteladas no aço, furadeira/parafusadeira, uma barra caindo e o bipe de caminhão dando ré, em intervalos sorteados. O mais próximo vence.
  - Tudo usa o volume e o interruptor de **Sounds**; mudo é mudo.
- **Músicas calmas**: três laços sem emenda, escolhidos em **Config › Calm music**: *Evening piano* (a de antes, spec 0121), *Slow strings* (cordas lentas, sem bateria, 48 bpm) e *Music box* (caixinha de música sobre um colchão suave). As duas novas são geradas nota a nota por `tools/art/build_street_music_options.mjs`, sem samples. Todas têm o mesmo nível. Só o laço escolhido é baixado; trocar faz um fade de saída e de entrada.
- **Volume da música**: o controle "Music volume" já existia; o padrão passa de 0 para 40% (só para quem nunca mexeu), porque o dono pediu música e vai ajustar o ponto por ali.
- **Origem e licença**: nada de terceiros. Sons e músicas são do projeto (registrado em `docs/art/asset-licenses.md`).

## Alternativas consideradas
- Gravações CC0 de trânsito e obra: pesam centenas de KB cada, a repetição aparece e a distância e a velocidade não acompanham os carros do jogo. O sintetizado reage ao que está na tela e não baixa nada.
- Um só laço de "rua" com som de fundo: não muda ao se aproximar de uma avenida ou de uma obra.
- Uma voz por carro: cresce com o trânsito; limitar a 4 vozes mantém o custo fixo no celular.

## Impactos e riscos
- Desempenho: 4 vozes de carro (2 fontes de ruído, 1 oscilador cada), 2 fontes de fundo e 1 do canteiro; eventos de obra são nós curtos e se desfazem. `carsNear` percorre os carros vivos uma vez por quadro (algumas centenas).
- Política de áudio do navegador: usa o `AudioContext` único de `audio-output.js`, que só toca depois do primeiro toque; some quando a aba fica em segundo plano.
- O volume de tudo isso é o de "Sounds"; quem quiser silêncio nas ruas mas manter os passos não tem controle separado (pode virar outro botão se pedirem).
- Os sons foram conferidos por medição e pelo que o jogo reporta (`window.citySoundReview()` no `npm run dev`), não de ouvido. A avaliação é do dono.

## Resultado
- Criados: `src/city-sounds.js`, `tests/city-sounds.test.js`, `tools/art/build_street_music_options.mjs`, `public/assets/audio/street-music-pads.mp3` e `street-music-bells.mp3`. Alterados: os de **Afeta**.
- **Verificado**: testes novos e alterados passam; no Chromium com o jogo real, na Yonge St junto à obra da Gerrard, o jogo reporta os 4 carros mais próximos, a obra "yonge-gerrard" no nível máximo e eventos de martelada e barra caindo. Prévias em mp3 geradas a partir do mesmo módulo.
- **De fora**: semáforo e respeito dos carros a ele (outra tarefa); celular real não testado.

## Notas posteriores
*(append-only)*
- 2026-12-27 · [0217](0217-musica-calma-alterna-a-cada-5-minutos.md): nova opção "Rotate every 5 minutes", agora o padrão do seletor.

- 0242: [Música baixa na apresentação](0242-musica-baixa-na-apresentacao.md) usa Evening piano na apresentação, respeitando Music/musicVolume sem alterar a escolha da trilha ou o ganho da rua.
