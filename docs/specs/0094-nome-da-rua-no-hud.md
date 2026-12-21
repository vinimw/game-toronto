# 0094 · Nome da rua atual no HUD e lojas ao longo da Eglinton Ave

- **Status:** implementada
- **Data:** 2026-12-21
- **Área:** ui, mapa-dados, render, assets
- **Depende de:** 0019 (overview de ruas do mapa de Toronto), 0018 (índice de grade), 0089 (`select_street_shops.py`), 0088/0090 (estilo e pipeline das lojas do Forest Hill Village), 0080/0082 (marcos e fachadas já feitos à mão, preservados)
- **Afeta:** HUD do canto inferior esquerdo (`place-label`), `src/main.js` (laço `animate`); `tools/select_street_shops.py`, `tools/data/street-shops.json`, `src/street-shops.js`, `public/data/toronto-landmarks.json`, setores `toronto-context`, 138 GLB `shop-*` novos
- **Specs lidas antes de começar:** 0018, 0019, 0077, 0080, 0083, 0088, 0090

## Contexto
O Vinicius pediu (1) que, ao andar por uma rua, o nome da rua atual apareça na tela e (2) uma reforma de todo o comércio ao longo da Eglinton com o estilo das lojas do Forest Hill Village (PR 81), conferindo as ruas contra o mapa real. As duas coisas saem juntas nesta PR.

## Decisão
- Novo módulo `src/street-name.js` (`createStreetNamer`): índice de grade sobre as ruas de carro nomeadas do overview OSM (`world.city.overview.roads`, ~7,8 mil trechos). A consulta devolve a rua mais próxima dentro de metade da largura da via + 7 m (calçada). Calçadas/trilhas (`walk`) e ruas sem nome não contam.
- Histerese: a rua atual é mantida enquanto o personagem estiver a até 4 m do alcance dela, a não ser que outra esteja claramente mais perto (2 m); evita piscar em cruzamentos.
- HUD: uma linha `#street-name` acima do nome da região no `place-label` (canto inferior esquerdo, já responsivo no mobile). Fica oculta fora de ruas nomeadas e na região High Park. Texto em inglês, nomes próprios como no OSM.
- Custo: a consulta roda a cada ~180 ms, não a cada quadro; só toca o DOM quando o nome muda.

### Lojas da Eglinton Ave (W e E)
- `select_street_shops.py` ganha o corredor da Eglinton: todo prédio cuja rua mais próxima é a Eglinton Avenue West/East e que fica a até 48 m do eixo (dados OSM já mesclados, de Dufferin até a Eglinton Ave E), até 4 lojas nomeadas por prédio, até 5 andares, 2 600 m² (teto de 90 prédios, os mais ricos primeiro). Substitui o corte de 20 prédios da janela oeste; nenhum prédio antes selecionado saiu.
- Ficam de fora os prédios que outras specs já fazem à mão: marcos (EC Toronto, Sake Bar Kushi, bibliotecas, Loblaws) e as fachadas da Yonge (0082). Sem essa exclusão o EC Toronto virava um GLB de 901 KB, acima do limite de 900 KB.
- Resultado: 68–69 prédios novos (`shop-<osmId>`: Eglinton W de Bathurst a Yonge, Eglinton E e mais 40 na faixa Dufferin–Bathurst), vitrine funda, porta recuada, letreiro, toldo e interior, ~16 MB de modelos. Os links `?spawn=shop:<slug>` cobrem cada loja.
- Conferência das ruas: o rótulo de cada loja vem da rua OSM mais próxima (até 30 m), então esquinas viram duas fachadas voltadas para a Eglinton e para a transversal.

## Alternativas consideradas
- Pílula nova no topo, ao lado do objetivo — disputa espaço com objetivo, toast e bússola no mobile.
- Usar `world.features` (só ~97 vias nomeadas) — não cobre o corredor inteiro; o overview cobre.
- Rótulo no minimapa — não resolve o pedido de ver a rua em jogo.

## Impactos e riscos
Mobile/FPS: consulta O(trechos próximos) a ~5 Hz. Ruas sem `name` no OSM não mostram nada. Reforma da Eglinton (outra thread) não conflita: só lê dados.

## Resultado
HUD: Arquivos: `src/street-name.js`, `src/main.js`, `index.html`, `src/styles.css`, `tests/street-name.test.js`. Verificado: 516 testes passam, `vite build` ok. Não foi feita checagem visual no navegador neste ambiente (sem GPU). Fora do escopo: nomes em pontes/túneis (sem distinção de camada).

## Notas posteriores
*(append-only)*
