# 0183 · Memória 15: diante da Kream, na Yonge Street

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0142 (a compra que abre uma lembrança, o modelo), 0127 (a quadra da Kream já existe: loja, fachada, link `shop:kream` e a compra do Ddujjonku), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0153 (brilho de aproximação), 0155, 0169 e 0175 (memórias 11, 12 e 14, o modelo), 0166 (tipos de lembrança), 0168 (sem número nas lembranças), 0125 (álbum)
- **Afeta:** 0125 (bloco 15 do álbum e a lembrança do parque passa ao bloco 16); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/main.js` (`?wallet=`), `tools/art/build_kream_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0127, 0123, 0125, 0142, 0145, 0153, 0166, 0168, 0175; e as PRs abertas 178 (0182) e 179 (0179), só para escolher o número

## Contexto
O dono mandou a décima quinta lembrança (`15.png` e `15.json`, na pasta dele): o primeiro Dujjonku que dividiram na Kream, em 526 Yonge Street, com as fotos daquele momento. O ponto do Google Maps (43,6637856; −79,3842342) é a loja que a 0127 já pôs no mapa (OSM nó 3778077741, quadra Breadalbane–Grosvenor, lado oeste da Yonge), então não há modelagem nova. A imagem confere com o lugar: o interior verde com o letreiro KREAM, a vitrine de doces e a caixa rosa da loja.

