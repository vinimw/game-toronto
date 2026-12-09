# 0012 · Arbustos Devongreen na entrada norte do High Park (piloto)

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** render, assets, performance
- **Depende de:** 0001 (streaming de setores), 0010 (mesher e materiais de dressing)
- **Afeta:** `src/entrance-dressing.js`, `src/north-entrance-art.js`, `src/north-entrance-asset-manifest.js`, `public/assets/north-entrance/`, `.gitignore`
- **Specs lidas antes de começar:** 0001, 0006, 0010, 0011

## Contexto
Pedido do usuário: integrar os arbustos do pacote `game-love-vegetation-handoff` (Fab: Devongreen, de Enkarra3D, e Vegetation Stylized Kit, de Lux Art Studios) para substituir, em piloto, os arbustos geométricos perto da entrada norte. Os downloads ficam em `/assets/` (fora do git).

## Decisão
- **`/assets/` na raiz passa a ser ignorado pelo git.** Guarda fontes de terceiros, vídeos e estudos; o que o jogo carrega em runtime continua em `public/assets/` (rastreado).
- **Só o Devongreen entra neste piloto.** O Lux Kit veio como projeto Unreal (`.uasset`) mais `.blend` (Blender 2.93) em `imports/devongreen/`, sem GLB, e não há Blender instalado para converter. Além disso, a licença Lux exige crédito visível e proíbe tornar os assets extraíveis por terceiros; um GLB num site estático com repositório público viola isso. Fica para uma decisão do usuário.
- **Um GLB otimizado** (`public/assets/north-entrance/devongreen.glb`), gerado por `tools/optimize-devongreen.mjs` a partir do original de 8,8 MB: escala em metros aplicada à geometria, só posição/normal/UV0/índices, cor-base em JPEG 1024 e normal em JPEG 512 (sem emissivo nem textura ORM do original).
- **Instancing, sem duplicar malha:** o modelo entra na lista de dependências do setor `high-park:north-entrance` (mesmo cache, lease e descarte dos demais GLBs) e vira uma `InstancedMesh` com geometria e material compartilhados.
- **Substituição parcial e determinística:** `buildEntranceDressing` recebe `shrubs` opcional e troca os arbustos de índice par (e `size >= .75`) por instâncias Devongreen; os demais seguem com `bushCards`. Sem o modelo (falha de carga) tudo cai no desenho antigo. Mesmas posições, mesmos obstáculos e colisões do plano; nenhuma chamada nova a `rand()`, então o resto do plano não muda.
- Células de dressing do parque (`planParkDressing`) ficam como estão: o piloto é só a entrada norte.

## Alternativas consideradas
- Substituir todos os arbustos do parque: descartado, pede validação de desempenho antes.
- Instalar Blender (ou gltf-transform) para converter o Lux Kit: descartado por ora; a licença já impede o uso em site público.
- Manter o GLB original de 8,8 MB: descartado, texturas 2048 PNG pesadas demais para celular.

## Impactos e riscos
- +1 GLB pequeno e 1 chamada de desenho por LOD do setor; triângulos por instância ~2,9 mil (arbustos de `bushCards` têm custo parecido) — medir.
- **Licença do Devongreen:** o GLB otimizado entra no repositório público; a página do Fab mostra "Free", mas a licença efetiva (Fab Standard) precisa ser confirmada pelo usuário antes de qualquer push.
- Crédito: Enkarra3D (Devongreen) em `docs/` e nos créditos do jogo quando existirem.

## Resultado
- 20 dos 40 arbustos da entrada norte viram Devongreen (índice par, `size >= .75`), na mesma posição, com os mesmos obstáculos; `?shrubs=0` (só em dev) volta aos arbustos procedurais para comparação. Sem o modelo carregado, tudo cai no desenho antigo.
- GLB otimizado: 8,8 MB e 3 PNG 2048 → 319 KB (cor 1024 + normal 512 em JPEG), 2866 triângulos por instância. `devongreen.glb` entra em `entranceModels`, logo no mesmo cache/lease/descarte do setor, e na verificação do artefato de Pages.
- Métricas (Chrome do app, desktop, mesma pose, 1 amostra): chamadas de desenho 111 → 112; triângulos por quadro 1,654 M → 1,708 M (+54 mil, ~3%, os 20 × 2866 das instâncias); geometrias 224 → 209; texturas 31 → 32. Mobile emulado (375×812): 95 chamadas, 1,48 M triângulos. Não equivale a celular físico; FPS e memória reais não medidos.
- Capturas (fora do git, em `assets/grass/captures/`): antes desktop, depois desktop, depois mobile.
- 231 testes e build passam; novo teste cobre instancing, posições, contagem e fallback.
- **Fora do escopo / pendente:** Lux Kit (veio como Unreal + `.blend`, sem Blender instalado; licença exige crédito visível e proíbe assets extraíveis, incompatível com repositório e site públicos até decisão do usuário); flores do kit; células de dressing do restante do parque; confirmar a licença efetiva do Devongreen (Enkarra3D, Fab) antes de qualquer push do GLB para o repositório público; crédito no jogo quando houver tela de créditos. Os hostas são mais baixos e leves que os arbustos esféricos que substituem; talvez convenha escalar ou agrupar mais.

## Notas posteriores
*(append-only)*
- 2026-12-09: a pedido do usuário (capturou um arbusto antigo remanescente), a troca passou de "índice par" para **todos** os arbustos da entrada norte (40 instâncias, ~115 mil triângulos). Células de dressing do resto do parque seguem procedurais.
- 2026-12-09: a troca vale agora para **todo o mapa**: as células de dressing do parque (`high-park-streaming.js`) pegam o `devongreen.glb` pelo mesmo cache/lease, viram instâncias e devolvem o lease ao descarregar; sem o modelo ficam procedurais. Quantidade reduzida: espaçamento dos arbustos do parque 10 → 22 (cerca de metade) e dos espalhados na entrada 34 → 18. Medido no navegador (desktop): ~1,69–1,74 M triângulos por quadro, sem erros no console; celular real não medido.
