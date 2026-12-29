# 0065 · Tela de seleção de personagem

- **Status:** implementada
- **Data:** 2026-12-12
- **Área:** personagem, ui, controles, camera, performance, assets, build-tooling
- **Depende de:** 0064 (personagem masculino, só com as animações do Tripo), 0063 (rig da personagem), 0038/0062 (ciclo ocioso), 0061 (Config → Ações), 0005 (carregamento com progresso), 0040 (sem top-level await na entrada), 0043 (início na CN Tower), 0003 (chaves de `localStorage`)
- **Afeta:** 0043 (início na CN Tower), `index.html` (entrada passa a ser `boot.js`), `main.js`, `man-character/man-avatar.js`, `approved-character/avatar.js`, `character.js`, `player-controller.js`, 0064 (ver Decisão 6)
- **Specs lidas antes de começar:** 0001, 0005, 0038, 0040, 0043, 0061–0064

## Contexto

O jogo tem dois personagens, mas o masculino só abre por `?character=man`. A 0064 deixou a escolha no jogo para uma spec própria. Pedido do usuário (2026-12-12): tela de seleção cinematográfica em 3D antes do mundo, com os dois lado a lado, confirmação explícita e o escolhido como personagem jogável. A imagem de fundo será enviada pelo usuário depois.

## Decisão

1. **Registro único** (`src/characters/registry.js`, dados puros): id (`man`, `woman`), nome, asset, altura, deslocamento de chão, alvo da câmera, raio de colisão, conjunto de ações e animação de seleção. `loaders.js` liga cada id ao carregador e ao preparador. A seleção e o jogo leem só daqui.
2. **Entrada em duas fases.** `boot.js` mostra a seleção e só depois importa `main.js`. Os controles do jogo não existem durante a seleção, então não há interferência nem inicialização dupla.
3. **Um só renderizador e uma só instância do personagem.** A seleção passa o `WebGLRenderer` e o avatar já preparado ao jogo. Sem segundo download, sem segundo preparo (o preparo altera a geometria compartilhada) e sem segundo laço de desenho. O personagem não escolhido é liberado.
4. **Cena própria e leve:** dois avatares, chão, anel de luz, fundo (imagem configurável; até ela chegar, um horizonte de Toronto desenhado em canvas) e luzes. O mundo não é carregado nem desenhado.
5. **Entradas diretas pulam a seleção:** `?character=<id>`, `?select=0` e, em desenvolvimento, `?review=1`, `?at=`, `?city=`, `?movement-debug=1` e `?gesture=`. Sem parâmetro, a seleção sempre aparece, com o último escolhido pré-marcado (`toronto-live-character-v1`, separado do progresso).
6. **Mesmo início para os dois.** O homem deixa de começar no portão do High Park (escolha da 0064 para revisão) e começa na CN Tower como a mulher: a escolha não muda o jogo.
7. **Animação só com o que existe.** Mulher: `Idle`, piscada e molas; joia na confirmação. Homem não tem clipe de repouso (a pose de bind é um A): o repouso passa a ser o primeiro quadro de `fold_arms` com respiração muito leve, também no jogo; na confirmação toca o começo de `fold_arms`.
8. **Textos em português**, como o resto do jogo, reunidos em um só objeto. Nomes provisórios e configuráveis: "Explorador" e "Exploradora".
9. **Sem gamepad:** o jogo não tem suporte a controle.

## Alternativas consideradas

- Seleção dentro do `main.js`, com os controles desligados por flag — exigiria proteger todos os ouvintes e o início do mundo contra corrida.
- Dois renderizadores, um por fase — dois contextos WebGL e reenvio de tudo à GPU.
- Recarregar a página com `?character=` após escolher — perde o cache em memória e a transição.
- Renders 2D dos personagens — o pedido exige os modelos 3D.

## Impactos e riscos

- A primeira visita passa a baixar os dois modelos (cerca de 22 MB) antes da escolha.
- A entrada do site muda de `main.js` para `boot.js`; o build precisa continuar sem top-level await (0040).
- O repouso do homem muda também no jogo.
- Desempenho em celular real não medido neste ambiente.

## Resultado

Ao abrir o jogo sem parâmetros aparece a seleção; "Começar jornada" leva ao mundo com o personagem escolhido.

**Arquivos**

- Novos: `src/boot.js` (entrada), `src/renderer.js`, `src/selection.css`, `src/characters/` (`registry`, `loaders`, `selection-store`, `entry`, `handoff`, `selection-config`, `framing`, `selection-backdrop`, `selection-scene`, `selection-screen`), `tests/character-selection.test.js`.
- Alterados: `index.html`, `main.js`, `character.js` (`playConfirm`), `movement.js` e `player-controller.js` (raio por personagem), `approved-character/avatar.js` e `man-character/man-avatar.js` (altura, chão, liberação, confirmação; repouso do homem), `man-animation.js`, `approved-character/atlas-seams.js`, `tools/check-pages-dist.mjs`, `tools/review/production-base.mjs` (`select=0`).

**Ajustes ao plano**

- A altura do homem passou de 1,80 para 1,92 (escala uniforme) para os dois ficarem coerentes lado a lado.
- `atlas-seams.js` usava um worker compartilhado: com os dois personagens limpando a textura ao mesmo tempo, a tela travava. Agora é um worker por trabalho.
- `man.glb` não estava na lista de arquivos aprovados do Pages, e o deploy da `main` falha desde o PR #35. A lista agora inclui o arquivo.

**Verificado** (Chromium headless com GPU, 2026-12-12)

