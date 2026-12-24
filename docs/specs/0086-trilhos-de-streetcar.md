# 0086 · Trilhos de streetcar sem falhas em todo o mapa

- **Status:** implementada
- **Data:** 2026-12-20
- **Área:** render, mapa-dados
- **Depende de:** 0017 e 0018 (ruas, calçadas e pintura de faixas), 0019 (setores do corredor), 0043 (viadutos de ferrovia, que não mudam), 0072 (`kerbsOffTracks` na orla)
- **Afeta:** `src/toronto-corridor.js` (trilhos, meio-fio, `corridorWorld`), `src/toronto-street-art.js` (`markingPlan`), `src/toronto-sidewalks.js`, `src/streetcar.js` (novo); qualquer rua com `railway=tram` (St Clair, Bathurst, Dundas, College, Queen, King, Spadina, Queens Quay…)
- **Specs lidas antes de começar:** INDEX, 0017, 0018, 0019, 0072, 0077, 0083

## Contexto
O dono apontou falhas ao longo das ruas com passagem de streetcar (print em 4359 m E · 3596 m N, St Clair West com Spadina Rd): trilhos e faixas desencontrados no cruzamento. Pediu que essas ruas fiquem perfeitas em todo o mapa.

## Diagnóstico
1. O OSM mapeia o corredor exclusivo da St Clair como duas vias `highway=service` privadas (`oneway`, `foot=no`) **sobre** as vias `railway=tram`. O jogo as desenhava como ruas: asfalto, meio-fio, calçadas, faixas, carros. Os trilhos ficavam soltos por cima, cortando uma "ilha" bege que não existe.
2. Cada via `tram` era desenhada como duas linhas de 7 cm, sem leito, sem emenda nas curvas (cunhas vazias na face externa) e com bitola de 1,44 m (a de Toronto é 1,495 m).
3. Cada pista de mão única da St Clair e da Spadina era desenhada com 10 m (2 × 5 m), mais larga do que o espaço entre ela e o corredor: o asfalto cobria os trilhos (sobrava 0,3 m entre a borda e o eixo do trilho). O concreto de calçada da 0077 (12 m de cada lado das vias primárias e secundárias) também pintava o canteiro de bege.
4. A pintura de faixas (centro amarelo e tracejados) e o meio-fio passavam por cima dos trilhos; só a orla (0072) tirava o meio-fio dos trilhos.

## Decisão
Um único módulo, `src/streetcar.js`, decide como o streetcar aparece:
- **Trilhos**: dois trilhos por via `tram`, com bitola real de 1,495 m, 9 cm de cabeça e emenda em esquadro (mitre) nas curvas. Vias em ponte ou túnel ficam de fora (o túnel antes era desenhado na superfície).
- **Leito de concreto** (1,4 m para cada lado do eixo, uma faixa contínua de largura constante, sem degraus) só onde a via sai das ruas: no corredor da St Clair e em canteiros. Ele acaba na borda da pista, de modo que nos cruzamentos os trilhos seguem rentes ao asfalto. Em ruas comuns, os trilhos ficam no asfalto, sem leito.
- **Vias `service` fantasma**: toda via `service` cujos vértices e meios de segmento estão a menos de 2,2 m de uma via `tram` é o próprio trilho e sai da malha de ruas (sem asfalto, meio-fio, calçada, faixas, cantos, tráfego). Estacionamentos (`parking_aisle`) e vias que só cruzam o trilho não são afetados.
- **Pistas ao lado do corredor**: uma pista de mão única paralela a um trilho (a 3 m ou mais do eixo) é desenhada só com a largura que o corredor deixa (distância ao trilho menos 1,4 m, mínimo de meia largura 2,6 m). Ruas de mão dupla, que levam os trilhos nas faixas, e ruas que só cruzam o trilho mantêm a largura.
- **Pintura**: nenhuma linha de faixa a menos de 1,5 m do eixo de um trilho.
- **Meio-fio**: nenhum meio-fio nem retorno de esquina a menos de 1,1 m do eixo (generaliza o que a 0072 fazia só na orla).
- **Calçada gerada** (inventário da cidade): não se gera calçada num lado da rua que dá para o corredor.

## Alternativas consideradas
- Corrigir só a St Clair com coordenadas fixas: descartada, o pedido é a rede inteira e os dados já dizem quais vias são trilho.
- Mover os trilhos para o centro da pista mais próxima: descartada, o OSM está certo (a via `tram` é o eixo do trilho); o erro era o que se desenhava em volta.
- Leito com largura variável conforme o espaço livre: testada e descartada, criava degraus de 1 m. A largura é fixa e as pistas é que se estreitam.
- Leito contínuo (também nos cruzamentos): descartada, o leito de concreto sobre o asfalto cria degrau e briga de profundidade.

## Impactos e riscos
- Desempenho: o leito e os trilhos vão no mesmo lote já desenhado e assentado no terreno por setor; o cálculo de espaço livre é por peça de 2 m e só roda em setores com streetcar.
- Rotas e colisão: as vias `service` removidas só existiam em cima dos trilhos (corredor privado); as ruas ao lado e os cruzamentos de pedestres não mudam. Os trilhos continuam sem colisão.
- Os setores sem `railway=tram` não mudam.
- A largura das pistas de mão única ao lado do corredor muda (de 10 m para cerca de 7 m na St Clair); o concreto da 0077 sob o canteiro continua, o leito fica por cima dele.

## Resultado
- Arquivos: `src/streetcar.js` (novo), `src/toronto-corridor.js`, `src/toronto-street-art.js`, `src/toronto-sidewalks.js`, `tests/streetcar.test.js` (novo), `tools/review/streetcar-tracks.mjs` e `streetcar-views.json` (capturas de revisão).
- Verificado: `npm test` e capturas aéreas e ao nível do chão na St Clair (Spadina Rd, Walmer, Bathurst), Dundas, College, Queen e King.
- Fora desta spec: faróis e plataformas de parada de streetcar, e os trechos de streetcar fora dos setores jogáveis.

## Notas posteriores
*(append-only)*
- 2026-12-21: a [spec 0099](0099-st-clair-e-streetcar-com-embarque.md) põe o streetcar 512 andando sobre estes trilhos na St Clair e desenha plataformas, canteiros e rede aérea.
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md) (revisão 1): trilhos desenhados acima do asfalto em qualquer distância (`polygonOffset` -2).
