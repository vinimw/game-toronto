# 0128 · Memória da varanda em postcard, em três idiomas, com a ilustração em movimento

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-23
- **Área:** memorias, ui, assets
- **Depende de:** 0123 (postcard da cama), 0125 (álbum), 0118 (pontos de memória da casa)
- **Afeta:** `src/memories.js`, `src/memory-texts.js`, `src/memory-ui.js`, `src/memory.css`, `tools/art/build_balcony_postcard.py`, `tools/art/memory-font-letters.txt`, `tools/check-pages-dist.mjs`, `public/assets/memories/`, `tests/memories.test.js`, `tests/parkwood-home.test.js`, `tools/art/build_kitchen_postcard.py`, `src/main.js`, `src/spawn-link.js`, `src/home/home-layout.js`, `src/home/home-scene.js`, `tools/art/build_coffee_postcard.py`, `tools/art/postcard_layers.py`, `tools/art/build_delivery_postcard.py`, `src/home/home-actions.js`, `tools/art/build_bathtub_postcard.py`, `src/memory-art.js`, `tools/art/build_memory_postcard.py`, `tools/art/build_memory_album.py`, `tools/review/memory-covers.mjs`, `docs/art/asset-licenses.md`, `tools/memory-art.mjs`, `vite.config.js`, `.gitignore`
- **Specs lidas antes de começar:** 0123, 0125, 0118

## Contexto
O dono entregou a segunda memória escrita por ele (`assets/memories/2.png` e `2.json`, textos em português, inglês e coreano, cartão normal). Ela fica no ponto da varanda. Pediu que a ilustração ganhasse vida: piscar os olhos e mexer o braço, ou, se não desse, mexer o céu.

## Decisão
- **Mesmo postcard da cama.** Papel, selo, folhas e fontes são os de 0123; só a ilustração do casal é nova, cortada por `tools/art/build_balcony_postcard.py` a partir do PNG do dono. Os textos entram em `memory-texts.js` (português sem mudanças, como o dono escreveu), e o coreano passou pelo `build_memory_font.py`.
- **A ilustração é desenho**, então ela se mexe em camadas do mesmo tamanho, empilhadas sobre a imagem:
  - o braço da personagem, recortado e pintado para fora da imagem base (o fundo borrado da cidade foi refeito atrás), balança de 1 a 3 graus em volta do ombro, em 5,5 s;
  - os dois piscam juntos a cada 6,3 s, e de vez em quando duas vezes (pálpebras fechadas desenhadas com a cor da pele de cada rosto);
  - uma luz quente respira sobre a luminária de vela e o abajur.
- **Só com movimento permitido.** Com "reduzir movimento" ligado no sistema, a imagem fica parada. Nada move a cena 3D; são 4 imagens (cerca de 140 KB) baixadas só ao abrir a memória.
- **Número no álbum.** O cartão do dono diz "Memória 02", então a varanda passou a ser o bloco 02 e a banheira o 03 (que ainda tem texto provisório). Quem já tinha a varanda desbloqueada a mantém, pois o salvamento guarda o id, não o número.
- **Capa do álbum** da varanda vem da mesma ilustração.
- **Link de teste:** `?spawn=home-balcony`.

## Alternativas consideradas
- Animar só o céu: a janela é bem pequena no desenho e não é o que o dono pediu primeiro.
- Vídeo ou GIF da ilustração: mais pesado e sem pausa para "reduzir movimento".
- Redesenhar o casal em SVG ou 3D: foge da arte aprovada.
- Manter a varanda como bloco 03: o cartão diria 02 e o álbum, 03.

## Impactos e riscos
- O braço balança sobre uma imagem de fundo com o braço apagado por preenchimento; em telas muito grandes a emenda perto do ombro pode aparecer se o balanço crescer. Por isso o ângulo é pequeno.
- No celular em pé a imagem usa `object-fit: contain`, e o ponto de giro do braço é dado em porcentagem da caixa: pode errar alguns pixels, sem efeito visível.
- O coreano e o inglês foram escritos pelo dono em `2.json`; não foram revisados por falante nativo.

## Resultado
- Criados: `tools/art/build_balcony_postcard.py`, `public/assets/memories/balcony-{illustration,arm,glow,blink}.webp`, `docs/references/memories/varanda-postcard-aprovado.webp`. Alterados: os arquivos em **Afeta** e a capa `album/home-balcony.webp`.
- **Verificado:** testes do jogo passam, com build e `check-pages-dist`. No Chromium, computador (1280 × 800) e celular em pé (390 × 780), nos três idiomas: layout igual ao da cama; quadro do piscar e do braço levantado conferidos.
- **De fora:** celular real; som (a entrada reutiliza o do cartão normal); FPS.

## Notas posteriores
*(append-only)*

### Revisão 2 (2026-12-23): memória 03, a cozinha
O dono aprovou a varanda e pediu que as memórias da casa entrem nesta mesma PR, uma a uma, com a animação de cada uma aprovada por ele.

