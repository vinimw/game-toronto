# 0220 · Paredes de partes de prédio dentro de um volume mais alto não são desenhadas (z-fighting no 16 York)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** render, mapa-dados
- **Depende de:** 0043 (`trimNested`: volumes aninhados não são desenhados duas vezes), 0083 (recuo das fachadas: `insetFacades` move o contorno e não as partes)
- **Afeta:** `src/toronto-buildings.js` (`visibleSpans`, `prism` com `cover`, laço de volumes das torres), `tests/cn-district-details.test.js`
- **Specs lidas antes de começar:** 0043, 0083, 0096, 0119, 0127, 0134

## Contexto
O dono mandou um vídeo na York Street: na base de uma torre de vidro, nos três primeiros andares, quadrados de tijolo aparecem e somem sobre o vidro enquanto a câmera se move (z-fighting). A torre é o 16 York (OSM 616121212, 32 andares, contorno de vidro).

## Causa
O 16 York tem building:parts, entre elas uma parte `roof` de 3 andares (OSM 943895340) com o contorno inteiro, que o jogo desenha em tijolo (partes de até 4 andares são tijolo). O recuo das fachadas (spec 0083, revisão 4) move para trás as paredes do **contorno** voltadas para a rua, mas as partes ficam onde o OSM as desenhou. Assim, a parte deixa de estar dentro do contorno: só 62 % dela fica dentro, então `trimNested` (limite de 90 %) não a descarta, e as paredes de tijolo ficam no mesmo plano das paredes de vidro nas arestas que não se moveram. O mesmo acontece com 1 University Avenue (parte 944873630) e com as partes de 61429976 (visto ao reproduzir o `corridorWorld` de cada setor em Node).

## Decisão
Uma parede de um volume (parte) que está **dentro de outro volume do mesmo prédio** que começa na mesma altura ou abaixo e chega pelo menos à mesma altura não é desenhada. `visibleSpans(a,b,cover)` corta a parede nos pontos em que ela cruza os contornos de `cover` e mantém só os trechos cujo lado de dentro (0,15 m para dentro) não cai em nenhum deles. Em empate de altura, vale o volume que veio antes na lista (o contorno vem primeiro), para duas paredes coincidentes não sumirem juntas. O contorno nunca é cortado (suas paredes têm vitrines, unidades e placas indexadas por aresta).

Vizinhos que só dividem uma aresta por fora (as paredes ficam costas com costas) mantêm a parede, pois o lado de dentro deles não está no outro volume. Os trechos de tijolo que sobram fora do contorno recuado continuam visíveis: é a base de tijolo do prédio, agora sem piscar.

## Alternativas consideradas
- Baixar o limite de `trimNested` de 90 % para algo menor: descartaria partes que de fato aparecem fora do contorno (a base de tijolo do 16 York sumiria) e mudaria prédios que hoje estão certos.
- Recuar também as partes junto com o contorno: o recuo é calculado por aresta de contorno, e partes de torres altas não têm calçada à frente; mexe na spec 0083 e em todo o mapa.
- Empurrar a parede de tijolo 5 cm para fora (polygon offset): esconde o piscar, mas o tijolo cobriria o vidro, e a diferença volta a piscar de longe.

## Impactos e riscos
- Só afeta prédios do tipo torre com partes (laço `drawParts`). Menos paredes para essas partes: nenhuma a mais. Sem custo de FPS relevante (o corte roda uma vez ao montar o prédio).
- Uma parede cortada no meio ganha o mesmo tratamento do trecho que sobra (a textura de tijolo reinicia no corte); não é visível.
- Prédios com partes de mesma altura que se sobrepõem em parte passam a ter a união dos contornos, em vez de paredes duplicadas.

## Resultado
- **Arquivos:** `src/toronto-buildings.js`, `tests/cn-district-details.test.js`, `docs/specs/INDEX.md`.
- **Verificado:** `npm test` (1191 testes, 0 falhas); teste novo de `visibleSpans`; no jogo (`?spawn=6729,1064,-20`, olhando para o sul) os pedaços de tijolo sobre o vidro do 16 York sumiram.
- **Não medido:** FPS em celular; não achei as coordenadas exatas do vídeo (cortadas), então a confirmação visual foi no 16 York, que tinha o sintoma.

## Notas posteriores
*(append-only)*
