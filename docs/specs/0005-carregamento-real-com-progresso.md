# 0005 · Carregamento real com progresso, pré-compilação e cache

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** performance, assets, ui, render, build-tooling
- **Depende de:** 0001 (itens 8, 10, 17, 18, 19), 0004 (etapas 2 a 4: vegetação e sombra única; custo de triângulos e do mapa de sombra 2048²)
- **Afeta:** `src/main.js`, `src/scene-manager.js`, `src/character.js`, `src/approved-character/avatar.js`, `src/environment-assets.js`, `src/map-loader.js`, `src/high-park-streaming.js` (nova função de preparo), `src/world-streaming.js`, `index.html` e CSS da tela de transição, `vite.config.js`, `docs/WORLD_STREAMING.md`; 0001 (item 8, "nova tentativa após 2,5 s" e loading por etapas) e 0004 (custo declarado "não medido")
- **Specs lidas antes de começar:** 0001, 0002, 0003, 0004

## Contexto
O PR #15 (spec 0004) deixou o jogo mais pesado (1,7 milhão de triângulos e 163 chamadas de desenho dentro do High Park ampliado, mapa de sombra 2048², cópias extras de folhas no perfil High). O usuário pediu um carregamento que continue viável conforme o jogo cresce, com progresso **real** (bytes ou itens medidos, não animação), e que nada fique "piscando" ou aparecendo de repente depois que a tela de loading some.

## Diagnóstico (medido em 2026-12-09, `main` em `ca285ff`, `?park=expanded&review=1`, dev server local, perfil High, Chrome do app)
Tamanhos em `public/`: 12,3 MB no total, 31 arquivos.

| Arquivo | Bytes | Observação |
| --- | ---: | --- |
| `characters/character_deformacao.glb` | 9.710.896 | 79% do total; **baixa em segundo plano desde o início da página, fora da tela de loading** |
| `north-entrance/north-gate.glb` | 771.508 | portão da entrada |
| `data/high-park-expanded.osm.json` | 760.321 | OSM |
| `data/high-park-terrain.json` | 216.549 | HRDEM |
| 12 texturas PBR (JPG) | ~0,85 MB | grama, pedra, asfalto, calçada |
| 14 GLBs de árvores (maple, oak, sakura; high/balanced/low) | ~1,1 MB | ~50–110 KB cada |

Causas de pop-in e de espera sem informação encontradas:
1. **Avatar:** `createCharacter` dispara o download de 9,7 MB sem ninguém aguardar `avatar.ready`. A personagem procedural aparece primeiro e **troca de repente** pela aprovada quando o GLB chega e é preparado.
2. **Barra de progresso inexistente:** a tela mostra só uma etapa de texto e "954 KiB de dados recebidos" (apenas os dois JSON). A etapa "Terreno e navegação" cobre a construção síncrona do mundo e o preparo da chegada e durou ~5 s sem nenhuma informação.
3. **Preparo da chegada pequeno demais:** `primeArrival` só aguarda setores a menos de 38–44 m. O resto do que a câmera enxerga (edifícios até 140 m, floresta até 154 m) é montado **depois** que a tela some. Medido: 4 setores ativos quando a tela apareceu, 12 quando sumiu; 1 pop-in visível registrado (`visiblePopInCount`); arte de baixa resolução das sakuras (`sakura-*-low.glb`) só foi requisitada depois da liberação.
4. **Shaders e GPU:** nenhuma pré-compilação (`compileAsync`) nem primeira passada de render com sombra antes da liberação; o primeiro frame com mapa de sombra 2048² e programas dos edifícios, folhas e grama compila e envia texturas/buffers com o jogador já na tela.
5. **Segunda região só começa a baixar no portão:** os 2,6 MB do parque (dados, GLBs e texturas) só são pedidos quando o jogador aperta E no portão, mesmo que ele tenha passado minutos em Toronto sem fazer nada.
6. **Sem cache entre visitas confiável:** o snapshot do parque padrão usa `cache:'no-store'`; os demais arquivos de `public/` não têm hash no nome e dependem da heurística do HTTP cache do host (Pages manda `max-age` curto). Não há como saber o tamanho total esperado antes de baixar.
7. **Erros:** falha do avatar vira só `console.warn`; falha de rede no parque mostra uma mensagem genérica sem dizer o que falhou nem permitir retomar.

