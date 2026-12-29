# 0182 · Tutorial do início do jogo, parte 1: cartão de dica e primeira memória

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, memorias, controles
- **Depende de:** 0123 (começo do jogo em casa), 0126 (jornada e salvamento), 0148 (casa primeiro), 0160 (HUD), 0167 (introdução, mesmo estilo de personagens), 0170 (painéis escuros)
- **Afeta:** `src/main.js` (interação da casa, memórias da casa, configurações), `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** 0118, 0123, 0126, 0148, 0160, 0167, 0170

## Contexto
O dono quer um tutorial para o jogador novo, logo depois de escolher o personagem e começar em casa: dicas faladas por ela e por ele, com texto que muda, que ensinam o movimento, as memórias e cada item do menu, e levam o jogador até a primeira memória (a da cama). O roteiro e os textos foram aprovados na conversa (documento "Tutorial do início do jogo"). Esta é a PR 1 de 3: o componente e o começo. As PRs 2 e 3 trazem o mapa e o metrô (dicas 9, 10, 12 e 14) e a saída de casa (dica 13).

## Decisão
- **Um componente de dica** (`src/tutorial/tip-card.js` + `tutorial.css`): cartão escuro de borda dourada com o desenho dela ou dele (pose), o texto e os botões. Fica à esquerda, à direita ou no topo, escolhido por dica. Só o cartão recebe cliques; o jogo continua jogável por baixo. No celular o cartão vai sempre para cima, para não cobrir o joystick.
- **Dicas como dados** (`src/tutorial/tips.js`): quem fala, pose, lado, texto (e a versão para celular), botão do HUD a destacar (`target`, anel dourado que pulsa) e o que esperar do jogador (`waitFor`). Aqui entram as dicas 1 a 8 e a 11 do roteiro: boas-vindas, movimento (espera andar e girar a câmera), memórias, álbum (espera abrir e fechar), Mapa, Inventário, Objetivos, Configurações e a ida até a cama. Quem fala alterna a cada dica; a última, no roteiro dele, passou a ser dela para manter a alternância.
- **Estado no salvamento** (`progress.tutorial = {step, replay?}`, `src/tutorial/tutorial.js`, sem DOM): vai junto com a jornada (autosave e nuvem). Um jogador é novo quando não tem tutorial iniciado, nenhuma memória aberta, nenhuma descoberta, nenhuma chegada fora do apartamento e nenhum lugar salvo fora dele; só ele vê o tutorial, ao começar em casa. Saves antigos nunca o veem.
- **Trava da casa** até a memória da cama: a porta e tudo o que há em casa (cozinhar, café, delivery, celular, outras memórias) ficam sem oferta, e a porta avisa "Find your first memory at the bed". Só a memória da cama brilha e abre. A trava vale só em casa e acaba quando a memória da cama é aberta.
- **Pular** o tutorial não destrava nada: vai para a última dica ("Go to your bed and look for it!") e a trava continua. Um chip "Find the memory at your bed" fica no topo enquanto isso. Fechar o jogo no meio retoma da dica em que parou.
- **Repetir:** Configurações → "Replay tutorial" avisa "You'll go back home and do the tutorial again." e leva para casa. O replay termina antes da cama (a memória já está no álbum) e não trava nada. O link `?tutorial=1` inicia o tutorial de novo, para testes.
- A espera do tutorial de movimento conta segundos reais (a duração do quadro é limitada em aparelhos lentos) e libera sozinha em 8 s, para ninguém travar.
- Textos em inglês (regra do jogo). As poses são os desenhos criados pelo dono (WebP 395×768, ~40 KB cada, doze, de corpo inteiro).

- **Revisão 1 (teste do dono):**
  - As poses agora são de corpo inteiro (seis por personagem). No celular só a metade de cima aparece (a caixa do desenho corta embaixo), para o rosto continuar legível. O desenho é dimensionado pela **altura** (`--tip-art-height`), não pela largura, para aceitar as imagens de corpo inteiro que vêm depois; as poses de cintura para cima continuam servindo.
  - O postal de exemplo da dica 3 é a imagem `assets/tutorial/example-postcard.webp`; enquanto ela não existe, a moldura não aparece.
  - **Sons** (`tip-sounds.js`, notas senoidais pelo `audioOutput` e pelo volume de sons): um par ascendente quando a dica aparece e uma nota descendente quando sai; a próxima espera 450 ms para os sons não se misturarem.
  - As dicas de **painel** (Mapa, Inventário, Objetivos, Configurações) se completam quando o painel é aberto e fechado: o cartão some ao abrir e a próxima vem ao fechar. O botão Next continua funcionando sem abrir.
  - **Dica da casa** depois da memória da varanda, uma vez só para quem fez o tutorial: nomeia só o que falta entre cozinhar, fazer café e pedir delivery.
  - **Dinheiro zerado** para o jogador novo (`beginJourney`); o guia de trabalho do delivery vem depois.

## Alternativas consideradas
- Mostrar só o botão "Next" em todas as dicas: descartado, o jogo ensina melhor quando a dica espera o jogador fazer (andar, abrir o álbum).
- Travar todas as memórias do jogo até a primeira: descartado pelo dono; a trava é só da casa.
- Esconder o menu até a dica de cada item: descartado, o menu já existe no HUD e o destaque basta.
- Imagens inteiras do cartão em um único arquivo: descartado, as poses são reaproveitadas pelas dicas esporádicas futuras.

## Impactos e riscos
- Mobile/memória: oito imagens pequenas, carregadas só quando a dica aparece; nenhum laço novo além de uma verificação leve por quadro.
- Jornadas salvas: sem `progress.tutorial` e com memórias, nada muda. Quem fechou o jogo na tela de escolha de personagem e nunca abriu memórias vê o tutorial (é, na prática, jogador novo).
- A trava depende de `world.home`: fora de casa nada muda.
- O desenho do postal da dica 3 é um espaço reservado até a imagem chegar.

## Resultado
Arquivos: `src/tutorial/*`, `public/assets/tutorial/*` (8 poses), `src/main.js`, `tools/check-pages-dist.mjs`, `tests/tutorial.test.js` (inclui a trava da casa com as memórias reais, pular, recarregar no meio e jornadas salvas). `node --test tests/*.test.js` passa. Conferido no Chromium em 1280×720 e 390×780: início automático, cada dica com seu destaque, espera do movimento e do álbum, pular até a última dica, recarregar e continuar. Falta: dicas 9, 10, 12, 13 e 14, o objetivo principal e as estações cinza (PRs 2 e 3), a imagem do postal e as poses "segurando o postal" e "brincalhão".

## Notas posteriores
*(append-only)*

- 0239 acrescenta duas etapas antes da cama para ensinar a lâmpada das dicas, com demonstração sem cobrança. Roteiro versionado e índices legados migrados por IDs, inclusive em jornadas importadas; replay/skip/trava mantidos.

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.

- 0241: [Pré-carregamento da apresentação e som](0241-precarregar-apresentacao-e-som.md) reutiliza o som de aparecimento das dicas na apresentação, com as mesmas preferências de áudio.
