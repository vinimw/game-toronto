# 0170 · Painéis que abrem sobre o jogo (Mapa, Inventário, Objetivos, Configurações, Álbum) no estilo da nova HUD

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui
- **Depende de:** 0160 (HUD escura com borda dourada), 0125 (álbum), 0166 (cores por tipo de lembrança), 0168 (sem número nas lembranças), 0084 (mapa), 0106 (mochila e objetivos)
- **Afeta:** `src/styles.css`, `src/map-hud.css`, `src/memory-album.css` (só sobrescritos, não editados); qualquer painel que use `.modal-card`
- **Specs lidas antes de começar:** 0084, 0106, 0125, 0160, 0166, 0168

## Contexto
O dono mandou a imagem de referência com a HUD (já feita na 0160) e, embaixo, os painéis que abrem: Map, Inventory, Memory Album, Objectives e Settings, com cabeçalho escuro, borda dourada, título serifado e corpo creme.

## Decisão
- Uma folha nova, `src/panels.css`, carregada por último, só sobrescreve o visual. Nenhum HTML nem lógica mudou, então ids, teclas e foco seguem iguais.
- O cabeçalho (`.eyebrow` + título) vira uma faixa escura com linha dourada; o corpo é creme; o botão de fechar é redondo, escuro e dourado.
- Mochila, objetivos, configurações, ajuda e lojas ganham cartões creme com borda bege, botões em pílula e verde-escuro como ação principal.
- O mapa usa a mesma faixa escura e botões dourados; o canvas não muda.
- O álbum mantém as cores por tipo (0166) e a ausência do número (0168); só moldura, cabeçalho e abas mudam.
- Postcards, mapa do metrô e despedida ficam de fora (`:not(:has(...))`), porque têm visual próprio.
- Os itens e contagens da imagem são exemplos de estilo, não funcionalidades novas.

## Alternativas consideradas
- Reescrever o HTML de cada painel — descartado: risco para a lógica e para os testes, sem ganho visual.
- Tema escuro no corpo inteiro — descartado: a referência usa corpo creme para leitura.

## Impactos e riscos
Só CSS, sem custo de render no 3D. A task de neve pode adicionar um tema; as cores novas usam variáveis `--panel-*` em `#app` para facilitar.

## Resultado
*Estilo aplicado em `src/panels.css` (importado em `src/main.js`). Verificado com capturas de tela no desktop e no celular e com os testes.*

## Notas posteriores
*(append-only)*
