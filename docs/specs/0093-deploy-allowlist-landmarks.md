# 0093 · Deploy do Pages volta a passar: modelos de landmark aprovados pelo manifesto

- **Status:** implementada
- **Data:** 2026-12-21
- **Área:** build-tooling, assets
- **Depende de:** 0043 (modelos far/near por landmark), 0018 (allowlist de `public/` derivada de manifesto)
- **Afeta:** 0088, 0090, 0091 (lojas e biblioteca geradas em lote passam a ser publicadas)
- **Specs lidas antes de começar:** 0043, 0088, 0091

## Contexto
Desde o merge da PR #81 (lojas de Forest Hill Village, spec 0088), todo deploy no GitHub Pages falha no passo
"Verify public files": `tools/check-pages-dist.mjs` recusa `assets/landmarks/fhv-106972596-far.glb` e os demais
modelos gerados em lote, porque a allowlist só listava landmarks escritos à mão. O site ficou parado na PR #78.

## Decisão
Aprovar `assets/landmarks/<id>-far.glb` e `<id>-near.glb` para cada `id` de `public/data/toronto-landmarks.json`,
do mesmo jeito que os setores de contexto já são aprovados pelo manifesto `toronto-city.osm.json`. O `id` precisa
ser kebab-case. Arquivos fora do manifesto continuam sendo recusados, então a proteção contra publicar algo
inesperado se mantém.

## Alternativas consideradas
- Listar os ~170 ids à mão — descartada: quebra de novo a cada leva de lojas geradas.
- Aprovar qualquer `.glb` em `assets/landmarks/` — descartada: deixaria passar arquivos que nenhum landmark usa.

## Impactos e riscos
Nenhum impacto em runtime; só o verificador do deploy muda. Um landmark novo precisa estar no manifesto para ser
publicado, o que já é verdade para o jogo carregá-lo.

## Resultado
`tools/check-pages-dist.mjs` passa localmente após `npm run build` ("Pages artifact verified"). Antes da mudança,
falhava com `Unapproved public file: assets/landmarks/fhv-106972596-far.glb`, igual às execuções do workflow
das PRs #81, #82, #84 e #86.

## Notas posteriores
