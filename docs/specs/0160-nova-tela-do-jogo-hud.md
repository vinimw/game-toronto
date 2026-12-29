# 0160 · Nova tela do jogo (HUD) com painéis escuros e bordas douradas

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, controles
- **Depende de:** 0084 (minimapa e mapa), 0094 (nome da rua), 0106 (carteira, objetivos, mochila), 0125 (botões no celular), 0137 (minimapa gira), 0152 (brilho da lembrança)
- **Afeta:** `index.html`, `src/hud.css`, `src/hud.js`, `src/game-clock.js`, `src/main.js`, `src/inventory.js`; a spec do ciclo de dia e noite (relógio único)
- **Specs lidas antes de começar:** 0084, 0094, 0106, 0125, 0137, 0152

## Contexto
O dono mandou uma imagem de referência para a tela do jogo (só a interface, não o mundo 3D): painéis escuros translúcidos com borda dourada, logo "Toronto Open World", pílula com período do dia, hora e data, bússola no topo, dinheiro, notificações e configurações, cartão "Current Objective", menu curvo à direita, minimapa com nome da rua e controle "Walking / Speed" no canto inferior direito. O tempo passando e a noite são de outra task (ciclo de dia e noite).

## Decisão
- A interface foi refeita em cima do HTML e dos ids existentes, para a lógica do `main.js` seguir valendo. O estilo novo está em `src/hud.css`, carregado por último.
- **Relógio único:** a pílula lê `gameClock.read()` de `src/game-clock.js` (`{hours, minutes, period, date}`), combinado com a task do ciclo de dia e noite. Aqui ele é um stub fixo (14:35, tarde, data de hoje); a outra task troca o corpo e mantém o nome e o formato.
- **Teclas seguem a referência:** `I` abre o Inventory (antes `B`), `J` abre as Memories (antes `I`), `M` mapa, `O` objetivos, `Esc` abre as configurações quando nada está aberto (e continua fechando janelas e mapa). `H` abre a ajuda. A ajuda foi reescrita com a lista completa.
- **Bússola:** faixa com 8 pontos, derivada do yaw da câmera (`headingDegrees`), que desliza. Some em telas de celular estreitas.
- **Onde foi parar o que a referência não mostra:** botão `?` virou "How to play and keys" dentro de Settings (e a tecla `H`); a lista de teclas do rodapé foi para a ajuda; o botão Run do topo é o ícone redondo do controle inferior direito (no celular continua o botão ↟ do joystick); o slider de velocidade de teste é a janelinha que abre ao tocar em "Speed 1×"; o botão de recentralizar a câmera aparece só em telas de toque (tecla `C` no computador); a rota a pé (`navigation-hud`) fica sob o cartão de objetivo; FPS, origem dos dados (`OSM REAL`) e o crédito © OpenStreetMap (licença ODbL) ficam numa faixa pequena fixa no centro de baixo, sempre visível; a barra do álbum virou a barrinha dentro do botão Memories.
- **Sino:** lista as últimas 20 mensagens que o jogo mostrou (toasts), com ponto vermelho para não lidas.
- **Celular:** sem blur (desempenho), menu vira 4 ícones redondos, o relógio mostra só o ícone e a hora em telas até 430 px, minimapa e nome da rua seguem só no computador (spec 0137).
- **Idiomas:** a interface é inglesa (regra do projeto); português e coreano existem só nas lembranças (spec 0123). O layout aguenta textos mais longos (reticências, sem largura fixa nos textos).

## Alternativas consideradas
- Reescrever a interface com um componente novo — descartado: a lógica do `main.js` depende dos ids atuais e do `inert` do overlay.
- Manter `B` para a mochila — descartado: o dono pediu para seguir a referência.
- Duplicar o relógio dentro da HUD — descartado: precisa existir um único relógio (task do ciclo).

## Impactos e riscos
- Quem usava `I` para o álbum e `B` para a mochila precisa da tecla nova (ajuda atualizada).
- `Esc` sem nada aberto agora abre as configurações.
- Menu de 4 botões à direita pode cobrir parte da cena em telas baixas; a janelinha de velocidade abre para cima.
- Mobile: blur desligado e nenhum canvas novo; custo extra é só DOM.

## Resultado
Implementada. Arquivos: `index.html`, `src/hud.css`, `src/hud.js`, `src/game-clock.js`, `src/main.js`, `src/inventory.js`, `tests/hud.test.js`. Verificado em Chromium (1600×900, 1280×720, 390×844 toque, 844×390 toque, 820×1180 toque) e com `tests/hud.test.js`. Fora do escopo: o ciclo de dia e noite em si.

## Notas posteriores
*(append-only)*
- Correção: `main.js` ainda escrevia em `#brand-region` (removido do HUD) ao ativar uma região, e o jogo não abria na cidade. A linha saiu; todos os ids usados no código foram conferidos contra o `index.html`.

- 0238 restringe o painel Speed e seus atalhos ao admin ativo; controles normais de caminhada/corrida continuam visíveis.
