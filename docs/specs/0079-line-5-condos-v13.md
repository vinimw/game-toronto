# 0079 · Line 5 Condos, 117 e 127 Broadway Ave (Toronto V13)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-19
- **Área:** landmark, render, colisão, mapa-dados, ui, performance
- **Depende de:** 0043 (pipeline de landmarks: quadro, modelos near/far, colisão pela planta, mapa), 0077 (Midtown e o caminho a pé desde a estação Eglinton), 0078 (The Parker, âncoras e descoberta; `src/the-parker.js` é reaproveitado)
- **Afeta:** `tools/toronto_corridor.py` (`LANDMARKS`), `tools/import_toronto_city.py` (saída), `tools/landmarks/` (gerador novo), `public/data/toronto-landmarks.json`, `public/data/toronto-context/toronto_29_-33.json`, `public/assets/landmarks/line-5-condos-*.glb`, `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `src/line-5-condos.js` (novo), `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** INDEX, 0043, 0077, 0078

## Contexto
Task V13 do board (issue #48, "122 Broadway Avenue Landmark & Streetscape"): recriar o prédio residencial concluído, com fachada, pódio e entrada reconhecíveis, ligado a The Parker e ao corredor da estação Midtown por caminhos a pé, com id estável, marcador no mapa, âncora para memória futura e ponto de parada seguro. A issue pede confirmar a identificação do prédio antes de implementar.

## Identificação (fontes)
- Não existe prédio com o número 122 na Broadway Ave no OSM nem em fontes públicas. Do lado par (norte), os lotes 110 e 120 estão marcados como demolidos (OSM 111285286 e 111285283) e o projeto de torre em 124/136 Broadway foi cancelado (UrbanToronto). O ponto geocodificado para "122 Broadway Ave" na spec 0077 (43,7110, −79,3923) cai na rua, a cerca de 20 m do Line 5 Condos.
- **Confirmado pelo dono em 2026-12-19:** o prédio correto é **117 Broadway Ave, Toronto, ON M4P 1V3**, o Line 5 Condos (Reserve Properties e Westdale; IBI Group; Arcadis como arquiteto registrado). Duas torres concluídas: 117 Broadway (norte, 113,99 m, até 39 andares) e 127 Broadway (sul, 106,07 m) (UrbanToronto 2019 e 2024).
- Fachada (UrbanToronto): cortina de vidro e aço; sacadas que alternam a cada andar (o "zíper"), guarda-corpos em vidro claro com trechos de metal perfurado preto; térreo em cortina de vidro emoldurada por tijolo; batentes das portas em painéis de madeira composta; pátio de entrada em granito polido; referência de design de meados do século.
- Referência visual do dono (foto de uma etapa de obra) **não foi recebida**; o jogo mostra o prédio concluído, sem tapume nem andaime, a partir das fontes acima. Nada do Google Maps ou Street View foi copiado.

## Decisão
1. **Um landmark no pipeline da 0043**: `line-5-condos` (contorno OSM 1475933552 = torre 117; `extra` 1475933553 = torre 127, `building=apartments`). O importador os tira dos setores e grava em `toronto-landmarks.json`. Só o setor `toronto:29:-33` mudou.
2. **Modelo gerado** (`tools/landmarks/line-5-condos.mjs`, geometria original, sem textura):
   - `line-5-condos-near`: duas torres sobre as plantas do OSM, nas alturas da UrbanToronto. Térreo de 5,2 m com cortina de vidro entre pilares de tijolo, faixa de tijolo no topo; acima, vidro com spandrel escuro e borda de laje a cada andar, montantes escuros e sacadas em baias alternadas (alternam a cada andar), com guarda-corpos de vidro claro e, em cerca de um terço, metal perfurado preto; coroa com laje e casa de máquinas. Entrada de 117 na frente da Broadway: moldura de madeira composta, vidro iluminado, marquise escura, pátio de granito (20 × 4,5 m) sobre o terreno e dois canteiros com árvores jovens.
   - `line-5-condos-far`: dois volumes de vidro (silhueta de longe).
3. **Colisão**: as duas plantas são sólidas (regra da 0043). Calçadas, meios-fios, faixas de pedestre, árvores e mobiliário da rua já vêm dos setores do Midtown (0077 e 0078); nenhum atalho foi criado.
4. **Âncoras** (`src/line-5-condos.js`, `content: 'pending'`): `line-5-condos:entrance` (também o ponto de spawn seguro, 3,6 m diante da porta), `line-5-condos:broadway-view` (do outro lado da Broadway) e `line-5-condos:127-east` (lado leste da torre 127, o único livre). Todas fora de qualquer obstáculo.
5. **Mapa e descoberta**: o contorno e o rótulo "Line 5 Condos" saem pelo desenho de landmarks do mapa; descoberta "Line 5 Condos" na porta (7 m, por fora), com texto em inglês.
6. **Gerador compartilhado**: `src/line-5-condos.js` dá ao gerador e ao runtime as mesmas torres, frente e entrada.

## Alternativas consideradas
- Construir "122 Broadway" no lote norte (110/120) — rejeitada: o lote está demolido e sem prédio concluído; o dono confirmou o endereço 117.
- Texturas de fachada por foto — rejeitada: regra do projeto (nada do Google Maps) e peso de textura no celular.
- Sacadas como caixas 3D por baia — rejeitada: 1,6 MB por modelo; painéis de dois triângulos e lajes em faixa deram 737 KB.
- Construir o prédio em tempo de execução — rejeitada: o pipeline da 0043 já dá LOD, colisão, mapa e quadro estáveis.

## Impactos e riscos
- Dados: só o setor `toronto:29:-33`, `toronto-city.osm.json` e `toronto-landmarks.json` mudaram; setores fora do Midtown não mudam.
- Desempenho: um GLB near (737 KB, 13,9 mil triângulos) carrega a 600 m; o far (4 KB) fica sempre. Ver benchmark.
- A planta é a do OSM: o recuo real entre pódio e torre não está em dado aberto, então as torres sobem na planta inteira.

## Resultado
- **Arquivos**: `tools/toronto_corridor.py` (`LANDMARKS`), `tools/landmarks/line-5-condos.mjs` e `build-landmarks.mjs`, `src/line-5-condos.js`, `src/toronto-landmarks.js` (modelo e âncoras), `src/toronto-objectives.js` (descoberta), `tools/check-pages-dist.mjs`, `tools/review/line-5-condos.mjs` (vistas e medição), `tests/line-5-condos.test.js` (6 testes), `tools/test_import_toronto_city.py` (lista de landmarks), dados e GLBs gerados.
- **Testes**: `npm test` 430/430 antes do ajuste do teste do importador; o teste do importador ajustado passa isolado; `npm run build` e o build do Pages com `PAGES_BASE_PATH=/game-toronto/` mais `check-pages-dist` OK. Cobertura nova: identidade e plantas, setores sem as torres, orçamento dos GLBs, colisão, âncoras seguras e descoberta, e conectividade a pé da estação Eglinton e de The Parker até as três âncoras.
- **Medição** (`tools/review/line-5-condos.mjs`, Chromium com renderização por software, 5 vistas, sem erros de console): 157 a 287 draw calls e 1,14 a 1,50 M de triângulos na cena inteira. **Não foi medido p95 de frame nem desempenho em celular**: o ambiente não tem GPU (2 FPS por software), então esses números não valem como FPS. Medir em GPU real e no celular antes de expandir o mapa (AGENTS.md).
- **Limitações**: a fachada é interpretação (largura de baia, profundidade e ritmo das sacadas, cor do tijolo, tamanho da porta e da marquise estimados); sem pódio separado; sem texto nem sinalização; sem interiores; a foto de referência do dono não foi usada.
- **Checklist manual**: caminhar de The Parker até a porta do 117 Broadway; comparar a fachada concluída e a entrada com as referências aprovadas; explorar as calçadas ao redor e voltar ao TTC; testar a colisão com as torres e o streaming ao se afastar e voltar; conferir o marcador no mapa.

## Notas posteriores
*(append-only)*
- 2026-12-19 — [0080](0080-eglinton-west-v13-1.md): as âncoras do Line 5 Condos também servem aos links de teste `?spawn=` (`src/spawn-link.js`).

- Spec [0100](0100-broadway-escola-campo-igreja.md): acrescenta a escola, campo e igreja na Broadway; preserva o Line 5 e regenera a camada cartográfica após retirar os dois prédios genéricos substituídos.

- 0237 liga a memória pessoal 30 à posição da descoberta existente no lobby, por interação; preserva marcação, fachada e geografia.
