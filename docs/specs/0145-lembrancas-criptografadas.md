# 0145 · Lembranças criptografadas com o código de acesso

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-25
- **Área:** memorias, build-tooling, ui
- **Depende de:** 0135 (código de acesso), 0128 e 0142 (as imagens das lembranças), 0123 (idiomas)
- **Afeta:** 0123, 0128, 0135, 0142; `src/memory-texts.js`, `src/memory-art.js`, `src/memory-ui.js`, `src/memory-album.js`, `src/memories.js`, `src/access-code.js`, `src/access-gate.js`, `src/boot.js`, `src/home/home-scene.js`, `tools/memory-art.mjs`, `vite.config.js`, `.github/workflows/deploy.yml`, `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** README, INDEX, 0123, 0128, 0135, 0142

## Contexto
A trava da spec 0135 só barra quem abre o site. Quem lê o repositório público ainda vê os textos (`src/memory-texts.js`), as imagens pelo endereço do site do dono e versões antigas pelo histórico. O dono pediu para criptografar as lembranças.

## Decisão
1. **Selar tudo.** As 58 imagens e os textos (`memory-texts.json`, três idiomas) viram arquivos AES-256-GCM em `public/assets/memories/locked/`. É a única forma que entra no git e no site. O nome do arquivo entra como dado autenticado: um arquivo não passa por outro.
2. **A chave abre com o código.** `MEMORY_KEY` (secret, 32 bytes) é selada com uma chave derivada do código por PBKDF2 (a mesma conta da 0135, 600 mil iterações, 64 bytes: a primeira metade é o verificador público, a segunda nunca é publicada e sela a chave). O build grava só `{verifier, lock}`. Trocar o código não exige selar as lembranças de novo.
3. **No navegador** (`src/memory-vault.js`): antes de o jogo ler uma lembrança, `boot.js` abre os textos; as imagens são abertas quando aparecem (`data-memory-picture`, `showPictures`) e viram `blob:`. O navegador lembra a chave junto com o verificador, então um novo código ou uma nova chave pedem tudo de novo.
4. **Sem chave, "locked".** `memories.js` nasce com `LOCKED_TEXTS`; o texto real chega por `openMemoryTexts`. O código do jogo não tem mais nenhuma palavra das lembranças (`memory-texts.js` só diz os idiomas).
5. **Pasta do dono.** `assets/memory-uploads/` ganha `memory-texts.json` e `memory.key`. `npm run memories -- lock|unlock` sela e abre. O servidor de desenvolvimento serve os originais dessa pasta.
6. **O deploy falha fechado:** exige `GAME_ACCESS_CODE` e `MEMORY_KEY`; `check-pages-dist` confere que nada sai em claro (nenhum RIFF, nenhum texto nos bundles) e que a chave abre os selados.
7. **Fim do endereço do site do dono:** `MEMORY_ART_BASE`, `MEMORY_ART_VERSION` e `memoryArtUrl` saem; as imagens são servidas do próprio Pages, sem CORS.

## Alternativas consideradas
- Só a trava da 0135: deixa textos e imagens à vista do repositório.
- Criptografar apenas as imagens: os textos continuariam no código.
- Derivar a chave das lembranças direto do código: trocar o código obrigaria a selar tudo de novo.
- Login com servidor: sai do GitHub Pages.

## Impactos e riscos
- **Quem tem o código vê tudo, e a chave fica no navegador dele.** Isto protege o repositório e o site de quem não tem o código, não de quem tem.
- **Perder a `MEMORY_KEY` perde as lembranças seladas.** Os originais estão na pasta do dono; guarde a chave também fora do computador.
- **Histórico do git.** As imagens e os textos antigos continuam nos commits antigos. Limpar exige reescrever a história da `main` e invalida todas as branches abertas: ficou como decisão separada do dono (ver o resultado).
- **O endereço `viniciusweber.com.br/toronto/` continua com as imagens abertas** até o dono as remover de lá.
- As 7 lembranças somam 1,7 MB selados, baixados só depois do código; o álbum abre as capas, o cartão abre as camadas daquela lembrança.
- Os testes usam textos inventados onde não há chave; os que dependem dos reais são pulados.

## Resultado
- **Arquivos:** novos `src/memory-cipher.js`, `src/memory-vault.js`, `tools/memories.mjs`, `tests/memory-lock.test.js`, `tests/memory-words.js`, `docs/LEMBRANCAS-CRIPTOGRAFADAS.md`, `public/assets/memories/locked/` (59 arquivos). Alterados os da lista em **Afeta**, `tests/memories.test.js`, `tests/access-code.test.js`, `tests/english-only.test.js`, `tools/art/build_memory_font.py`, `.gitignore`, `package.json`.
- **Verificado:** testes de lembranças, acesso, inglês, casa, despedida e progressão passando, com a chave e sem ela. Build com o código: `check-pages-dist` passa, a chave não aparece em `dist/`, o build falha com uma chave que não abre os selados. No Chromium contra o build: nada selado é baixado antes do código; com o código, o álbum mostra as sete capas e os cartões da varanda e do Second Cup abrem com texto e camadas. O servidor de desenvolvimento mostra as mesmas lembranças a partir da pasta do dono.
- **Antes do merge:** criar o secret `MEMORY_KEY` com o conteúdo de `assets/memory-uploads/memory.key`.
- **Ficou de fora:** limpar o histórico do git e remover as imagens do site do dono.

## Notas posteriores
*(append-only)* Links para specs futuras que afetam ou substituem esta.

- 0243: [Nova jornada isolada e acervo local](0243-nova-jornada-isolada-e-acervo-local.md) completa entradas e imagens locais ausentes pelo fluxo normal com a chave existente, preserva arquivos personalizados e distingue conteúdo indisponível de progresso bloqueado; arquivos publicados continuam protegidos.