## Decisão
1. **Manifesto de assets gerado no build, embutido no JS** (sem arquivo novo em `public/` nem em `dist/`): `vite.config.js` calcula, para cada arquivo de `public/`, `{bytes, v}` (v = 10 primeiros hex do SHA-1) e injeta como constante (`define`). Usos: **total esperado de bytes antes de baixar** (progresso real) e **versão na chave de cache**. O verificador `tools/check-pages-dist.mjs` segue valendo sem mudanças.
2. **`src/asset-fetch.js` (único ponto de download de assets e dados):**
   - lê em *stream* e reporta bytes (decodificados, mesma unidade do manifesto) a cada bloco;
   - cache entre visitas pela **Cache Storage API** com chave `url?v=<hash>` (imutável: mudou o arquivo, mudou a chave; entradas fora do manifesto atual são podadas). Sem service worker. Se `caches` não existir (contexto inseguro, modo privado) ou falhar, cai para `fetch` comum e o cache HTTP do navegador;
   - **retry**: até 3 tentativas com espera crescente (0,6 s, 1,8 s), cancelando tentativa **parada** (sem bytes por 15 s); confere o tamanho final com o manifesto (arquivo incompleto vira erro e nova tentativa); erro final é `AssetLoadError` com o caminho, o HTTP status e uma mensagem em português;
   - deduplica downloads em andamento (o mesmo arquivo pedido por duas partes baixa uma vez).
3. **`src/loading-progress.js` (lógica pura, testável):** fases nomeadas com peso (`Baixando`, `Montando o mundo`, `Preparando a chegada`, `Compilando gráficos`, `Primeiro quadro`), unidades medidas por fase (bytes ou itens), fração global **monotônica**, bytes feitos/total, velocidade suavizada e tempo restante (só depois de 2 s de dados) e um sinalizador de conexão lenta. A fração nunca anda para trás quando um total cresce.
4. **Tela de loading real:** barra `role="progressbar"` com percentual, fase atual, "x,y de z,w MiB", tempo restante e, em conexão lenta (API `connection` ou velocidade medida), um aviso de que a primeira visita baixa mais e as seguintes usam o cache. A tela já nasce visível no HTML (o primeiro quadro pintado é o loading, não um fundo vazio).
5. **Pré-carregar tudo o que o jogador vê antes de liberar:**
   - **Boot (Toronto):** baixa o avatar aprovado **dentro da tela de loading** e aguarda `avatar.ready` (some a troca procedural→GLB). Se o download falhar depois dos retries, a tela oferece *Tentar novamente* e *Continuar com a personagem simples* (decisão explícita do jogador).
   - **Parque:** os arquivos da região (dados, GLBs do conjunto da entrada e do bairro de sakuras, texturas, mapas do café, filtrados pelo perfil de qualidade) são pedidos em lote com progresso agregado; depois, o preparo da chegada passa a aguardar **todos os setores que o streaming consideraria "desejados" na posição de chegada** (`near ≤ loadRadius`, mesmo critério de `update`), não só os de 38–44 m, com contagem de setores como progresso e até 2 novas tentativas por setor que falhar.
   - **Pré-compilação e primeira passada:** com o mundo ativo e a tela ainda opaca, `renderer.compileAsync(scene, camera)` (quando existir) e 4 renders com a câmera apontada para N/L/S/O a partir da chegada, com sombra, para compilar programas, alocar o mapa de sombra e enviar buffers/texturas à GPU. Só então a tela some.
   - **Prefetch em segundo plano:** enquanto o jogador está em Toronto, os arquivos do parque são baixados para o cache em ociosidade (sem bloquear, 1 download por vez), exceto com `saveData` ou conexão ≤ 3G; se ele chegar ao portão antes de terminar, o loading mostra o restante com progresso real (downloads em andamento são compartilhados). Sem custo de memória (só bytes no cache).
6. **Sem fade de setores nesta spec.** Setores que entram **durante a caminhada** continuam sendo previstos (2 s de movimento + 26 m na direção da câmera, spec 0001 item 8) e a névoa cobre o limite de 140–154 m; o contador `visiblePopInCount` é mantido e medido. Um fade por setor exige material próprio por lote (os lotes de edifícios compartilham programa de shader) e fica como proposta futura se a medição mostrar pop-in real durante a caminhada.

