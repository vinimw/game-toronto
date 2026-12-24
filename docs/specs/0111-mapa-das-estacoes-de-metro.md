# 0111 · Mapa das estações de metrô no diagrama da TTC

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** ui
- **Depende de:**
  - 0019: registro de estações (`ttc-network.js`), destinos por descoberta e viagem na mesma cena (decisões 6 e 7);
  - 0077: estações Eglinton e St Clair West como destinos jogáveis e rede da Linha 1 em U.
- **Afeta:**
  - 0019: decisão 6 (o mapa esquemático em lista deixa de existir; a viagem e as regras de destino não mudam);
  - 0077: o mapa passa a mostrar a rede inteira em diagrama;
  - 0082/0083: portais, sem mudança de comportamento;
  - `src/metro.js`, `src/metro-map.js` (novo), `src/styles.css`, `src/main.js` (`showMetro`), `tools/review`.
- **Specs lidas antes de começar:** INDEX, README, 0019, 0077, 0108. A spec 0109 entrou na main antes desta (PR 106).

## Contexto
Ao viajar de metrô, o mapa das estações era duas listas verticais (Linha 2 e Linha 1). O dono pediu que ele seja parecido com o diagrama da TTC (imagem de 2018 que ele enviou).

## Decisão
- **Diagrama SVG próprio** em `src/metro-map.js`, desenhado do zero. A imagem enviada não é usada como fundo, e nenhum logo ou material da TTC, GO ou VIA é copiado. O motivo: a imagem não escala, não tem estados (disponível, indisponível, atual) e é material da TTC e desatualizado.
- **Estilo do diagrama:** fundo branco, linhas grossas coloridas, pontos brancos, nomes em volta das estações (inclinados na Linha 2) e anéis nos intercâmbios.
- **Rede mostrada:** Linhas 1, 2 e 4 inteiras. As posições e os nomes que o jogo ainda não tem ficam em `src/metro-map.js`; os nomes das estações do jogo vêm de `ttc-network.js`.
- **Estados:**
  - em negrito, só as estações para onde é possível viajar;
  - em cinza, as demais, com a legenda "Not available yet" e o motivo ao passar o mouse;
  - em vermelho, a estação atual.
- **Rota no texto do topo:** passar o mouse ou focar uma estação mostra a rota no texto do topo.
- **Viagem:** clique, toque, Enter ou Espaço viajam na hora, como antes. Não há confirmação em segundo toque.
- **Celular:** o mapa tem largura mínima de 1060 px, rola para os lados e abre centralizado na estação atual.
- **Disponibilidade:** continua vindo de `metroDestinations`. Uma estação nova só precisa do mesmo id em `ttc-network.js`. As estações da spec 0109 (Sheppard–Yonge e North York Centre) já aparecem como destinos.
- **Estilos:** os `.metro-*` que as telas da balsa usam foram mantidos; os sem uso foram removidos.

Nomes "Eglinton West" e "Dundas" seguem a referência e o jogo. Os nomes oficiais desde dez/2025 são Cedarvale e TMU; a troca fica para outra spec.

## Alternativas consideradas
- **Usar a imagem enviada como fundo.** Descartada: não escala, não tem estados e é material da TTC, desatualizado.
- **Mostrar só as estações do jogo.** Descartada: perde a forma da rede.
- **Incluir a Linha 3.** Descartada: fechada em 2023.
- **Incluir as Linhas 5 e 6.** Descartada: não estão na referência. Podem entrar depois.
- **Confirmar a viagem com um segundo toque.** Descartada: é um passo a mais que não existia antes.

## Impactos e riscos
- **FPS:** nenhum custo. O SVG só é montado com a tela de metrô aberta.
- **Spec 0019:** a decisão 6 trata do mapa em lista. Ela não é marcada como `substituída por 0111`, porque a troca vale só para a apresentação do mapa; o resto da 0019 continua válido. Se o dono preferir o rito completo, a marcação é uma linha.
- **Testes de roteiro (`tools/review`):** o clique é disparado por evento, porque o centro da caixa de um nome inclinado pode cair em outra estação.
- **Estação nova:** precisa de id em `ttc-network.js` e de desenho no diagrama. Sem isso, não aparece no mapa.

## Resultado
**Arquivos tocados**
- `src/metro-map.js` (novo): diagrama SVG.
- `src/metro.js`: usa o diagrama no lugar das listas.
- `src/styles.css`: estilos `.metro-*` atualizados (os sem uso foram removidos).
- `src/main.js`: `showMetro` monta o diagrama.
- `tests/metro-map.test.js` (novo, 3 testes): toda estação de `TTC_LINES` está no mapa e na linha certa; só estações construídas podem ser escolhidas; a atual e as ausentes não podem; com a opção "só estações alcançadas a pé", uma estação ainda não alcançada aparece mas não pode ser escolhida.
- `docs/specs/INDEX.md` e notas das specs 0019 e 0077.

**Verificação** (relatada pelo autor da mudança)
- Chromium em 1440×900, 1280×720, 820×1180, 390×844 e 844×390: nenhum nome sobreposto ou cortado, inclusive com todos em negrito.
- Viagem real de St George a Museum pelo teclado.
- Não testado em celular físico.

**Ficou de fora**
- Linhas 3, 5 e 6.
- Troca para os nomes oficiais Cedarvale e TMU.
- Confirmação em segundo toque.

## Notas posteriores
*(append-only)*
- 0131: a Linha 2 segue de Broadview até Woodbine, e Woodbine abre a região Woodbine Beach (`REGION_STATIONS`).
