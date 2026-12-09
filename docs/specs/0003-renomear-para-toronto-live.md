# 0003 · Renomear o projeto de "Game Love" para "Toronto Live"

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** processo, ui, memorias, build-tooling, assets
- **Depende de:** 0001 (itens 15, 18, 20), 0002
- **Afeta:** 0001 itens 15 (chave de `localStorage`), 18 (deploy/Pages), 20 (Review Export); skills em `.claude/` e `.agents/`; qualquer ZIP de revisão antigo usado como baseline
- **Specs lidas antes de começar:** 0001, 0002

## Contexto
O usuário decidiu que o nome do projeto passa a ser **"Toronto Live"** e que **nada deve ficar atrelado a "love"**. Pediu também revisar e atualizar o README. Havia 61 ocorrências reais do nome antigo (variações `Game Love`, `GAME LOVE`, `game-love`, `gameLove`), além de três corações usados como marca na interface. Algumas ocorrências são falsos positivos de busca (`manuaLOVErride`) e não mudam.

## Decisão
1. **Nome de exibição:** `Toronto Live`. **Slug técnico:** `toronto-live`. Identificadores JS: `torontoLive…`.
2. **O que é renomeado:** títulos e textos da interface, `package.json` e `package-lock.json`, nome do workflow de deploy, pipeline de revisão (`window.torontoLiveReview`, título das páginas, `toronto-live-review.zip`, prefixo padrão `/toronto-live/` do verificador de produção), descrições de skills, docs, diretórios temporários de exemplo e o nome do rig no script Blender arquivado.
3. **Marca visual sem coração:** o ♥ da marca e os ♡ do álbum e da missão concluída viram símbolos neutros. O texto fictício das memórias não muda.
4. **Progresso salvo (`localStorage`):** novas chaves com o prefixo `toronto-live-`. As chaves antigas (`game-love-progress-v1`, `game-love-memory-001`) são **apenas lidas, uma vez, para migrar** o progresso existente para a chave nova. Essas strings legadas ficam exclusivamente em `src/game-state.js` e nos testes de migração: é a única exceção a "nada de love", e existe para não apagar progresso de quem já jogou, inclusive no domínio do Pages.
5. **README reescrito pelo estado real do código**, não só trocando o nome (terreno HRDEM, streaming, regiões, zoo, controles atuais, painel de velocidade, parâmetros de URL, testes, deploy, Review Export, índice de docs e de specs).

## Não será renomeado (e por quê)
- **Repositório GitHub `game-toronto` e a URL do Pages:** renomear é uma ação externa que muda o link público; fica como decisão separada do usuário.
- **Menção ao diretório antigo `jobs/game-love-high-park` em `docs/REGION_SCENES.md`:** é o caminho real de uma pasta que existe com esse nome.
- **Specs 0001 e 0002:** são append-only; recebem uma nota posterior apontando para esta spec.
- **GLBs binários:** mantidos byte a byte (0001, item 10).
- **Pasta local antiga `game-love-high-park`:** fora do repositório.

## Alternativas consideradas
- **Descartar a migração do progresso:** elimina qualquer "love" do código, mas apaga o progresso salvo de quem jogou. O custo de manter a migração é pequeno e isolado em um arquivo.
- **Manter as chaves antigas de `localStorage`:** zero risco para o progresso, mas deixa o nome antigo permanente em runtime e viola o pedido.
- **Renomear também o repositório agora:** mudaria o link do Pages e o base path do build; adiado.
- **Buscar e substituir `love` de forma cega:** quebraria identificadores como `manualOverrideDelay`.

## Impactos e riscos
- **Review Export:** `tools/review/export.mjs` valida o título da página de revisão e chama `window.gameLoveReview`; o `review-page.js` o define. Os dois lados e `tools/review/index.html` precisam mudar juntos, senão o export falha.
- **Baselines antigos:** ZIPs `game-love-review-*.zip` continuam utilizáveis se o `--baseline` aceita qualquer caminho; será verificado nos testes de revisão.
- **Testes:** `tests/memories.test.js` e `tests/scenes.test.js` usam as chaves antigas e devem passar a cobrir migração e chave nova.
- **Deploy:** só muda o nome do workflow; o base path continua vindo do repositório.
- **Skills:** a descrição de `.claude/skills/*` e `.agents/skills/*` muda; os nomes das skills não.

## Resultado
- **Renomeado:** 61 ocorrências em 31 arquivos de texto, mais `game-state.js` e o teste de memórias (interface, `index.html`, `package.json`/`package-lock.json`, workflow, pipeline de revisão, skills, docs, script Blender arquivado). Sobraram `game-love` apenas nas exceções planejadas: `src/game-state.js` (leitura legada), `tests/` (migração) e `docs/REGION_SCENES.md` (caminho da pasta antiga).
- **Interface:** marca `TORONTO LIVE`, título `Toronto Live · <região>`, classe `brand-heart` → `brand-mark`, glifos ♥/♡ → ◆/✦. **As cores rosadas da paleta do HUD (`--hud-rose`, painel de velocidade etc.) não foram alteradas**: são a paleta geral, não uma marca de "love". Decisão reversível, se o usuário quiser outra paleta.
- **Migração:** `src/game-state.js` lê `toronto-live-progress-v1`, com fallback somente-leitura para `game-love-progress-v1` e `game-love-memory-001`. Novo teste cobre a migração e a precedência da chave nova.
- **README reescrito** pelo estado real: modos (`/`, `?park=expanded`, `?map=demo`), parâmetros de URL, controles atuais, o que funciona, limites, arquitetura, validação, publicação, índice de docs e de specs. Links relativos conferidos (nenhum quebrado).
- **Verificação:** `npm test` = 140 JS (139 anteriores + 1 novo) e 6 do importador, todos passando; `npm run build` e `tools/check-pages-dist.mjs` com `PAGES_BASE_PATH=/toronto-live/` passaram. No navegador (dev server): progresso salvo na chave antiga apareceu como 1/1 com missão concluída, a chave nova foi criada e a antiga ficou intacta; nenhum texto da página contém "love". O título servido por `tools/review/index.html` coincide com o esperado por `export.mjs`.
- **Não verificado:** `npm run review:export` completo (exige Chromium/Chrome e é demorado); ZIPs `game-love-review-*.zip` antigos como `--baseline` (a documentação aceita qualquer caminho, mas não foi executado); layout em celular real; rodar o deploy no GitHub Pages.
- **Fora desta spec:** renomear o repositório `game-toronto` e a pasta local antiga; remover ou não as chaves legadas no futuro (decisão do usuário).

## Notas posteriores
*(append-only)*
