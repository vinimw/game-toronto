# 0223 · Memória 27 e a barraca de BeaverTails na Centre Island

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** memorias, render, mapa-dados, ui, assets
- **Depende de:** 0106 (economia e lojas), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0166 (tipos), 0183 (dicas pagas), 0211 (barraca de cachorro-quente, o modelo da loja), 0213 (memória 23, o modelo do cartão)
- **Afeta:** 0125 (álbum: a demonstração vai para o bloco 28); `src/beavertails-spot.js`, `src/beavertails-stand.js`, `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/economy.js`, `src/shops.js`, `src/spawn-link.js`, `src/toronto-scene.js`, `src/toronto-corridor.js`, `src/hints/hint-list.js`, `tools/art/build_beavertails_postcard.py`, `tools/audit-routes.mjs`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0211, 0212, 0213, 0215

## Contexto
O dono mandou a lembrança 27 (`27.png`/`.json`): os dois na Toronto Island, a pé o dia inteiro, correndo de um lugar para outro para provar uma BeaverTail. Pediu uma barraca de BeaverTails na posição de um print (7320 m E · 3593 m S, no gramado da Centre Island entre a calçada e o caminho). Não disse o tipo da lembrança, o texto da dica paga, nem se a barraca vende; as bicicletas laranja (lembrança 26) e as rotas da ilha estão em outras threads.

## Decisão
1. **Barraca** (`src/beavertails-stand.js`, plano e coordenadas em `src/beavertails-spot.js`): quiosque vermelho e creme com toldo listrado, balcão de aço, letreiro "BeaverTails", cardápio e algumas BeaverTails no balcão, mais uma mesa de piquenique ao lado. Fica **onde a personagem estava no print**, com o balcão virado para a calçada (sul). Dimensões, cores e letreiro são ESTIMADOS (nada medido nem copiado de foto). Colisão no quiosque e na mesa. Construída pelo setor `toronto:36:17` (nos dois caminhos: corredor e setores comuns).
2. **Loja:** vende uma coisa só, a BeaverTail, direto pela tecla de ação (como o cachorro-quente, 0211). **US$ 4, boost de refeição (2× por 10 min)**: o dono não deu preço; usei o do refrigerante e da cerveja, e `PRICES.beaverTail` em `economy.js` é o único lugar para mudar. Comprar **não** abre a lembrança.
3. **Lembrança 27:** número 27, tipo `toronto`, raridade `normal` (o dono não disse; `kind` e `rarity` em `src/memories.js`). Fica na mesa, a ~2 m do balcão, sem interação própria: destaque de proximidade da 0153, raio 4 m. A demonstração passa do bloco 26 para o **28** (`ALBUM_SLOTS=28`); o 26 fica reservado à lembrança das bicicletas.
4. **Cartão inteiro** (como a 23): `beavertails-scene` (sem palavras; a faixa vermelha continua por baixo), `beavertails-illustration` (sem a borla dela) e camadas `sparka`/`sparkb` (brilhos no lago), `leaves`, `tassel`, `glow` e `blink` (quatro olhos). O nome pintado "BeaverTails · Toronto Island" fica na imagem; as palavras ficam sobre a faixa vermelha, à esquerda. Textos do `27.json` em PT/EN/KO, selados (0145); o ❤️ vira "♥". Em tela estreita a figura sobe e o texto vai para uma folha vermelha abaixo.
5. **Dica paga:** `beavertails`, no fim da lista. O texto foi escrito aqui, na voz dele, e precisa da confirmação do dono. A auditoria de rotas (`tools/audit-routes.mjs`) ignora dicas com `go.island`: o planejador ainda não traça rota para a ilha (tarefa própria do dono); quando traçar, tirar o `island:true` da dica.
6. **Teste:** `?spawn=beavertails` (diante do balcão), `?spawn=memory-beavertails` (a ~3 m da mesa) e `?spawn=memory-beavertails-far` (~21 m).

## Alternativas consideradas
- Memória aberta ao comprar a BeaverTail (como o Second Cup): ele não pediu.
- Só o cenário, sem venda: a barraca ficaria muda; o modelo do cachorro-quente já existe e custa pouco.
- Ligar a barraca ao mapa grande como `place`: as rotas da ilha estão em outra tarefa.

## Impactos e riscos
- 10 arquivos selados novos (cena, ilustração, 6 camadas, capa) e `texts.json.enc` refeito: quem entrar por último na main refaz `npm run memories -- lock` com todos os textos (inclusive a 26) e a fonte coreana (`MEMORY_ART_DIR=<pasta> python3 tools/art/build_memory_font.py GamjaFlower-Regular.ttf`; esta PR acrescentou 녔 딱 섬).
- Conflitos esperados com a PR da lembrança 26 em `src/memories.js` (`ALBUM_SLOTS`, número da demonstração), `src/memory-art.js`, `src/hints/hint-list.js`, `tests/memory-lock.test.js` (contagem de arquivos), `tools/check-pages-dist.mjs`, `tools/art/memory-font-letters.txt` e nos binários.
- Arquivos do dono (`assets/memory-uploads`) ganham `beavertails-*`, `album/beavertails.webp` e a entrada `beavertails`; neste PR foram feitos numa cópia: depois do merge, `npm run memories -- unlock` os traz da pasta selada.
- Sem medir FPS em celular real (a barraca é um mesh só, ~700 triângulos).

## Resultado
Verificado no navegador: o ponto de partida igual ao print, a compra (US$ 10 → US$ 6, boost de 10 min), o cartão em EN/KO no desktop e o brilho/prompt da lembrança. Testes `memory-27`, `memories`, `economy`, `hints`, `memory-lock`, `english-only` e o conjunto completo.

## Notas posteriores
*(append-only)*
- 2026-12-28: 0234 acrescenta a memória pessoal 28 e move a demonstração para o bloco 29, sem alterar IDs ou progresso salvo.
