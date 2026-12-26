# 0151 · Memória 09: em frente à entrada do Loblaws, sobre a St Clair West Station

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-25
- **Área:** memorias, render, mapa-dados, assets
- **Depende de:** 0085 (Loblaws sobre a St Clair West Station), 0123 (idiomas), 0142 (cartão em cena inteira), 0145 (lembranças criptografadas), 0146 (memória 08, o modelo)
- **Afeta:** 0125 (bloco 9 do álbum); `src/memories.js`, `src/memory-art.js`, `src/memory.css`, `src/loblaws-memory.js`, `src/spawn-link.js`, `tools/art/build_market_postcard.py`, `tools/check-pages-dist.mjs`, `public/assets/memories/locked/`
- **Specs lidas antes de começar:** README, INDEX, 0085, 0123, 0142, 0145, 0146, 0150

## Contexto
O dono quer a nona lembrança no Loblaws da St Clair, ao lado da estação. A arte e os textos (`9.jpeg`, `9.json`) estão na pasta do dono e entram selados, como manda a 0145. Na revisão da 0146 o dono pediu duas coisas que valem aqui desde a primeira versão: a arte montada em detalhe, em camadas, com animação; e o texto em inglês longe da borda direita do pergaminho.

## Decisão
1. **O ponto de memória** fica no calçamento da St Clair Ave W bem em frente à entrada do Loblaws, onde o dono parou e escolheu (3963 m E, 3502 m N), raio 4 m. A primeira versão ficava 20 m a leste, a meio caminho da estação, e o dono não conseguiu vê-la. Não há objeto novo na rua: o Loblaws e a estação já existem (0085). `memories.js` usa o `at` da 0146.
2. **Álbum:** número 9, o próximo livre (1 a 8 usados; 15 é a demo).
3. **Arte, montada como a da 0146:** `tools/art/build_market_postcard.py` parte do cartão do dono (`9.jpeg`) e grava a cena inteira sem as palavras (`market-scene`: pergaminho, selo e ramo ficam; o texto, a etiqueta, o divisor e os ramos da etiqueta saem e o jogo os desenha), o casal na moldura oval ornamentada (`market-illustration`) e as camadas que se mexem: `lampl`, `lampm` e `lampr` (as três luminárias balançam, cada uma presa pelo seu fio), `tassel` (a borla da flor do cabelo), `frost` (o frio que sobe do pote de sorvete no carrinho), `glow` (a luz das luminárias e o rubor, mistura *screen*) e `blink` (os quatro olhos piscam). O teto atrás das luminárias é preenchido com a média do teto em volta, sem pegar o cabelo dele nem a moldura. A capa do álbum sai do mesmo desenho. O texto do cartão não é copiado: é do jogo, em inglês, português e coreano, vindo do `9.json`. Tudo selado com `npm run memories -- lock` (10 arquivos novos e o de textos).
4. **Margem do texto:** o texto começa no meio do pergaminho (43,9% da largura do cartão) e para em 90,6% (padding direito de 9,4cqw); o selo e o ramo do canto ficam livres, em inglês, português e coreano.
5. **Teste:** `?spawn=memory-market` põe a personagem 3 m ao sul do ponto, para o lado da rua, olhando para ele.
6. **Camadas no celular em pé:** a regra do café desenhava o recorte a 145% da altura, e as camadas junto; as do parque e do Loblaws ficavam a 100% só na imagem, então as camadas boiavam longe do casal. Agora as camadas dos dois cartões usam os mesmos 100% (`memory.css`, bloco da 0151). Isso corrige também o cartão da 0146 no celular.
7. **Deploy:** o título da lembrança é só o nome de um lugar ("Loblaws, St. Clair"), como "Churchill Park" na 0146: entra em `PLACE_TITLES` de `tools/check-pages-dist.mjs`. Os parágrafos continuam sendo procurados no site.

## Alternativas consideradas
- Âncora lat/lon: o `canWalk` a descartaria, pelo mesmo motivo da 0146 (setor do corredor ainda não montado).
- Ponto na entrada da estação ou a meio caminho: o dono pediu "ao lado da estação"; o meio da calçada fica perto dos dois.
- Uma única camada para as três luminárias: giraria em torno de um só ponto; cada uma tem o seu fio.

## Impactos e riscos
- 11 arquivos selados novos ou refeitos (~320 KB), baixados só depois do código de acesso; o cartão abre a cena e as camadas daquela lembrança.
- O coreano usava 14 letras que a fonte não tinha: o subconjunto da Gamja Flower (OFL) foi refeito com `tools/art/build_memory_font.py` (341 letras, 26 KB).
- Em telas estreitas o cartão mostra só o oval, encaixado, com as camadas por cima (`memory.css`, bloco da 0151).
- A pasta `assets/memory-uploads/` do dono precisa de `memory-texts.json` com a entrada `loblaws-market` e das imagens novas, para o servidor de desenvolvimento e para `lock` em outro computador.

## Validação
- Testes: `tests/loblaws-memory.test.js` (o ponto está no caminho mapeado, entre a porta e a estação, fora de prédios; a memória e as camadas; o spawn), `memories.test.js`, `memory-lock.test.js` (76 arquivos selados).
- Checagem do build de Pages (`tools/check-pages-dist.mjs`) com a chave: nenhum texto da lembrança fica em claro.
- No jogo (desktop e celular): cartão aberto em inglês, português e coreano, com o texto dentro da margem.
