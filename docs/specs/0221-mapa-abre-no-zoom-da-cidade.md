# 0221 · Mapa grande abre no zoom da cidade

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, mapa-dados
- **Depende de:** 0108, 0109, 0136
- **Afeta:** `src/main.js` (abertura do mapa); PRs abertas 0216 e 0217, que também mexem no mapa
- **Specs lidas antes de começar:** 0108, 0109, 0136

## Contexto
O dono quer que o mapa grande de Toronto já abra no zoom de um print dele (do High Park à Ward's Island), em vez do mapa inteiro.

## Decisão
Ao abrir o mapa, em cenas com o corredor de Toronto, o modo é `local` com raio de 7250 m (meia largura), centrado na posição atual da personagem (decisão do dono: não no enquadramento do print). O raio foi medido no print: ~0,112 px/m num canvas de ~1660 px. "Whole map", +, − e "Recenter" seguem iguais. Fora do corredor (High Park, casa) nada muda.

## Alternativas consideradas
- Reproduzir o centro exato do print — descartada pelo dono.
- Escala fixa em px/m — no celular mostraria área minúscula; o raio em metros mantém a mesma área.

## Impactos e riscos
Mudança na linha de abertura do mapa; possível conflito com as PRs 0216/0217.

## Resultado
`mapZoom` abre em `local` com `OPENING_MAP_RADIUS=7250` quando `world.city.corridor`. `node --test tests/*.test.js`: 1190 passam.

## Notas posteriores
*(append-only)*
