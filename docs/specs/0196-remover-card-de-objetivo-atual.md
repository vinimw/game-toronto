# 0196 · Remover o card "Current Objective" do canto superior esquerdo

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui
- **Depende de:** 0160 (nova tela do jogo/HUD)
- **Afeta:** 0160 (coluna esquerda do HUD: só o painel de rota fica), 0194 (objetivos e dicas, não alterados)
- **Specs lidas antes de começar:** 0160, 0194

## Contexto
O card "Current Objective / A small discovery" ("Look for a faint glow on the path near the Nature Centre") ficava sempre em "In Progress" e ocupava a tela. O dono pediu para removê-lo e liberar espaço.

## Decisão
O card sai do HTML, do CSS (desktop, celular e legado) e do JS (`setMissionExpanded`, o contador "0/1" e `completeMission`). Conferido que nada depende dele: a lembrança de demonstração, o tutorial e a introdução não leem o card; só o contador e o texto de "Memory found" escreviam nele. O progresso real das lembranças continua no botão Memories (`album-count`, `album-bar`). O painel de Objectives, o chip do topo e o painel de rota ficam; o painel de rota (`navigation-hud`) sobe para o topo da coluna esquerda.

## Alternativas consideradas
- Esconder o card por CSS: deixaria código morto.
- Transformar em chip compacto: o dono quer mais espaço, não outro elemento.

## Impactos e riscos
Nenhuma mudança de dados salvos. O teste de HUD deixou de exigir `mission-card`.

## Resultado
Arquivos: `index.html`, `src/main.js`, `src/hud.css`, `src/mobile-hud.css`, `src/styles.css`, `src/farewell/farewell.css`, `tests/hud.test.js`. Suíte completa: 1071 testes passando.

## Notas posteriores
*(append-only)*
