# 0155 · Memória 11: na entrada da Wychwood Library

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0151 (memória 09), 0153 (brilho de aproximação em todas as lembranças da cidade), 0154 (memória 10, o modelo)
- **Afeta:** 0125 (bloco 11 do álbum); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/library-memory.js`, `src/spawn-link.js`, `tools/art/build_library_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0123, 0142, 0145, 0151, 0153, 0154

## Contexto
O dono mandou a décima primeira lembrança (`11.jpeg` e `11.json`, na pasta dele). Primeiro mandou o endereço da Toronto Reference Library (Yonge), que foi usado na primeira versão desta PR; depois corrigiu: o lugar certo é a "igreja" do Street View que ele enviou, que fica exatamente no ponto de visada já usado pela spec 0091, a **Wychwood Library** (1431 Bathurst St, TPL, salão de tijolo vermelho com entrada em arco), o que combina com o título original "Biblioteca St. Clair". Ele já tinha pedido o nome oficial; por isso o título, nos três idiomas, é **Wychwood Library**. O prédio já existe no mapa (0091), então nada de modelagem nova. Ele também pediu mais vida na animação: olhos, mãos, uma luz que pisca às vezes e algo no fundo.

## Decisão
1. **O ponto de memória** fica na calçada da Bathurst Street, 3 m à frente da entrada em arco do salão de tijolo (3803,4 m E, 3323,5 m N), raio 4 m, no eixo do ponto de visada da 0091. Fica a 3 m e não menos porque o afastamento de fachada (spec do setback) mantém a personagem a 1,95 m da parede. `memories.js` usa `at`; o brilho da 0153 vale por padrão.
2. **Álbum:** número 11, o próximo livre.
3. **Texto:** vem do `11.json`, sem reescrever. O título vira "Wychwood Library" nos três idiomas; o rótulo é só "WYCHWOOD LIBRARY", sem "Memória X" (pedido do dono, nos três idiomas). O fecho "Te amo, meu amor. ♥" ("I love you, my love. ♥", "사랑해, 자기야. ♥") vira um parágrafo à parte, como no desenho. O corpo do texto não cita a St. Clair. Os textos entram selados (0145), com as letras novas da fonte coreana (368 letras).
4. **Arte:** `tools/art/build_library_postcard.py` parte do cartão do dono (1248 x 832) e grava a cena inteira sem as palavras (`library-scene`; selo, folhas e rodapé ficam), a metade esquerda 640 x 832 (`library-illustration`, sem a borla) e 11 camadas que se mexem, todas pequenas: `fernl` e `fernr` (as duas plantas, balançam, uma delas no fundo), `tassel` (borla do cabelo), `writing` (a mão dela e a caneta, que escrevem), `taphand` (a mão dele, que bate na mesa), `cupsteam` (vapor do copo), `dust` (poeira na luz das janelas, flutua), `screen` (brilho do tablet, pulsa), `lamplight` (luz dos dois abajures, que falha de leve uma vez a cada 12 s), `glow` (sol nas janelas e rubor nas quatro bochechas) e `blink` (os quatro olhos, dela e dele, piscam). Mãos e plantas são pedaços macios da própria imagem, opacos por dentro, então nada dobra quando se mexem; só a borla é recortada e pintada por trás. A capa do álbum sai do mesmo desenho.
5. **Margem do texto:** o corpo começa a 49% da largura e para a 91,2%, com recuo por parágrafo (0, 5,8 e 11,2 cqw), seguindo o desenho do dono, para ficar longe do notebook e da mesa que avançam sobre o papel; título e rótulo ficam centralizados entre a imagem e o selo; os botões de idioma entram no recuo do último parágrafo. O texto do corpo começa abaixo do carimbo.
6. **Celular:** em telas estreitas ou baixas o cartão mostra a imagem inteira encaixada sobre papel, com as camadas por cima, e o texto em uma folha abaixo (ou ao lado, no celular deitado), sem recuos.
7. **Teste:** `?spawn=memory-library` põe a personagem 3 m a oeste do ponto, na calçada, olhando para ele; `?spawn=memory-library-far`, 26 m ao sul, perto da Bathurst, para ver o brilho crescer.
8. **Deploy:** "Wychwood Library" é o nome de um lugar e entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`; os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Toronto Reference Library (Yonge), a primeira versão da PR: era o endereço do primeiro pedido, mas o dono apontou a Wychwood no Street View.
- Manter "Biblioteca St. Clair" como título: o dono pediu o nome oficial.
- Ponto a 2 m da fachada: cai dentro da faixa de afastamento e o teste dos pontos de chegada livres falha.
- Camadas com recorte por IA para as mãos: o recorte borrava dedos e caneta; os pedaços macios opacos não deixam rastro.

## Impactos e riscos
- 14 arquivos selados novos (~430 KB) e o de textos, baixados só depois do código de acesso.
- A pasta `assets/memory-uploads/` do dono precisa das imagens `library-*`, de `album/library.webp` e da entrada `reference-library` em `memory-texts.json` para o servidor de desenvolvimento e para `lock` em outro computador.
- Dez camadas animadas no mesmo cartão: todas são imagens pequenas com `transform`/`opacity`, sem filtros; com `prefers-reduced-motion` ficam paradas.

## Resultado
Memória 11 na calçada da Bathurst Street, diante da entrada da Wychwood Library, com cartão em três idiomas, animação rica e brilho de aproximação. Verificado em desktop (1280 x 800), celular em pé (390 x 844) e deitado (844 x 390), nos três idiomas, com o texto dentro da margem e longe do selo; testes `library-memory`, `memories`, `memory-lock` e o conjunto completo; build de Pages e `tools/check-pages-dist.mjs` com a chave.

## Notas posteriores
*(append-only)*
