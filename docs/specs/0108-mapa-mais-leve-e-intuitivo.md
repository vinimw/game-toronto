# 0108 · Mapa mais leve e mais intuitivo

- **Status:** implementada
- **Data:** 2026-12-22
- **Área:** ui, performance
- **Depende de:** 0084 (minimapa e diálogo do mapa), 0092 (camada cartográfica detalhada), 0019 (corredor), 0094 (nome da rua)
- **Afeta:** `src/local-map.js`, `src/main.js` (mapa e minimapa), `index.html`, `src/map-hud.css`. As PRs abertas 101 (marcadores de trabalho no mapa) e 102 (camada `landmark` do mapa) tocam as mesmas linhas de `local-map.js`; os conflitos são mecânicos.
- **Specs lidas antes de começar:** 0018, 0019, 0084, 0092, 0094, 0101

## Contexto
O Vinicius pediu uma melhoria só do mapa: mais leve e mais intuitivo, mantendo as funções de hoje. Nas capturas dele, rótulos se sobrepunham (o "Forest Hill Village shopfronts" repetido, Sake Bar Kushi e North Toronto Memorial), e a visão geral deixava uma faixa vazia à direita.

## Decisão
**Mais leve**
- A camada de 11 MB (3,5 MB comprimida) passou a ser carregada 5 s depois de o minimapa aparecer, para não competir com a cena. Até lá as ruas do overview desenham o minimapa. O diálogo do mapa continua pedindo a camada ao abrir.
- A cartografia continua desenhando um polígono por vez. Juntar cada camada num único caminho (tentado primeiro) reduziu as chamadas ao canvas, mas congelou o primeiro zoom por ~8 s numa GPU real; medido no Mac, o polígono a polígono volta a 0,17 s.
- Camadas finas demais para a escala são puladas: prédios e praças abaixo de 0,09 px/m, caminhos abaixo de 0,2 e calçadas e ruas locais do overview abaixo de 0,12.

**Mais intuitivo**
- Rótulos entram numa fila por prioridade (destino atual > estações e marcos > lugares > nomes de ruas); um rótulo que repete um nome ou cobre outro já colocado é descartado. Os nomes dos bairros (antes desenhados no cache, por cima de tudo) entram na mesma fila, com a menor prioridade. Ícones (jogador, estações, marcadores de lugar) são obstáculos: nenhum rótulo é escrito sobre eles, e um nome já escrito não se repete só por ter o ✓ de visitado. O nome de um lugar tenta acima do ícone, depois abaixo e dos lados; estações e marcos, se nada couber, ficam ao lado de um ícone vizinho (nunca sobre outro nome). As faixas "Shopfronts…" nunca são rotuladas.
- A visão geral enquadra só a área jogável (com 250 m de margem), sem a faixa vazia.
- Lista de lugares com busca no painel: os 10 mais próximos, ou até 40 resultados de uma busca; clicar leva o mapa até o lugar e traça a rota. Funciona também no celular, na faixa inferior.
- "Whole corridor" virou "Whole map"; o texto de ajuda diz como arrastar e dar zoom.

## Alternativas consideradas
- Reduzir a precisão dos dados da camada (menos bytes): mexe no gerador e no teste que compara com o OSM; a espera de 5 s e o corte de camadas finas já tiram o custo do início e do arrasto.
- Renderizar o mapa em WebGL: dependência e complexidade sem necessidade.
- Esconder todos os rótulos de lugares na visão geral: perde o sentido de orientação; a fila por prioridade mantém os principais.

## Impactos e riscos
Sem mudança de dados nem de regras do jogo. Os rótulos que sumiram na visão geral reaparecem ao aproximar. A lista de lugares usa as chegadas já existentes. Não medido em celular real (AGENTS.md pede FPS em aparelho): esta PR reduz o trabalho do mapa, não da cena.

## Resultado
Arquivos: `src/local-map.js`, `src/main.js`, `index.html`, `src/map-hud.css`, `tests/map-labels.test.js`. Verificado com Chromium sem GPU (desktop 1440×860 e celular 390×780): mapa abre, lista e rótulos corretos; `npm test` passa. Fora do escopo: camadas de filtro por categoria (card V19.1 #60).

## Notas posteriores
*(append-only)*
- 2026-12-22 (0109): o primeiro "+" a partir do mapa inteiro fica limitado a 3 km em volta da personagem, porque o mapa cresceu até North York.
- 2026-12-24 · [0136](0136-zoom-do-mapa-mais-rapido.md): a rolagem passa a esticar o último desenho por quadro e redesenha o mapa completo 140 ms após o último evento (ou a cada `max(400 ms, 5 × custo)` em rolagem longa); ao afastar além da visão geral, volta à visão geral no tamanho dela (18 km só como reserva).
