# 0177 · Costa oeste do lago: Ontario Place e a orla de Exhibition Place em terra firme

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-26
- **Área:** mapa-dados, render, performance
- **Depende de:** 0072 (lago, `shoreGround`, nível da água 75 m), 0074 (ilhas são buracos do lago; `islands[0]` e `[1]` são as ilhas da balsa), 0077 (terreno de 8 m)
- **Afeta:** 0072, 0133 (a orla sul do CNE), 0074 (ordem de `islands`), `public/data/toronto-waterfront.json`, `src/waterfront-geo.js`, `src/toronto-ground.js`
- **Specs lidas antes de começar:** 0072, 0074 (Centre Island), 0077, 0085, 0133, 0134

## Contexto
No jogo, Ontario Drive terminava dentro do lago: a rua e a calçada acabavam na água, com árvores, um poste, um semáforo e um prédio em pé sobre o lago aberto (foto do dono em 3669 m E, -2340 m N). O mesmo acontecia com Ontario Place inteiro e com a orla de Exhibition Place.

## Causa
Duas coisas somadas:

1. O polígono do lago (`water` em `toronto-waterfront.json`) nasceu na V6 só com a orla do porto (way OSM 22952597, a partir de x 4431) e era fechado a oeste por **uma reta em z 2359**. Tudo ao sul dessa reta, entre x 2431 e 4431, era "lago": a faixa de terra real até a costa (Lake Shore, gramados de Exhibition Place, Ontario Place) ficava sob a água. A oeste de x 2431 não havia lago nenhum (o chão ficava no nível do lago, sem água desenhada).
2. O HRDEM não tem terra para Ontario Place (ilha artificial) e para os parques de Humber Bay: a grade de 8 m guarda ali o nível do próprio lago (75 m), então mesmo fora do polígono a terra ficaria rente à água.

## Decisão
- `tools/build_west_shore.py` (`fetch` arquiva, `build` aplica; idempotente) pega as ways externas do relation do Lago Ontário (876180440, 22979208, 216862026, que se encadeiam até o início da orla do porto em x 4430,51) e o ilhéu de Ontario Place (way 22979210, membro interno do relation). Reescreve `shore`, `water` (orla + fechamento longe ao sul e a oeste) e acrescenta o ilhéu **ao fim** de `islands` (os índices 0 e 1 continuam sendo as ilhas da balsa). Arquivo-fonte em `tools/data/toronto-west-shore.osm-source.json.gz`; bloco `westShore` no JSON (`x0`, `x1`, hash do arquivo). A orla vai de x -812 (Humber Bay) a x 4431.
- `shoreGround` (`src/toronto-ground.js`): dentro de `westShore` (x entre `x0` e `x1`) e a menos de 500 m da orla, a terra nunca fica a menos de **1,2 m** acima do lago (`WEST_FREEBOARD`). Ontario Place e os parques de Humber Bay saem do nível do lago; terra com relevo real do HRDEM não muda.
- `createWater` (`src/waterfront-geo.js`) passa a indexar o contorno em faixas de 32 m em z e a recortar a orla em trechos com caixa. A orla nova tem 1200 pontos; sem o índice o carregamento do chão cresceria. Medido em Node sobre o terreno real: `shoreGround` 6,6 s antes, 0,7 s depois.

Verificação visual (câmera de revisão, `tools/review/ontario-place.mjs`): Ontario Drive continua em terra além do ponto da foto, Ontario Place aparece como ilhas com lagunas e a orla de Sunnyside, Humber Bay e Marilyn Bell Park tem água de verdade.

## Alternativas consideradas
- Cortar só a reta em z 2359 mais ao sul — descartada: a costa real é irregular (lagunas, causeway) e o resto do trecho oeste ficaria sem lago.
- Elevar o terreno inteiro de Ontario Place no arquivo `toronto-terrain.json` — descartada: o dado vem do HRDEM verificado; a elevação mínima é regra do jogo (como `FREEBOARD`), não dado do terreno.
- Muro de cais na orla oeste — descartada: a costa ali é gramado e pedra, não cais; o degrau é de 0,8 a 1,2 m e o corte do `shoreGround` já o fecha.

## Impactos e riscos
- O lago passa a ser desenhado também a oeste de x 2431 (Sunnyside, Humber Bay); antes era chão verde ao nível da água.
- Os prédios "pod" de Ontario Place ficam sobre a água (estão assim no OSM, sobre estacas): a base some no fundo do lago, como qualquer prédio sobre água.
- O PR 173 mexe no chão do CNE (x 3700 a 4100, z 1850 a 2300), ao norte da nova costa: sem sobreposição de arquivos de dados. O dado de `toronto-waterfront.json` muda só aqui.
- Memória/FPS: um polígono a mais de 1000 pontos na malha do lago; o custo do chão caiu.

## Resultado
Arquivos: `public/data/toronto-waterfront.json`, `tools/build_west_shore.py`, `tools/data/toronto-west-shore.osm-source.json.gz`, `tools/review/ontario-place.mjs`, `src/waterfront-geo.js`, `src/toronto-ground.js`, `tests/west-shore.test.js`. Testes: `npm test` passa (915 de 917, 2 pulados que já eram). Link de teste: `?spawn=3669,2340,3.14` (Ontario Drive, olhando para o sul).

## Notas posteriores
*(append-only)*
