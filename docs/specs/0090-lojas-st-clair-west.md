# 0090 · Lojas da St Clair Ave W no estilo do Forest Hill Village

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, assets
- **Depende de:** 0089 (`street-shops`, mesma lista de lojas), 0088 (estilo das lojas do Forest Hill Village, que passa a ser a referência para todo comércio novo), 0085 (Loblaws da St Clair West), 0080 (links de spawn)
- **Afeta:** `src/village-shops.js` (lista `VILLAGE_SHOPS`, campo `street`), `tools/toronto_corridor.py`, `public/data/toronto-landmarks.json` e setores `toronto_18_-17`, `toronto_19_-18`, 5 pares de GLB `fhv-*`
- **Specs lidas antes de começar:** 0088, 0085, 0087

## Contexto
O dono decidiu que as lojas do Forest Hill Village (0088) são a referência de estilo para qualquer parte nova do mapa, e pediu o mesmo tratamento para o comércio da St Clair Ave W perto da estação St Clair West, a oeste da Spadina.

## Decisão
Reusar o pipeline da 0088: cinco prédios comerciais viram landmarks `fhv-<osmId>`: o Joe Fresh (OSM 43804666, junto ao Loblaws), os números 513, 515 e 517 da St Clair (106972674, 106972669, 106972670) e o Clairhurst Medical Centre (106972671, com Harvey's, Osmow's, Fantasy Dry Cleaning, Clairhurst Eye Care e INS Market). Cada loja ganha vitrine, porta recuada, letreiro, toldo e interior. `VILLAGE_SHOPS` ganha o campo `street` para o rótulo dos links de spawn. O Loblaws já tem landmark próprio e não muda.

## Alternativas consideradas
- Incluir também as lojas térreas de torres (Rise Condos com A&W/Popeyes, 500 St Clair): o construtor desenharia 21–23 andares de tijolo; descartado.
- Manter Freedom Mobile e Charles Pharmacy (fachada leste do Clairhurst): o GLB passava de 1,1 MB; ficaram fora para respeitar o orçamento (745 KB agora).

## Impactos e riscos
GLBs `near` de 150–745 KB, `far` só massa. Interiores e cores são estimados. A área da PR 82 (mapa ao norte) não é tocada.

## Resultado
Implementada; testes (510) e build passam. Verificado no navegador: Joe Fresh, Harvey's e Wychwood Pub.

## Notas posteriores
*(append-only)*
- 2026-12-21: a [spec 0099](0099-st-clair-e-streetcar-com-embarque.md) estende o estilo de loja à St Clair inteira, de Dufferin à Yonge.
