# 0090 · Biblioteca Wychwood e faixa de lojas da Bathurst St

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, colisão, assets
- **Depende de:** 0088 (estilo das lojas do Forest Hill), 0089 (lojas da St Clair; esta spec empilha sobre ela), 0043 (landmarks), 0080 (links de spawn)
- **Afeta:** `src/village-shops.js` (`levels`, `wall`), `tools/landmarks/village-shops.mjs`, `tools/toronto_corridor.py`, `toronto-landmarks.js`, `spawn-link.js`, `public/data/toronto-landmarks.json`, setores `toronto_18_-17`/`19_-17`
- **Specs lidas antes de começar:** 0088, 0089, 0043

## Contexto
O dono pediu a biblioteca Wychwood (1431 Bathurst St) e a faixa comercial da Bathurst (Blue Paisley Fine Rugs, Club Pilates, Dollarama) fiéis às fotos de Street View enviadas.

## Decisão
- **Biblioteca** (`wychwood-library`, OSM 106976143, `src/wychwood-library.js`, `tools/landmarks/wychwood-library.mjs`): o contorno vira duas alas. O salão histórico tem empena frontal sobre a Bathurst em tijolo vermelho com cantaria clara, entrada em arco de pedra, grande janela com meios, janelas laterais e chaminé. A ala moderna, recuada ao sudeste, tem painéis escuros e cortina de vidro, com o letreiro "LIBRARY". Na frente ficam o canteiro de concreto com gramíneas e flores (sólido), um monolito, um banco e duas árvores jovens.
- **Faixa da Bathurst** (OSM 106972596): mesmo sistema de lojas da 0088, com um andar e fachada de revestimento bege. Cinco unidades: Dollarama, SmileSquad Kids Dental, Kidcrew, Club Pilates e Blue Paisley Fine Rugs.
- **Vaughan Rd** (pedido do dono com captura em 3717E · 3321N): mais três prédios no mesmo sistema, Dutch Dreams e Source Organics (514923983), Vaughan Road Dental (1321968396) e Booyah, Gourmet Kitchens e Mimi & Ri (663869099, um andar).
- Link de teste da biblioteca: `?spawn=wychwood-library:entrance`.

## Alternativas consideradas
- Textura de foto: descartado (sem fotos no repositório; tudo é geometria estimada).
- Tratar a biblioteca como loja do `VILLAGE_SHOPS`: a empena e a ala de vidro exigem modelo próprio.

## Impactos e riscos
Proporções, cores e vegetação estimadas das fotos. GLBs: biblioteca 243 KB (árvores e canteiro com copas irregulares, troncos bifurcados, touceiras de capim, arbustos e flores), faixa 662 KB. A PR empilha sobre a 84; depois do merge dela basta rebasear.

## Resultado
Implementada; verificada no navegador (biblioteca de frente e a faixa no Club Pilates).

## Notas posteriores
*(append-only)*
