# Specs · Como funciona

Cada mudança relevante no projeto gera uma **spec**: um registro curto de *o que* foi feito, *por que* foi feito, *quais alternativas foram descartadas* e *o que isso pode afetar*. As specs são a memória de decisões do projeto.

## Regras (obrigatórias para humanos e agentes)

1. **Antes de começar qualquer task**, ler `INDEX.md` e abrir as specs cujas áreas (`Área`) ou impactos (`Afeta`) tocam o que será mexido. Citar na nova spec quais foram lidas.
2. **Toda task gera uma spec**, criada *antes* de implementar (status `proposta`) e atualizada ao final (status `implementada`). Não vale "registrar depois de memória".
3. **Nunca editar a decisão de uma spec antiga.** Se a decisão muda, criar uma nova spec e marcar a antiga como `substituída por NNNN`. O histórico é parte do valor.
4. **Registrar impactos nos dois sentidos**: a nova spec lista `Afeta` (o que ela pode quebrar/mudar) e `Depende de` (o que precisa continuar verdadeiro). Se ela afeta uma spec existente, adicionar uma linha em *Notas posteriores* naquela spec apontando para a nova.
5. **Conflito com uma spec existente** deve ser dito ao usuário antes de implementar, não resolvido em silêncio.
6. **Atualizar o `INDEX.md`** na mesma task (uma linha por spec).
7. Tasks triviais (typo, ajuste de texto sem efeito em comportamento) podem usar a forma curta: uma linha no `INDEX.md` com status `trivial`, sem arquivo próprio.
8. As regras do `AGENTS.md` (OSM, sem Google Maps, mobile, sem dependências arbitrárias) valem para toda spec; se uma spec precisar quebrá-las, isso deve ser explícito e aprovado pelo usuário.

## Nomeação

`NNNN-slug-curto.md`, numeração sequencial de 4 dígitos (`0003-importar-high-park.md`). O número nunca é reutilizado.

## Status

`proposta` → `implementada` → (`substituída por NNNN` | `descartada`)

## Áreas (use estas tags em `Área`)

`mapa-dados` · `render` · `personagem` · `controles` · `camera` · `ui` · `memorias` · `performance` · `build-tooling` · `processo` · `assets`

Isso permite encontrar rapidamente o que uma mudança toca: ex. uma mudança em `render` quase sempre deve ler as specs de `performance`.

## Fluxo de uma task

1. Ler `INDEX.md` e as specs relacionadas.
2. Copiar `_template.md` para `NNNN-slug.md`, preencher contexto, decisão, alternativas e impactos (status `proposta`).
3. Implementar.
4. Atualizar a spec: status `implementada`, seção *Resultado* (o que de fato mudou, arquivos tocados, como foi verificado, o que ficou de fora).
5. Atualizar `INDEX.md` e as *Notas posteriores* das specs afetadas.

## Idioma

Specs em português, como o README do projeto. Nomes de arquivos, código e identificadores seguem o que já existe no código.
