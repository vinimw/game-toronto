# 0088 · Lojas do Forest Hill Village, praça Tower Hill e semáforos de St Clair × Spadina

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, colisão, ui, performance, assets
- **Depende de:** 0085 (Second Cup e fachadas da PR 74), 0043, 0017/0015 (sinalização e travessias), 0077, 0080 (links de spawn)
- **Afeta:** `src/city-streets.js` (regra de semáforos em todo o mapa), `toronto-landmarks.js`, `toronto-objectives.js`, `spawn-link.js`, importador e orçamento de assets (~5,5 MB / 113 mil triângulos)
- **Specs lidas antes de começar:** 0085, 0083, 0080, 0017

## Contexto
O dono pediu que todas as lojas, supermercados e bancos do quarteirão de Forest Hill Village (Spadina Rd) tenham a mesma profundidade e realismo do Second Cup; que a praça junto a St Clair × Spadina ficasse fiel à real e virasse ponto de descoberta; e que faltavam semáforos na região.

## Decisão
- 20 prédios comerciais viram landmarks `fhv-<osmId>` (lista em `tools/toronto_corridor.py` e `src/village-shops.js`). Cada unidade recebe vitrine com travessas, porta recuada, letreiro em letras de bloco, toldo quando faz sentido, lâmpadas, placa lateral, quadro "OPEN" e interior visível por tipo (café, banco, mercado, farmácia, salão, livraria etc.). Casas ficam de fora. Cores de marca sem logotipos.
- A praça não tem área no OSM: landmark sintético `tower-hill-plaza` (polígono estimado) com muro baixo de blocos de pedra, rochas, arbustos, canteiros de mulch, mudas, postes pretos, bancos e cerca, a partir da referência de Street View enviada pelo dono. Arrival de descoberta "Tower Hill Plaza" (nome provisório).
- Semáforos: no OSM, o sinal fica no **nó** de travessia (`crossing=traffic_signals`), enquanto a via de travessia é `crossing=marked`. `city-streets.js` passa a reconhecer o sinal no nó (a até 1,2 m da linha) e cria os postes mesmo sem faixa pintada.
- Links de teste: `?spawn=fhv:<slug>` e `?spawn=tower-hill-plaza`.

## Alternativas consideradas
- Texturizar as fachadas existentes em vez de geometria: sem profundidade/interior, descartado.
- Um único landmark para o quarteirão: GLB grande demais e sem LOD por prédio.
- Adicionar semáforos à mão por coordenada: não escala e ignora o OSM.

## Impactos e riscos
- Orçamento: ~5,5 MB e ~113 mil triângulos no quarteirão (near; far é só massa). Teste limita cada GLB a 900 KB.
- A nova regra de semáforos vale para todos os cruzamentos com nó sinalizado; revisar outras áreas se surgirem postes inesperados.
- Interiores, proporções, cores e layout da praça são estimados.

## Resultado
Implementado; `npm test` e `npm run build` passam. Testes: `tests/village-shops.test.js` e `tools/test_import_toronto_city.py`. Verificado no navegador em BMO, Kitchen Table, praça e St Clair × Spadina.

## Notas posteriores
*(append-only)*
- 2026-12-21: a [spec 0099](0099-st-clair-e-streetcar-com-embarque.md) tira do modelo da Tower Hill Plaza as mudas, que viraram árvores dos setores.
- 2026-12-21: a spec 0098 muda o seletor de lojas nas janelas da Eglinton (esquinas, prédios comerciais sem nome, até 12 lojas e 6 andares) e o layout dos 143 prédios novos; os 231 anteriores ficam iguais.
- 2026-12-22 · [0109](0109-yonge-e-sheppard.md): `village-shops` aceita `fronts`, `podium` e `upper` e grava os modelos novos sem normais.
