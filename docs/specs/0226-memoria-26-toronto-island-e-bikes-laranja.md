# 0226 · Memória 26 na Centre Island e o conjunto de bikes laranja

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos), 0183 (dicas pagas), 0194 (rota própria da dica), 0146 (modelo de adereço com colisão: banco da memória 08), 0212 (modelo: memória 22)
- **Afeta:** `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/island-memory.js`, `src/island-bikes.js`, `src/toronto-corridor.js`, `src/spawn-link.js`, `src/hints/hint-list.js`, `tools/audit-routes.mjs`, `tools/art/build_island_postcard.py`, `public/assets/memories/locked/`, `public/assets/memories/fonts/gamja-flower-ko.woff2`
- **Specs lidas antes de começar:** README, INDEX, 0146, 0199, 0208, 0212, 0213

## Contexto
O dono mandou a lembrança 26 (`26.png`/`.json`: o passeio de bicicleta pela Toronto Island, ela emburrada e ele sorrindo) e a posição, tirada do HUD do jogo: 7259 m E · −3591 m N, na Centre Island, no gramado em frente ao brinquedo giratório de gôndolas amarelas, com a roda-gigante ao fundo. Pediu também "um conjunto de bikes laranja" ali. Ele não disse o tipo (usei **normal**) nem o texto da dica paga. As bikes são cenário, ao lado da lembrança; não pediu para andar nelas.

## Decisão
1. **Ponto:** `ISLAND_MEMORY` = (7259, 3591) em metros locais de Toronto (x leste, z sul; "−3591 m N" é z = +3591), exatamente onde o dono parou. Sem interação própria, com o destaque de proximidade da PR 159 (0153), raio 4 m.
2. **Cartão inteiro** (como as memórias 22 e 23): `island-scene` (sem palavras: os três parágrafos, o fecho com o coração e o floreio saem das árvores escuras e do caminho, que são continuados), `island-illustration` (sem a borla dela) e seis camadas: `sparka`/`sparkb` (brilhos no lago), `leaves` (folhas ao sol), `tassel`, `glow` (rubor nas quatro bochechas e luz nos rostos) e `blink` (quatro olhos fechados). O nome pintado "Toronto Island" com a bicicletinha fica na imagem. As palavras ficam numa coluna à esquerda, sobre as árvores e o lago. Textos do `26.json` em PT/EN/KO, selados (0145); o título "Toronto Island" e o rótulo `TORONTO ISLAND · BIKE RIDE`.
3. **Conjunto de bikes** (`src/island-bikes.js`): seis bicicletas laranja lado a lado num suporte baixo de aço, com cesta na frente, selim, guidão e para-lama, a ~6 m a oeste-noroeste do ponto, no mesmo gramado. Um único mesh de vértices coloridos com os adereços de parque (`dressing-mesher`), construído no setor do corredor (`toronto-corridor.js`) como o banco da 0146; colisão de uma caixa só e obstáculo de câmera.
4. **Álbum:** número 26, tipo `toronto`. A memória de demonstração, que ocupava o bloco 26, vai para o 28 (`ALBUM_SLOTS=28`); o 27 é da memória 27, em outra PR.
5. **Dica paga:** texto meu, na voz dele (a confirmar). A rota da ilha ainda não existe (o grafo de caminhada não chega à Toronto Island; é outro trabalho), então a auditoria de rotas ignora dicas com `go.island` (tirar a marca quando as rotas existirem).
6. **Links de teste:** `?spawn=memory-island` (a ~3,6 m) e `?spawn=memory-island-far` (~28 m).

## Alternativas consideradas
- Bikes andando ou alugáveis: ele não pediu; ficam de cenário.
- Cartão com as palavras em dois blocos como no desenho: o cartão do jogo tem uma só coluna de texto, então ela fica à esquerda.
- Colocar a lembrança no meio do conjunto de bikes: ele deu o ponto exato; as bikes vão ao lado, não em cima.

## Impactos e riscos
- A fonte coreana ganhou a letra 삐 (subconjunto refeito com a Gamja Flower, OFL, do arquivo já baixado para a memória 23). `texts.json.enc` e `memory-font-letters.txt` são arquivo único: quem entrar por último na main refaz `npm run memories -- lock` com todos os textos.
- A thread da memória 27 mexe nos mesmos arquivos de lista (`memories.js`, `memory-art.js`, `memory.css`), nos textos selados e na fonte; espere conflitos triviais nessas linhas. Os dois PRs mexem no bloco da demonstração e em `ALBUM_SLOTS`: o valor final precisa cobrir o maior número.
- Custo: um mesh pequeno (6 bikes) no setor 36:17; sem luz nem animação.
- Arquivos do dono (`assets/memory-uploads`) ganham `island-*`, `album/island.webp` e a entrada `island`; neste PR foram feitos numa cópia, a pasta principal não foi alterada: depois do merge, `npm run memories -- unlock` os traz da pasta selada.

## Resultado
Implementada. Conferido no navegador com `?spawn=memory-island`: o cartão flutua no gramado, as seis bikes laranja aparecem à esquerda, a tecla E abre o cartão com a foto, o texto e as três línguas. `tests/memory-26.test.js` cobre ponto, setor das bikes, bloco do álbum, camadas e dica; os testes de dicas, memórias e selos foram atualizados (demonstração no 28, 272 arquivos selados). O ponto exato das bikes e a dica paga dependem da validação do dono.

## Notas posteriores
*(append-only)*
- 2026-12-28: o deploy da main falhou em `tools/check-pages-dist.mjs` ("The words of island are in the clear"): o título "Toronto Island" é nome de lugar que o mapa já carrega no pacote. Acrescentado a `PLACE_TITLES`, como os outros títulos que são só nomes de lugares (0146, 0151).
- 2026-12-28: 0234 amplia o álbum para 29 blocos ao integrar a memória 28; preserva as posições 26 e 27.