## Alternativas consideradas
- **Service worker com precache:** cache mais forte e offline, mas ciclo de vida de atualização arriscado no GitHub Pages (versões antigas presas) e o escopo do prompt pede evitar se não for necessário. Cache Storage + chave versionada entrega o ganho entre visitas sem SW.
- **Hash no nome do arquivo (renomear assets no build):** exigiria mexer em `public/`, em `check-pages-dist.mjs` e em todos os caminhos; a versão na chave de cache dá o mesmo efeito sem mudar nomes.
- **`manifest.json` de assets como arquivo servido:** vira arquivo novo em `dist/` barrado pelo verificador e pode dessincronizar do build. Embutido no JS nunca dessincroniza.
- **Barra "por tempo" ou por estágios fixos:** é a animação falsa que o usuário não quer.
- **Esperar o mundo inteiro (HRDEM completo) antes de liberar:** o mapa ampliado tem centenas de setores; o limite natural já definido pelo streaming (`loadRadius`) é o que o jogador pode ver na chegada.
- **Baixar os 9,7 MB do avatar em segundo plano e trocar depois:** é o pop-in atual. Reduzir o GLB (decimar, KTX2, Meshopt) mudaria a personagem aprovada "byte a byte" (0001, item 10) e fica fora do escopo; o custo é pago uma vez graças ao cache.
- **Fade de montagem por setor agora:** ver item 6 da decisão.

## Impactos e riscos
- **Tempo até o primeiro jogo aumenta** na primeira visita (agora espera avatar + entorno + compilação) e diminui nas seguintes (cache). A barra mostra o motivo; mobile e 3G recebem aviso. **Não foi possível medir em celular físico nem em rede móvel real** (só em localhost com limitação de banda simulada).
- **Memória:** o preparo da chegada monta mais setores antes de liberar; esses setores seriam montados logo depois de qualquer forma (mesmo `loadRadius`), então o pico de memória não sobe, só chega antes. Cache Storage guarda ~12 MB em disco do navegador, não em RAM.
- **Cache Storage indisponível** ou com cota cheia: degrada para `fetch` simples, sem erro visível.
- **Versão na URL (`?v=`)** muda a URL de assets de `public/`; Review Export e testes que leem arquivos do disco não são afetados. `assetUrl` continua sendo o caminho base.
- **Compatibilidade de contrato:** `SceneManager.onProgress(stage,bytes)` e os testes de `scenes.test.js` continuam válidos; o progresso novo é aditivo (`progress` opcional).
- **0001, item 8:** o streaming em jogo não muda; só a condição de liberação do primeiro quadro.
- **Falha de setor no preparo:** depois de 2 novas tentativas o jogo libera e deixa o streaming normal tentar de novo (2,5 s), como antes; o contador `failures` fica visível no diagnóstico.

