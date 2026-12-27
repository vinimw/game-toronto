# 0207 · Restaura a fonte OSM arquivada do High Park norte

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, build-tooling
- **Depende de:** 0197 (a PR que mudou o arquivo sem querer)
- **Afeta:** `tools/data/high-park-north.osm-source.json`, `tests/cartography.test.js`
- **Specs lidas antes de começar:** 0197

## Contexto
Desde a PR 196 (spec 0197) o teste "raw-source comparison detects a missing building and a shifted Three.js strip" falha na main com "Hash da fonte arquivada difere do snapshot em execução". A PR 196 não tinha motivo para tocar na fonte OSM arquivada do High Park norte; a linha mudou por acidente (provavelmente regravada pelos testes ou pelo build rodados na branch e incluída no commit).

## Decisão
Restaurar o arquivo exatamente como estava antes da PR 196. Nada de afrouxar o teste nem de trocar o hash.

## Alternativas consideradas
- Atualizar o hash do snapshot: esconderia uma mudança que ninguém pediu.

## Impactos e riscos
Nenhum no jogo: o arquivo só serve à comparação de cartografia.

## Resultado
Arquivo restaurado do commit anterior à PR 196; `tests/cartography.test.js` passa (2 de 2) e `git status` fica limpo depois.

## Notas posteriores
*(append-only)*