- `npm test`: 332 testes JS e 14 do importador passam. `vite build` e `check-pages-dist` passam; o fluxo também passou no build de produção (`vite preview`, desktop).
- Desktop 1440×900, retrato 390×844 e paisagem 844×390: os dois inteiros, sem sobreposição; seleção por teclado, clique no botão e toque; o último escolhido volta pré-marcado; ID inválido cai no padrão; duplo clique em "Começar" gera um só início; falha de download oferece tentar de novo ou jogar sem escolher.
- No mundo, com os dois: repouso, andar, correr, virar; metrô (High Park → Keele); entrada no High Park; menu Config → Ações de cada um; joystick no celular (com o homem). Sem erros no console.
- Do toque em "Começar" ao mundo: 4 a 5,4 s no computador local.

**Não verificado / limitações**

- Nenhum celular real: FPS, memória e toque só em emulação.
- Gamepad não existe no jogo e não foi criado.
- A primeira visita baixa 20,7 MiB de modelos antes da escolha.
- A imagem de fundo do usuário ainda não chegou: o fundo é o desenho em canvas. Ao chegar, apontar `backgroundImage` em `selection-config.js` e aprovar o arquivo em `check-pages-dist.mjs`.
- O homem não tem clipe de andar (usa a corrida lenta, 0064), piscada nem os gestos da mulher.
- O Review Export completo não foi rodado.

## Escopo ampliado: fundos e visual enviados pelo usuário (2026-12-12)

O usuário enviou a imagem de fundo (horizontal e vertical) e um exemplo da tela. Passam a valer, no lugar do que as Decisões 4 e 8 diziam sobre fundo e textos:

- **Fundos:** `public/assets/selection/background-landscape.webp` (1672×941) e `background-portrait.webp` (941×1672, telas com proporção abaixo de 0,85). O horizonte desenhado em canvas saiu; um degradê cobre o carregamento ou a falha da imagem.
- **Chão:** é o da imagem. Só as sombras são desenhadas; a câmera fica nivelada, com o centro óptico deslocado, para os pés caírem no calçamento.
- **Visual, como no exemplo:** logo "GAME TORONTO" com folha de bordo (desenhada aqui), textos em **inglês**, anel azul com coluna de luz no escolhido e anel branco no outro, nomes em pílula ("Male Character"/"Female Character", curtos no celular), "Start Journey" branco e dicas com teclas. Carregamento e erros continuam em português, e o jogo continua "Toronto Live".

Verificado de novo em desktop, retrato e paisagem (Chromium headless): os dois inteiros e sem sobreposição; `npm test` (333) e `check-pages-dist` passam. A primeira visita baixa mais cerca de 0,3 MB (só a imagem da orientação usada).

## Escopo ampliado: início no portão do High Park e deploy (2026-12-12)

- Pedido do usuário: o jogo volta a começar na entrada do High Park pelo lado de Toronto (entrada `start` da região `toronto`, 0015), para os dois personagens. Isso substitui o início na CN Tower da 0043 e a Decisão 6 acima. A câmera de abertura sobre a torre saiu junto; o distrito da CN Tower continua igual e acessível a pé ou de metrô.
- O deploy do PR #35 falhou em "Verify public files" (`Unapproved public file: assets/characters/man.glb`); a lista aprovada agora inclui o modelo e os fundos.

## Escopo ampliado: gesto ao selecionar (2026-12-12)

Pedido do usuário: ao ser selecionado, o homem cruza os braços e a mulher dá um tchau. Vale no lugar do que as decisões acima diziam sobre o gesto de confirmação.

- **Homem:** clipe `fold_arms` e fica de braços cruzados enquanto estiver escolhido (o trecho 2,6–6 s vai e volta); ao trocar, descruza.
- **Mulher:** o aceno que o jogo já tem (`greet`), sem o giro inicial porque ela já olha para a câmera; ao trocar, o braço desce.
- Vale também para quem abre a tela já pré-marcado. Na confirmação ele mantém os braços cruzados; ela faz o joinha se o aceno já acabou.

## Notas posteriores

*(append-only)*

- 2026-12-12, [0066](0066-proporcao-e-profundidade-na-selecao.md): cabeças redimensionadas e alturas 1,91/2,00; o escolhido vem para a frente e o outro recua.
- 0067: o jogo inteiro passou para inglês, não só a tela de seleção.
- 2026-12-17, [0072](0072-toronto-waterfront-v6.md): com escolha salva a tela não aparece mais; `?select=1` a mostra de novo (substitui parte da Decisão 5).
- 2026-12-22, [0108](0108-tela-de-carregamento-animada.md): a tela de carregamento que as personagens usam passa a ser a cena animada de Toronto; ela fica oculta enquanto a seleção está aberta.

## Notas posteriores · 0103

A spec [0103](0103-mochila-da-personagem-feminina.md) acrescenta a mochila ao carregamento e ao tronco da mulher, preservando o GLB original e o avatar compartilhado entre seleção e jogo.

## Notas posteriores · 0107

A [spec 0107](0107-mochila-do-personagem-masculino.md) estende ao homem a mochila e as ações de tirar/colocar. Ambos compartilham o GLB, com estado/material independentes e ajuste próprio para o rig Mixamo.
- [0126](0126-salvar-e-continuar-em-outro-aparelho.md): a tela de nome e código vem antes da seleção; a personagem escolhida segue com a jornada.

- 0241: [Pré-carregamento da apresentação e som](0241-precarregar-apresentacao-e-som.md) prepara shaders/texturas/sombras durante a apresentação, preservando a seleção sem intro e o handoff ao jogo.