## Decisão
1. **Como abre:** pela **compra do Ddujjonku no balcão da Kream** (US$ 18, `shop:kream`, spec 0127), igual ao café gelado do Second Cup (0142): `trigger:{type:'purchase',locationId:'kream',productId:'ddujjonku'}` em `src/memories.js`, tratado pelo motor de progressão. A primeira compra desbloqueia e avisa ("New memory"); as seguintes não desbloqueiam de novo nem quebram nada; o álbum reabre o cartão quando quiser. **Não há ponto na rua**, nem brilho de aproximação, nem links `memory-kream` (regra: lembranças abertas por uma interação não têm o brilho). Uma primeira versão (commit anterior desta PR) pôs a lembrança na calçada, 7,7 m ao sul da porta, porque a tecla E do balcão tinha prioridade sobre ela; o dono decidiu que a lembrança aparece depois da compra, e o ponto, o `src/kream-memory.js` e seus testes foram removidos.
2. **Álbum:** número 15, tipo `toronto` (roxo). O dono ainda não decidiu entre roxo e o azul `the-beginning`; por isso é **um único campo** (`kind` na entrada `kream` de `src/memories.js`), fácil de trocar (e o teste aceita os dois).
3. **A lembrança de demonstração do parque ocupava o bloco 15** (`memory-001`, "A pause in the park", da 0125, "o último bloco, longe dos números do dono"). Os cartões do dono chegaram ao 15, então ela passou ao **bloco 16** e `ALBUM_SLOTS` foi de 15 para 16: o álbum ganha uma segunda página com esse bloco. O número só muda a posição no álbum; o id e o progresso salvo continuam os mesmos. Os testes do álbum foram ajustados para a segunda página.
4. **Texto:** vem do `15.json`, sem reescrever, nos três idiomas (três parágrafos; o último, que na arte vem em letra cursiva, é o fecho em itálico vinho). Título "Kream", rótulo "KREAM · YONGE STREET", **sem "Memória X"**; o emoji ❤️ virou o "♥" de texto. O texto alternativo da imagem foi escrito em inglês, português e coreano. Os textos entram selados (0145), com as letras novas da fonte coreana (417 letras).
5. **Cartão:** o desenho do dono é um coração com o casal à esquerda e uma folha de papel creme à direita. Ao contrário da 0169, a imagem é **o cartão inteiro** (1536 × 1024): `.postcard-picture` ocupa toda a largura e as palavras ficam na coluna de 60,6 a 96,8 % da largura, sobre o papel de onde o texto pintado foi removido. O nome KREAM e a linha "Yonge Street · Toronto" são nome próprio, em inglês, pintados na arte; o título HTML fica só para leitores de tela. Em telas estreitas ou baixas a imagem inteira vai em cima e o texto numa folha creme abaixo.
6. **Arte:** `tools/art/build_kream_postcard.py` grava `kream-scene` (cartão sem palavras: o papel é reconstruído trazendo a cor das bordas, com um pouco de grão; o doce cortado, o nome, a linha de baixo e a assinatura ficam), `kream-illustration` (igual, sem a borla dela e sem a trepadeira, que são camadas) e 11 camadas macias: `vine` (a trepadeira da janela, balança), `sign` (o letreiro neon KREAM, respira), `shoplight` (o tubo de luz e o brilho verde, pulsam), `steam` (fios de vapor sobre as duas canecas, que não têm vapor na arte), `crumbsa` e `crumbsb` (o brilho do pistache, em duas metades fora de compasso), `flecksa` e `flecksb` (os pontinhos de luz no casaco dele), `tassel` (a borla dela), `glow` (rubor em quatro bochechas e luz quente) e `blink` (quatro olhos fechados). A capa do álbum sai do mesmo desenho. Com `prefers-reduced-motion` tudo fica parado.
7. **Teste:** `?spawn=shop:kream&wallet=30` (só no servidor de desenvolvimento) põe a personagem diante do balcão com US$ 30; apertar E compra o Ddujjonku e abre a lembrança. `?wallet=N` completa a carteira até N dólares (nunca a diminui).
8. **Deploy:** "Kream" é só o nome de um lugar (já no letreiro público da loja) e entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`; os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Lembrança na calçada com brilho de aproximação (primeira versão): a tecla E do balcão tem prioridade sobre as lembranças, então o ponto teve de ir 7,7 m para o sul; o dono preferiu a lembrança só depois da compra.
- Mudar a prioridade da E em `main.js` para a lembrança: toca em todas as interações do jogo por causa de uma loja.
- Pôr o ponto dentro da loja: a Kream é uma loja de fachada com interior só pintado; o ponto fora, em frente à porta, é o mesmo gesto das memórias 11, 12 e 14.
- Deixar a lembrança do parque no bloco 15 e dar à Kream outro número: o dono numera as lembranças pelos cartões dele; é a lembrança de demonstração que sai do caminho.
- Subir só `ALBUM_SLOTS` sem mexer no número do parque: o número 15 ficaria duplicado e um dos dois blocos sumiria.
- Camadas só do lado esquerdo da imagem (como na 0169): a arte aqui usa o cartão inteiro, com o doce em cima à direita brilhando; recortar tiraria o brilho do pistache do papel.

## Impactos e riscos
- Custo e dinheiro: o Ddujjonku custa US$ 18; quem começa com a carteira vazia (PR 178) precisa de duas entregas (US$ 10 cada) ou do botão "Add $10" da Config.
- 14 arquivos selados novos (~600 KB, sem o texto) e o de textos, baixados só depois do código de acesso. As camadas têm o tamanho do cartão inteiro (1536 × 1024), mas são quase transparentes e pequenas em bytes; na memória do navegador cada uma pesa o tamanho decodificado.
- A pasta `assets/memory-uploads/` do dono precisa das imagens `kream-*`, de `album/kream.webp` e da entrada `kream` em `memory-texts.json` para o servidor de desenvolvimento e para `lock` em outro computador.
- O álbum passa a ter duas páginas (o bloco 16 é o do parque) e o total do contador vira 16.
- `src/memories.js`, `src/spawn-link.js` e o `INDEX.md` recebem poucas linhas, como a 0175.

## Resultado
Memória 15 aberta pela compra do Ddujjonku na Kream, com cartão em três idiomas e animação. Testes `memories` (compra abre uma vez, a segunda não repete, álbum reabre, sem ponto na rua), `memory-lock`, `english-only` e o conjunto completo; build e `tools/check-pages-dist.mjs` com a chave. A luz do cartão no celular real e o FPS não foram medidos.

## Notas posteriores
*(append-only)*
