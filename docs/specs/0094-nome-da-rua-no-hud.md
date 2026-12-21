# 0094 · Nome da rua atual no HUD

- **Status:** implementada
- **Data:** 2026-12-21
- **Área:** ui, mapa-dados
- **Depende de:** 0019 (overview de ruas do mapa de Toronto), 0018 (índice de grade)
- **Afeta:** HUD do canto inferior esquerdo (`place-label`), `src/main.js` (laço `animate`)
- **Specs lidas antes de começar:** 0018, 0019, 0077, 0080, 0083, 0088, 0090

## Contexto
O Vinicius pediu que, ao andar por uma rua, o nome da rua atual apareça em algum lugar da tela.

## Decisão
- Novo módulo `src/street-name.js` (`createStreetNamer`): índice de grade sobre as ruas de carro nomeadas do overview OSM (`world.city.overview.roads`, ~7,8 mil trechos). A consulta devolve a rua mais próxima dentro de metade da largura da via + 7 m (calçada). Calçadas/trilhas (`walk`) e ruas sem nome não contam.
- Histerese: a rua atual é mantida enquanto o personagem estiver a até 4 m do alcance dela, a não ser que outra esteja claramente mais perto (2 m); evita piscar em cruzamentos.
- HUD: uma linha `#street-name` acima do nome da região no `place-label` (canto inferior esquerdo, já responsivo no mobile). Fica oculta fora de ruas nomeadas e na região High Park. Texto em inglês, nomes próprios como no OSM.
- Custo: a consulta roda a cada ~180 ms, não a cada quadro; só toca o DOM quando o nome muda.

- A reforma das lojas da Eglinton, pedida junto, foi entregue pelas specs 0095 (Eglinton W) e 0096 (Eglinton E) na main; esta PR ficou só com o HUD para não duplicar nem conflitar.

## Alternativas consideradas
- Pílula nova no topo, ao lado do objetivo — disputa espaço com objetivo, toast e bússola no mobile.
- Usar `world.features` (só ~97 vias nomeadas) — não cobre o corredor inteiro; o overview cobre.
- Rótulo no minimapa — não resolve o pedido de ver a rua em jogo.

## Impactos e riscos
Mobile/FPS: consulta O(trechos próximos) a ~5 Hz. Ruas sem `name` no OSM não mostram nada. Reforma da Eglinton (outra thread) não conflita: só lê dados.

## Resultado
Arquivos: `src/street-name.js`, `src/main.js`, `index.html`, `src/styles.css`, `tests/street-name.test.js`. Verificado: 516 testes passam, `vite build` ok. Não foi feita checagem visual no navegador neste ambiente (sem GPU). Fora do escopo: nomes em pontes/túneis (sem distinção de camada).

## Notas posteriores
*(append-only)*