- **Como abre.** Não há ponto no mapa. Ao terminar de cozinhar qualquer prato no fogão (5 s), o cartão abre com a entrada normal; o aviso de que o prato está na mesa aparece ao fechar. Usa o `trigger` de `progression.js` (`home:stove`), então abre só na primeira vez; depois, pelo álbum. Café e entregas não abrem. Se houver um painel aberto, o cartão espera.
- **Animação.** Coração de massa pulsa com uma luz em volta e as bochechas coram; braço, mão e rolo giram juntos até 1,5 grau em volta do ombro; farinha sobe da tigela, vapor sobe do prato, manjericão e planta da prateleira balançam. **Ninguém pisca**: os dois já riem de olhos fechados. A borda gasta do oval fica parada por cima. Com "reduzir movimento", tudo para e farinha e vapor somem.
- **Títulos e textos longos.** `long:true` mantém o título em uma linha, como no cartão do dono, e aproxima os parágrafos. As outras memórias não mudam.
- **Números no álbum.** Cozinha 03, banheira (provisória) 04 e, como o 04 era do parque, `memory-001` passou a 05. O salvamento guarda o id, então ninguém perde memória.
- **Link de teste:** `?spawn=home-kitchen` começa ao lado do fogão.
- **Alternativas:** abrir ao escolher o prato (cortaria o preparo) ou ao comer (o dono pediu no preparo); desenhar olhos abertos para piscar (mudaria a arte aprovada).
- **Verificado no Chromium** (1280 × 800 e 390 × 780, três idiomas): cozinhar, abrir, trocar idioma, álbum, reabrir, aviso ao fechar e movimento reduzido.
- **Pendente:** as sílabas novas do coreano na fonte manuscrita (`build_memory_font.py`); até lá elas usam a letra do aparelho e o teste da fonte falha. O dono ainda decide onde a arte fica hospedada; nada desta revisão foi enviado ao GitHub.

### Revisão 3 (2026-12-24): memória 04, o café
- **Como abre.** Igual à cozinha, com o `trigger` da cafeteira (`home:coffee-machine`): o cartão abre quando o primeiro café fica pronto (4 s). Pratos e entregas não a abrem.
- **Animação.** As xícaras sobem a partir dos cotovelos e se tocam; o coração de vapor some um pouco, volta no toque e bate duas vezes; os dois piscam; sai vapor das xícaras e do bule; a luz da janela respira; flores e plantas balançam. Com "reduzir movimento", fica a arte parada, com o coração.
- **Números no álbum.** Café 04; a banheira (provisória) foi para 06, e `memory-001` ficou no 05 da revisão 2, para não mudar de novo.
- **Link de teste:** `?spawn=home-coffee` começa ao lado da cafeteira.
- **Código da arte:** o que a cozinha e o café têm em comum foi para `tools/art/postcard_layers.py`; as imagens da cozinha saem idênticas.
- **Alternativas:** abrir ao beber o café (o dono pediu no preparo); só animar o vapor (as xícaras se tocando são o gesto do desenho).
- **Verificado no Chromium** (1280 × 800 e 390 × 780, três idiomas): preparar, abrir, trocar idioma, álbum, reabrir, segundo café sem reabrir e movimento reduzido.
- **Pendente:** o mesmo da revisão 2 (fonte coreana e onde hospedar a arte).

### Revisão 4 (2026-12-24): memória 05, a entrega na porta
- **Como abre.** Ao pegar o pedido do Uber Eats na porta de casa, na primeira vez. Pegar o pedido virou uma interação própria (`home:front-door-order`): a chegada do pedido, os pratos e o café não a abrem.
- **Animação.** A batatinha vai duas vezes até a boca e os três risquinhos saltam ("no flagra"); a sacola balança na mão, com vapor; os dois piscam; as luminárias respiram; as plantas balançam. Com "reduzir movimento", fica a arte parada.
- **Título muito longo.** Com mais de 30 letras de largura (o coreano conta em dobro), o título diminui para caber em uma linha, sem cobrir o selo, e o texto fica um pouco menor. Hoje só acontece nesta memória, em inglês e coreano.
- **Números no álbum.** Entrega 05; `memory-001` foi para o 07, porque a banheira já estava no 06.
- **Link de teste:** `?spawn=home-delivery` começa ao lado da mesa, onde se faz o pedido; depois é só ir até a porta.
- **Alternativas:** começar o link na porta (seria preciso ir até a mesa e voltar); abrir quando o pedido chega (o dono pediu ao pegar).
- **Verificado no Chromium** (1280 × 800, 390 × 780 e 844 × 390, três idiomas): pedir, esperar, pegar na porta, abrir, trocar idioma, álbum, reabrir e movimento reduzido.
- **Pendente:** o mesmo da revisão 2 (fonte coreana e onde hospedar a arte).

