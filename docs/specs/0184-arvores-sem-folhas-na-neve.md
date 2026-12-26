# 0184 · Árvores sem folhas na neve

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** render, performance
- **Depende de:** 0172 (tema de neve), 0017 (árvores de Toronto), 0148/0149 (iPhone: pouca memória)
- **Afeta:** `src/tree-season.js` (novo), `src/toronto-tree-models.js`, `src/park-surface-finish.js`, `src/park-vegetation.js`, `src/main.js`
- **Specs lidas antes de começar:** README, INDEX, 0172

## Contexto
O dono perguntou se, com neve, trocar as árvores por árvores sem folhas (como no inverno de verdade) deixaria o jogo mais leve. Resposta pedida com medição, depois implementação fácil de desfazer.

## Decisão
1. **Folhas somem, galhos e tronco ficam.** Árvores de folha larga (carvalho, vidoeiro, bordo e as copas do High Park) perdem as folhas enquanto neva. Coníferas (pinheiro, abeto, forma `spire`) mantêm as agulhas, como em Toronto.
2. **Registro de materiais de folha** (`src/tree-season.js`): `registerLeafMaterial` guarda o material; `setBareTrees(on)` troca `material.visible`. É instantâneo, não recompila shader e cobre setores em streaming, sombras e todas as regiões. `main.js` chama `setBareTrees(snowTheme.amount>.5)` a cada quadro; ligar e desligar **Snow** continua sem recarregar e sem travar (a neve ainda entra com fade, as folhas trocam no meio do fade).
3. **Árvores do pacote** (carvalho e vidoeiro): o índice da malha é reordenado (casca primeiro) e ganha dois grupos (0 casca, 1 folhas) por região do atlas de UV; o `InstancedMesh` usa `[casca, clone do material]` e só o clone é registrado.
4. **Árvores de borda e de parque** (`LeafCards*`): todas passam por `leafGlow`, que registra o material. High Park: as formas `round`, `spread`, `column` e as copas de sakura registram o material da copa; troncos e `spire` não.
5. **Árvores distantes** (imagens cruzadas): o shader descarta pixels saturados (verde e dourado) com o uniforme `uBare`, ficando só o tronco escuro.

## Alternativas consideradas
- Trocar a geometria ou reconstruir as árvores ao ligar a neve: trava e gasta memória no iPhone.
- Camadas (`layers`) por tipo de malha: precisaria tocar em cada câmera e na sombra.
- Segunda cópia de cada árvore sem folhas: dobra memória.

## Impactos e riscos
- Árvores só de folha (cartões) sem tronco separado não existem no pacote; as distantes ficam como troncos escuros.
- Cerejeiras/sakura fora do High Park e outras árvores fora desses construtores não foram convertidas.
- A classificação casca/folha por UV foi conferida só nos modelos `oak_*` e `birch_*`.
- **Medir FPS em um iPhone real:** o navegador do teste usa GL por software, então só triângulos e chamadas foram medidos.

## Resultado
Medição por quadro (`renderer.info.render`, inclui sombras), 12 quadros:

| Lugar | Chamadas (folhas → sem folhas) | Triângulos (folhas → sem folhas) |
|---|---|---|
| St. Clair Ave W (rua com muitas árvores) | 452 → 422 (−7%) | 2 573 164 → 1 726 360 (−33%) |
| High Park (início) | 74 → 71 (−4%) | 465 975 → 415 343 (−11%) |

Mais leve nos dois, nunca mais pesado. High Park cai menos porque o ponto inicial é cheio de coníferas, que mantêm as agulhas. Testes: `tests/tree-season.test.js`. Teste: `?city=4008,-3512,4.71&hour=14&hold&snow=1` (e `snow=0`); High Park `?at=-10,30,0&hour=14&hold&snow=1`.

## Notas posteriores
*(append-only)*
