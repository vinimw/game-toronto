# 0135 · Código de acesso no site publicado

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-24
- **Área:** ui, build-tooling
- **Depende de:** 0126 (visual da tela da jornada, `src/journey/journey.css`)
- **Afeta:** 0065, 0126, 0128, `src/boot.js`, `vite.config.js`, `.github/workflows/deploy.yml`, `docs/GITHUB_PAGES.md`
- **Specs lidas antes de começar:** README, INDEX, 0065, 0126, 0128; código: `src/boot.js`, `vite.config.js`, `.github/workflows/deploy.yml`, `docs/GITHUB_PAGES.md`

## Contexto
O dono pediu uma trava no site publicado: antes de abrir o jogo, pedir um código definido na configuração do GitHub, e só entrar com ele.

## Decisão
1. **Segredo do GitHub Actions `GAME_ACCESS_CODE`, lido só no build.** O GitHub Pages é estático, não tem variável de ambiente em execução.
2. **Só um verificador vai ao bundle.** O build grava um verificador PBKDF2-SHA-256 (600 mil iterações), nunca o código. O sal é fixo, para que o mesmo código gere o mesmo verificador entre deploys.
3. **Tela antes de tudo.** `src/access-code.js` (derivação, regra do build, lembrança no navegador) e `src/access-gate.js` (tela em inglês, com o visual da tela da jornada, 0126). `src/boot.js` pede o código antes de qualquer outra coisa, inclusive em links diretos (`?spawn=`, `?character=`), e só depois importa o jogo.
4. **Texto normalizado.** Maiúsculas e espaços nas pontas não contam, pensando no teclado do celular.
5. **Lembrança no navegador.** O verificador fica em `localStorage` (`toronto-live-access`): pede uma vez por navegador; trocar o código faz todos pedirem de novo; sem armazenamento disponível, pede a cada visita.
6. **Falha fechada no deploy.** `deploy.yml` define `ACCESS_CODE_REQUIRED=1`: sem o secret, o build falha e o site anterior continua no ar, em vez de publicar aberto. Build local sem o secret e `npm run dev` não têm tela.

## Alternativas consideradas
- Código em texto no repositório ou em variável `VITE_`: ficaria visível no bundle e no repositório.
- Login com servidor, Firebase Auth ou outra hospedagem com proteção real: mais trabalho, e sai do GitHub Pages.
- Criptografar o conteúdo com o código: protegeria de fato as memórias, mas exige reenviar as imagens e tirar os textos do repositório. Fica para decisão do dono.

## Impactos e riscos
- É uma barreira no navegador: quem tiver conhecimento técnico pode contorná-la.
- Não protege o que já é público por outro caminho: código-fonte e textos das memórias (`src/memory-texts.js`) no repositório público; imagens no endereço de `MEMORY_ART_BASE`; versões antigas das imagens de cama e varanda no histórico do git.
- O verificador é público, então código curto pode ser descoberto por força bruta. Usar frase longa.
- O secret precisa existir antes do merge; sem ele, o deploy da `main` falha (de propósito).
- Links de teste (`?spawn=`, `?character=` e afins, 0065, 0118, 0128) passam a pedir o código antes; o link direto de 0126 (`?character=`, `?select=0`) também.
- Não há tela em `npm run dev` nem em build local sem o secret.

## Resultado
- **Arquivos:** novos `src/access-code.js`, `src/access-gate.js`, `tests/access-code.test.js` (3 testes). Alterados `src/boot.js`, `vite.config.js`, `.github/workflows/deploy.yml`, `docs/GITHUB_PAGES.md` (seção "Código de acesso").
- **Verificado**: `npm test` com 803 testes JS e 17 Python passando; build sem o secret e com `ACCESS_CODE_REQUIRED=1` falha com mensagem clara; o código não aparece em `dist/`; `check-pages-dist` passa. No Chromium, contra o build em subdiretório: link direto pede o código; só os arquivos da tela de carregamento e do código são baixados antes; código errado é recusado; o certo entra (cerca de 0,2 s); recarregar não pede de novo; verificador antigo pede de novo. Visto em 1280×720 e iPhone 13 emulado.
- **Ficou de fora:** deploy real no GitHub Pages e aparelho físico.
- **Antes do merge:** criar o secret `GAME_ACCESS_CODE`.

## Notas posteriores
*(append-only)* Links para specs futuras que afetam ou substituem esta.
- Nenhuma até agora.
- 2026-12-25, [0145](0145-lembrancas-criptografadas.md): o código também abre a chave das lembranças; o navegador guarda `{verifier, lock, memoryKey}` e novas chaves pedem o código de novo.