### Revisão 5 (2026-12-24): memória 06, o banho
Última memória da casa. A cena é no banheiro, então ela entra no ponto da banheira, no lugar do texto provisório; o id `home-bathtub` é o mesmo, e quem já a tinha continua com ela.
- **Como abre.** Pela ação ao lado da banheira, como a cama e a varanda.
- **Animação.** A florzinha e os brilhos flutuam dela até o nariz dele; os três risquinhos saltam e o joinha sobe duas vezes; os dois piscam; sai vapor do chuveiro; a luminária respira; a planta e a toalha balançam. Com "reduzir movimento", fica a arte parada.
- **Textos longos.** `long:'extra'` usa o tamanho menor da revisão 4 mesmo com título curto.
- **Números no álbum.** Banho 06; nada mais muda.
- **Link de teste:** `?spawn=home-bathtub`.
- **Verificado no Chromium** (1280 × 800, 390 × 780 e 844 × 390, três idiomas): abrir, trocar idioma, álbum, reabrir e movimento reduzido.

### Revisão 6 (2026-12-24): as imagens das memórias 03 a 06 ficam fora do repositório
O dono vai hospedar as imagens em outro lugar. Elas não entram no git; `.gitignore` as recusa.
- **Arquivos.** 42 imagens (`HOSTED_FILES` em `src/memory-art.js`): as camadas e a capa de cada memória. Ficam só em `assets/memory-uploads/`, na pasta principal do projeto, ignorada pelo git, com `memories/` e `memories/album/`. As referências em `docs/references/memories/` dessas quatro não são mais geradas.
- **Local.** O servidor de desenvolvimento lê essa pasta (`tools/memory-art.mjs`), também a partir de outros worktrees; `MEMORY_ART_DIR` aponta para outra.
- **Produção.** `MEMORY_ART_BASE`, em `src/memory-art.js`, recebe o endereço `https://` da pasta que contém `memories/`. Enquanto estiver vazio, `npm run build` e `check-pages-dist` falham: o site não é publicado com cartões sem imagem.
- **CORS não é necessário:** as imagens só aparecem em elementos `<img>`.
- **Alternativas:** variável de ambiente (exigiria configurar o GitHub Actions; o endereço é público de qualquer jeito, pois vai no site); um link por imagem (42 endereços para manter).
- **Textos** continuam em `src/memory-texts.js`.
- **Pendente do dono:** o endereço das imagens; aprovar as animações da entrega e do banho; permitir baixar a fonte coreana, cujo teste falha até lá.

### Revisão 7 (2026-12-24): nova arte da personagem, e cama e varanda também fora do repositório
O dono mudou a personagem feminina (cabelo preto e liso) nas seis imagens. Os textos não mudaram.
- **Recortes refeitos** com as mesmas animações. A composição é a mesma, então as formas valem; mudaram as pálpebras de varanda, café e banho e o corte das folhas, que estão num tom mais quente. A varanda passou a usar o piscar de `postcard_layers.py`, como as outras.
- **Cama e varanda** seguem a revisão 6: 7 imagens saíram de `public/` e entraram em `HOSTED_FILES`, que agora tem 49. As cópias de referência das duas também saíram. As versões antigas continuam no histórico do git.
- **Continuam no repositório:** papel, selo, desenhos, fontes, fundo do quarto, cabeçalho do álbum e a capa do High Park.
- **`build_memory_postcard.py`** exige o caminho da imagem da cama e recorta só o casal e a capa; com `--paper`, também as peças comuns.
- **Verificado no Chromium** (1280 × 800 e 390 × 780, três idiomas): cada memória aberta pela própria ação, os quadros das animações e o álbum com as seis capas. No computador, o botão Album da varanda fica um pouco abaixo da tela, como antes.

### Revisão 8 (2026-12-24): endereço das imagens
- **Endereço do dono:** `https://viniciusweber.com.br/toronto/`, com tudo em `memories/`. As próximas memórias usam o mesmo lugar.
- **Conferidas as 49 imagens:** HTTP 200, `image/webp` e conteúdo igual ao da pasta local.
- **Versão no endereço** (`?v=`, `MEMORY_ART_VERSION`): o servidor deixa o navegador guardar cada imagem por dez anos; sem mudar a versão, uma troca com o mesmo nome não apareceria para quem já a viu.

### Revisão 9 (2026-12-24): coreano completo na letra manuscrita
Com o ok do dono, a Gamja Flower (12,6 MB, 11 172 sílabas) foi baixada só para gerar o recorte: 292 letras, as que os textos usam. Sem as instruções de ajuste de pixel (`--no-hinting`), o arquivo publicado tem cerca de 24 KB, menos que o anterior, e o desenho das letras é o mesmo. O original não entra no repositório. Fecha a pendência da fonte das revisões 2 a 6.

- 2026-12-24, [0135](0135-codigo-de-acesso.md): os links de teste das memórias (`?spawn=home-*`) passam a pedir o código do site publicado antes de abrir o jogo.
- 2026-12-24 · [0142](0142-memoria-do-second-cup.md): memória 07 no Second Cup, com mais 9 imagens hospedadas pelo dono (58 no total).
- 2026-12-25, [0145](0145-lembrancas-criptografadas.md): as imagens saem do endereço do dono e passam a ser servidas seladas pelo próprio site; `MEMORY_ART_BASE` e `memoryArtUrl` deixam de existir.
