# Specs · Como funciona

Cada pull request tem **uma única spec**, um registro curto de *o que* foi feito, *por que* foi feito, *quais alternativas foram descartadas* e *o que isso pode afetar*. As specs são a memória de decisões do projeto.

## Regras (obrigatórias para humanos e agentes)

1. **Antes de começar qualquer task**, ler `INDEX.md` e abrir as specs cujas áreas (`Área`) ou impactos (`Afeta`) tocam o que será mexido. Citar na spec da PR quais foram lidas.
2. **Uma spec por PR.** Criar a spec antes de implementar (status `proposta`). Registrar nela todas as mudanças da PR, incluindo correções de revisão. Ao finalizar, atualizar para `implementada`.
3. **Preservar as decisões já integradas à main.** Se uma decisão muda, documentar a substituição na spec da nova PR e marcar a antiga como `substituída por NNNN`. Enquanto a PR estiver aberta, atualizar sua própria spec.
4. **Registrar impactos nos dois sentidos**: a nova spec lista `Afeta` (o que ela pode quebrar/mudar) e `Depende de` (o que precisa continuar verdadeiro). Se ela afeta uma spec existente, adicionar uma linha em *Notas posteriores* naquela spec apontando para a nova.
5. **Conflito com uma spec existente** deve ser dito ao usuário antes de implementar, não resolvido em silêncio.
6. **Atualizar o `INDEX.md`** na mesma task (uma linha por spec).
7. **Antes de abrir ou atualizar a PR**, conferir que o diff introduz exatamente um arquivo de spec e vincular esse documento na descrição. Uma mudança trivial também cabe na spec da PR.
8. As regras do `AGENTS.md` (OSM, sem Google Maps, mobile, sem dependências arbitrárias) valem para toda spec; se uma spec precisar quebrá-las, isso deve ser explícito e aprovado pelo usuário.

## Nomeação

`NNNN-slug-curto.md`, numeração sequencial de 4 dígitos (`0003-importar-high-park.md`). O número nunca é reutilizado.

## Status

`proposta` → `implementada` → (`substituída por NNNN` | `descartada`)

## Áreas (use estas tags em `Área`)

`mapa-dados` · `render` · `personagem` · `controles` · `camera` · `ui` · `memorias` · `performance` · `build-tooling` · `processo` · `assets`

Isso permite encontrar rapidamente o que uma mudança toca: ex. uma mudança em `render` quase sempre deve ler as specs de `performance`.

## Fluxo de uma PR

1. Ler `INDEX.md` e as specs relacionadas.
2. Copiar `_template.md` para `NNNN-slug.md` ao iniciar a PR, ou usar a spec que já está na branch. Preencher contexto, decisão, alternativas e impactos (status `proposta`).
3. Implementar.
4. Atualizar a spec: status `implementada`, seção *Resultado* (o que de fato mudou, arquivos tocados, como foi verificado, o que ficou de fora).
5. Atualizar `INDEX.md` e as *Notas posteriores* das specs afetadas.

## Idioma

Specs em português, como o README do projeto. Nomes de arquivos, código e identificadores seguem o que já existe no código.