## Resultado
Implementada em `feat/real-loading` (a partir de `origin/main`, que já contém o PR #15). Documentação: [docs/LOADING.md](../LOADING.md).

**O que mudou**
- `tools/asset-manifest.mjs` + `vite.config.js` (`define`): tamanho e versão de cada arquivo de `public/` embutidos no bundle; **nenhum arquivo novo em `public/` ou `dist/`** (`check-pages-dist` passa sem alteração).
- `src/asset-fetch.js` (stream com bytes reais, Cache Storage com chave versionada, retry, detecção de download parado, conferência de tamanho, deduplicação, `AssetLoadError`), `src/loading-progress.js` (fases, fração monotônica, velocidade, tempo restante, conexão lenta), `src/preload-plan.js` e `src/preload.js` (plano por região, download agregado, prefetch em segundo plano).
- `environment-assets.js`, `map-loader.js` e `approved-character/avatar.js` baixam por `asset-fetch` (o `cache:'no-store'` do snapshot padrão saiu). `character.js` ganhou `loadError` e `retryApproved()`.
- `SceneManager`: fases `download → build → arrival → compile → frame` e hooks `prepareDownloads`, `warmup`, `yieldToPaint`; falha de download deixa a cena atual intacta.
- `highParkStreaming.primeSurroundings` (todos os setores com `distância ≤ loadRadius` na chegada, 2 novas tentativas) e `WorldStreaming.precompile` (compilação paralela de cada setor **antes** de montá-lo; os resultados de `load` agora expõem `root`).
- `main.js`: tela de loading com barra `role="progressbar"`, percentual, fase, "x de y MiB", tempo restante, aviso de conexão lenta, erro com *Tentar novamente* / *Voltar* / *Continuar com a personagem simples*; avatar aguardado antes de Toronto; `compileAsync` + 4 renders (N/L/S/O) antes de liberar; prefetch do parque em ociosidade. Simuladores só no dev: `?throttle`, `?fail`, `?flaky`, `?precompile=off`, `window.inspectLoading()`.

**Verificado** (Chrome do app, dev server local, perfil High, `?park=expanded&review=1`, desktop; o painel reportava `effectiveType: 3g`, mas os downloads eram em localhost)
- `node --test tests/*.test.js`: **181 testes passam** (154 + 27 novos: progresso, cache, retry, plano de preload, fases do `SceneManager`, retries do streaming, `precompile`, avatar). `npm run check:importer` passa. `PAGES_BASE_PATH=/toronto-live/ npm run build && node tools/check-pages-dist.mjs` passa; o build de produção foi aberto em `vite preview` com a base `/toronto-live/` (chaves de cache `/toronto-live/…?v=…`, transição completa para o High Park, simuladores ausentes do bundle).
- **Progresso real:** primeira visita com `?throttle=800` e cache limpo: "1,7 MiB de 9,3 MiB · cerca de 30 s", 8% → 100% acompanhando bytes; erro injetado (`?fail=north-gate`, `?fail=character_deformacao`) mostra o arquivo, o status HTTP e os botões; *Voltar* devolve o jogador a Toronto com aviso, *Continuar com a personagem simples* libera o jogo.
- **Entrada no High Park com cache quente** (27 arquivos, 3,6 MB, já pré-baixados em ociosidade em ~1,5 s): download 0,01 s; montagem do mundo ~3,0–3,6 s (`buildWorld` síncrono, ~2,6 s); preparo dos arredores 0,4–1,5 s para 12 trechos; compilação 0,3–0,45 s (5 → 44 programas); 4 renders 0,15 s; total ~4,3–6 s. **Antes:** ~7,5 s sem nenhuma informação, 4 setores prontos ao liberar, 1 pop-in visível registrado.
- **Depois de liberar:** parado 4 s, 0 setores novos e 0 em carga. Andando 14 s para o norte, 12 → 16 setores, `visiblePopInCount` 0, `lateActivationCount` 0.
- **Pré-compilação por setor, comparação A/B** (mesma caminhada de 14–16 s, `?precompile=off` vs. padrão): sem ela, travadas de **1068 ms, 1001 ms e 78 ms** quando o bairro de sakuras entra (programas `Bark sakura` e `LeafCards sakura`); com ela, **nenhum quadro acima de 60 ms** (máximo 44 ms).

**Não medido / fora do escopo**
- **FPS e carga em celular físico** (Safari iOS, Chrome Android): não medidos. A rede foi simulada só no navegador (`?throttle`), não numa rede móvel real; o tempo de decodificação do avatar (GLB de 9,3 MiB) em aparelho fraco é desconhecido.
- O carregamento **não reduz** o custo de render (1,84 M de triângulos e 163 chamadas de desenho no High Park, como antes); só move o custo para antes do jogo e evita travadas.
- A etapa "Montando o mundo" é síncrona (`buildWorld`): a barra fica parada ~2,6 s nesse trecho (o brilho animado pelo compositor continua). Dividir `buildWorld` em passos que cedem o quadro fica como proposta futura, junto com fade de setores durante a caminhada (decisão, item 6).
- Perfil Low só por teste e leitura de código; o aviso de conexão lenta foi coberto por teste unitário (o painel mostrava `3g` mas o texto não foi inspecionado visualmente na etapa de download).
- Não foi testado em Safari (a Cache Storage e `compileAsync` têm fallback, mas sem verificação real) nem em modo privado.

## Notas posteriores
*(append-only)*
- 2026-12-09 · [0014](0014-personagem-sem-serrilhado-nas-costuras.md): depois de decodificar o avatar, um worker limpa o atlas (~0,5 s fora da thread principal) antes de a personagem ficar pronta.
- 2026-12-22 · [0108](0108-tela-de-carregamento-animada.md): o visual da tela passa a ser a cena de Toronto animada. O progresso continua real (streetcar e sol seguem só a fração); os loops de ambiente não representam progresso.
- 2026-12-22 · [0108](0108-tela-de-carregamento-animada.md) rev. 2: a cena vetorial da rev. 1 (sol e streetcar sobre a barra) foi substituída pela foto da rua ao pôr do sol em duas camadas; o streetcar escala conforme a fração real e o clareamento também segue a fração. A regra de progresso medido continua a mesma.

## Notas posteriores · 0103

A spec [0103](0103-mochila-da-personagem-feminina.md) acrescenta a mochila ao carregamento e ao tronco da mulher, preservando o GLB original e o avatar compartilhado entre seleção e jogo.

## Notas posteriores · 0116

A [spec 0116](0116-personagem-sentado-no-tim-hortons.md) substitui a figura procedural ambiental junto ao Tim Hortons pelo personagem sentado fornecido pelo dono e pertences autorais, carregados e descartados com o setor da Broadway.
