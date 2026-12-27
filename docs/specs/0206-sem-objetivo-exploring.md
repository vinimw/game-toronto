# 0206 · Sem o objetivo automático "Exploring" (Walk to High Park station)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui
- **Depende de:** 0181 (objetivo principal), 0194 (rota da dica paga), 0196 (card removido)
- **Afeta:** 0015 e 0018 (a caminhada automática até a próxima estação), 0043 (chegadas a marcos continuam registradas)
- **Specs lidas antes de começar:** 0181, 0194, 0196

## Contexto
O jogo sugeria sozinho "Walk to High Park station · 5532 m" na pílula do topo, na seção "Exploring" do painel Objectives e com um anel no mapa. O dono não quer esse objetivo.

## Decisão
A pílula do topo só aparece quando há um objetivo de verdade: a rota de uma dica paga (0194) ou o objetivo principal dado por uma dica (0181). Sem isso fica escondida. A seção "Exploring" sai do painel Objectives e o anel "próximo destino" sai do mapa. As chegadas (`progress.arrivals`), as lembranças que dependem delas, os marcadores e os nomes flutuantes continuam como estavam.

## Alternativas consideradas
- Só esconder a pílula: o painel e o mapa continuariam sugerindo o destino.
- Apagar também a lógica de chegadas: quebraria memórias e conquistas ligadas às chegadas.

## Impactos e riscos
Nenhum dado salvo muda. `closestArrival` fica exportada (usada em teste), sem uso no jogo.

## Resultado
Arquivos: `src/main.js`. Verificado com a suíte completa.

## Notas posteriores
*(append-only)*
