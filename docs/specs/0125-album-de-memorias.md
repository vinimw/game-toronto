# 0125 · Álbum de memórias em blocos numerados

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** memorias, ui, assets
- **Depende de:** 0106 (progresso e conquistas), 0118 (memórias da casa), 0123 (postcard, idiomas e tipos)
- **Afeta:** 0106, 0123; `src/memory-album.js`, `src/memory-album.css`, `src/memories.js`, `src/memory-ui.js`, `src/progression.js`, `src/game-state.js`, `src/main.js`, `src/mobile-hud.css`, `tools/check-pages-dist.mjs`, `docs/art/asset-licenses.md`
- **Specs lidas antes de começar:** 0067, 0106, 0118, 0123

## Contexto
O álbum era uma lista. O dono enviou um modelo (`docs/references/memories/album-modelo.webp`) e pediu blocos em sequência: a memória oculta fica bloqueada, e descobrir só a 5 libera só o bloco 5, com a miniatura.

## Decisão
- **Número fixo por memória** (`number` em `src/memories.js`): 01 cama, como diz o postcard, 02 banheira, 03 varanda, 04 High Park. Um número nunca muda nem é reutilizado.
- **15 blocos** (`ALBUM_SLOTS`), como no modelo, até o dono dizer o total. Bloco sem memória fica bloqueado; nenhuma memória foi inventada. Com mais de 15 blocos aparecem páginas.
- **Bloqueado não revela nada:** nem título, nem lugar, nem tipo. O desenho é igual em todos, e a miniatura só é baixada depois de liberada. Antes, uma memória descoberta e não aberta mostrava título e lugar.
- **Painel da memória:** miniatura, tipo, título, texto curto, lugar, data e "Open memory", que abre o cartão completo. O álbum abre na última memória liberada. A cama não tem resumo, então mostra o primeiro parágrafo dela.
- **Data da descoberta:** gravada em `memoryDates` ao liberar. Quem já tinha memórias não perde nada; nelas o álbum diz "Discovery date not recorded", sem inventar data.
- **Tipo** (normal, raro, lendário, spec 0123): um losango discreto no bloco liberado e o nome no painel.
- **Conquistas** na segunda aba.
- **Miniaturas:** fotos dos lugares feitas dentro do jogo por `tools/review/memory-covers.mjs`, sem personagem. A da cama vem do postcard aprovado. Cabeçalho recortado do modelo; ícones, fundo dos blocos e logotipo em SVG.
- **Celular:** painel em cima e três colunas, com rolagem. O botão do álbum ficava fora da tela em pé; agora os oito botões do topo dividem a largura até 480 px, sem a marca "Toronto Live".
- **Sem barra de rolagem:** no computador (janela de 900 × 561 px ou maior) tudo cabe; em janela baixa, a foto e os blocos cedem altura. No celular rola com o dedo, sem barra visível.
- O contador do botão mostra o total de blocos (por exemplo, 2/15).

Para a próxima memória: dar o próximo `number`, um `cover` em `public/assets/memories/album/` e liberar o arquivo em `tools/check-pages-dist.mjs`.

## Alternativas consideradas
- Numerar pela ordem de descoberta: contraria o pedido, e o postcard já diz 01.
- Usar as fotos do modelo: mostram lugares e memórias que não existem no jogo.
- Mostrar só as quatro memórias existentes: não passa a ideia de coleção e difere do modelo.

## Impactos e riscos
- 162 KB de imagens e uma fonte de 22 KB (Source Serif 4, OFL), baixadas ao abrir o álbum. A cena 3D não muda.
- O cabeçalho foi ampliado de um recorte de 672 px do modelo e fica um pouco suave em telas de alta densidade.
- O save ganha um campo opcional; a versão continua 3.

## Resultado
- Criados: `src/memory-album.js`, `src/memory-album.css`, `public/assets/memories/album/`, `tools/art/build_memory_album.py`, `tools/review/memory-covers.mjs`. O código e o estilo da lista antiga saíram.
- **Verificado:** 728 testes do jogo e 17 do importador passam, com build e `check-pages-dist`. No Chromium, dentro do jogo, em 1280 × 800 e em celular emulado de 390 × 780: save antigo sem data, descobrir a cama, voltar ao álbum pelo cartão, trocar de memória, abrir o cartão e fechar com Esc. O álbum isolado foi visto também em 1440 × 900, 1100 × 700, 844 × 390, vazio e com 40 blocos.
- **Junção com a PR 129 atualizada** (sons da rua e do postcard): 744 testes do jogo, build e `check-pages-dist` passam. Voltar ao álbum pelo cartão também silencia o som da entrada; esse som não foi ouvido aqui.
- **De fora:** celular real não foi testado. FPS não medido, porque a cena 3D não mudou.

## Notas posteriores
*(append-only)*
- 2026-12-24 · [0142](0142-memoria-do-second-cup.md): a memória do High Park foi para o bloco 15; o 07 é a do Second Cup.

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.


## Nota posterior · 0247
[0247](0247-remover-memoria-demo-antiga.md) retira a carta fictícia `memory-001` do catálogo normal, dos marcadores e do álbum. O total passa a 30 cartas aprovadas, sem alterar IDs/números das cartas reais nem apagar saves antigos.
