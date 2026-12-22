# 0098 · Lojas restantes da Eglinton no modelo 3D novo

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-21
- **Área:** mapa-dados, render, performance
- **Depende de:** 0088 (estilo das vitrines), 0089 (seletor de lojas), 0095 e 0096 (Eglinton W e E)
- **Afeta:** `tools/select_street_shops.py`, `tools/data/street-shops.json`, `src/street-shops.js`, `src/village-shops.js`, `src/toronto-buildings.js` (`NO_SHOPFRONT`), `tools/landmarks/village-shops.mjs`, `tools/landmarks/build-landmarks.mjs` (aceita lista separada por vírgulas), `public/assets/landmarks/shop-*` (143 modelos novos), `public/data/toronto-landmarks.json`, `public/data/toronto-city.osm.json`, `public/data/toronto-map-detail.json`, `public/data/toronto-context/*` (trecho da avenida), `tests/village-shops.test.js`
- **Specs lidas antes de começar:** INDEX, 0088, 0089, 0095, 0096

## Contexto
O dono enviou um print (4149 m E, 5700 m N: Hi Class Cannabis e House of Chan) mostrando que alguns pontos da Eglinton ainda tinham restaurantes e lojas com a fachada plana antiga, em vez do modelo 3D novo. Uma auditoria com o próprio `planBuilding` do jogo encontrou 93 prédios a até 35 m da avenida desenhando a vitrine antiga.

Causas encontradas:
1. Prédio de esquina era descartado, porque o seletor só olhava a rua mais próxima do centro, que era a transversal.
2. Prédio comercial sem loja com nome no OSM nunca era escolhido.
3. Os limites de 5 andares, 6 lojas e 2600 m² deixavam de fora blocos maiores e o Metro.

## Decisão
- **Seletor nas janelas da Eglinton:** esquina conta (`corner`), com a avenida como frente e a transversal como lado. O alcance é medido pela parede (35 m), não só pelo centro. Até 12 lojas e 6 andares por prédio, sem limite de área.
- **Prédios sem loja nomeada:** prédio retail/commercial (ou `yes` sem nome, colado na avenida, onde o jogo já desenhava loja) também entra, como `extra`. Quando o próprio prédio é a loja (Shoppers Drug Mart, Metro, Goûter Patisserie), leva o nome dele; senão, placa em branco. Nunca um nome inventado, como manda o AGENTS.md.
- **Esquinas de apartamento ou escritório:** só entram com loja de verdade dentro e altura conhecida. Sem altura, uma torre viraria uma loja de 2 andares.
- **Layout:**
  - Em esquina, as lojas ficam na frente da avenida; só as que não cabem vão para a transversal.
  - A parede lateral ganha janelas e cornija.
  - O gerador escolhe a parede que está na rua, não uma recuada.
  - Prédio sem nome é dividido em unidades de ~8 m, com cores próprias.
  - Loja larga (mercado, farmácia a partir de 20 m) ganha placa alta.
- **Peso:** os modelos novos juntam os materiais lisos numa malha só, com cor por vértice (4 a 5 malhas em vez de ~25), e as letras são só a face da frente.
- **Resultado do seletor:** 143 prédios novos, 374 no total em `street-shops`. Os 231 anteriores ficam idênticos. Dos 143, 89 tinham a vitrine antiga e 54 eram comerciais desenhados sem vitrine nenhuma.
- **Ficam fora:**
  - 53 Division (polícia) e a casa de um dentista (164135181) perdem a vitrine e ficam com parede lisa (`NO_SHOPFRONT`; casas não entram na regra).
  - A estação Mount Pleasant (com a Second Cup dentro) e o 2210 Yonge (Canada Square) mantêm a fachada própria.
  - Torres de 7 andares ou mais não mudam.
- **Links de teste:** `?spawn=shop:house-of-chan` (e a Hi Class Cannabis ao lado), `?spawn=shop:crosstown-mart` (esquina da Heddington), `?spawn=shop:shoppers-drug-mart`, `?spawn=shop:metro`.

Numeração: o número 0097 está reservado por outra tarefa em paralelo (Sake Bar Kushi/Sherwood Park) e o 0099 pela St Clair.

## Alternativas consideradas
- Afrouxar a regra para o mapa todo: descartado; mudaria áreas já aprovadas, e outras avenidas têm card próprio.
- Regenerar os 231 modelos antigos com malha única: descartado; reescreveria dezenas de MB de modelos aprovados. Fica como melhoria possível.
- Inventar nomes para lojas sem nome: descartado; proibido pelo AGENTS.md.

## Impactos e riscos
- **Carregamento:** mais modelos far carregados na abertura (415 landmarks carregados, eram 272) e até 72 modelos near em volta dela no trecho mais denso (eram 33).
- **Tamanho:** os 143 prédios somam 20,8 MB (near + far); o maior tem ~750 KB, abaixo do limite de 900 KB por modelo.
- **Desenho:** no ponto do print, 264 chamadas de desenho na main; 476 sem a junção de materiais e 304 com ela. Triângulos: 1,50 M antes e 1,45 M depois (perfil balanced, contêiner sem GPU).
- **Não medido:** FPS em celular real.

## Validação
- Teste novo em `tests/village-shops.test.js`: percorre todos os setores da Eglinton e falha se algum prédio voltar a ter a vitrine antiga.
- Testes JS: 532. Na execução completa, 2 falharam (texto de placa e detalhe do minimapa desatualizado); foram corrigidos e só os arquivos deles, mais o teste novo, foram repetidos, com sucesso.
- O importador reproduz os arquivos da main sem as mudanças desta spec.
- Capturas no jogo antes e depois, nos links de teste acima.

## Resultado
A Eglinton não tem mais loja com a fachada plana antiga, fora as exceções listadas acima.

- **Arquivos tocados:** `tools/select_street_shops.py`, `tools/data/street-shops.json`, `src/street-shops.js`, `src/village-shops.js`, `src/toronto-buildings.js` (`NO_SHOPFRONT`), `tools/landmarks/village-shops.mjs`, `tools/landmarks/build-landmarks.mjs`, `public/assets/landmarks/shop-*` (143 novos), `public/data/toronto-landmarks.json`, `public/data/toronto-city.osm.json`, `public/data/toronto-map-detail.json`, `public/data/toronto-context/*` (trecho da avenida), `tests/village-shops.test.js`.
- **Verificação:** teste novo de cobertura da Eglinton, testes JS passando após as 2 correções, capturas antes/depois.
- **Ficou de fora:** regenerar os 231 modelos antigos com malha única; regras para as outras avenidas (cards próprios); medição de FPS em celular real; a validação visual do dono.

## Notas posteriores
*(append-only)*
- 2026-12-22 · [0109](0109-yonge-e-sheppard.md): os modelos novos de vitrine perdem as normais e usam cores em bytes; os antigos não mudam.
