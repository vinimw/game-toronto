# High Park Zoo · recintos, cercas e animais

A área do Zoo em Deer Pen Road deixa de ser só o contorno OSM com portão norte.
Agora tem os recintos reais, cercas, animais por recinto, abrigos baixos, placas
e o portão sul.

## Fontes

| Camada | Fonte | Fidelidade |
| --- | --- | --- |
| Contorno dos 9 recintos (`attraction=animal`) e cercas (`barrier=fence`) | OpenStreetMap, ODbL, mesmo snapshot de `tools/data/high-park-expanded.osm-source.json.gz` | Geometria mapeada |
| Espécie de cada recinto | [Friends of High Park Zoo · Master Plan, planta de demonstração de 28/01/2016](https://www.highparkzoo.ca/about/master-plan/final-presentation) | Rótulos da planta associados aos recintos OSM pela posição ao longo de Deer Pen Road |
| Lista atual de espécies | [Friends of High Park Zoo · Meet the Animals](https://www.highparkzoo.ca/visit-the-zoo/meet-the-animals), [Cidade de Toronto · High Park Zoo](https://www.toronto.ca/explore-enjoy/parks-gardens-beaches/zoos-farms/high-park-zoo/) | Confirmado |
| Acesso pelos portões norte e sul | [Friends of High Park Zoo · Visit the Zoo](https://www.highparkzoo.ca/visit-the-zoo) | Confirmado; posição exata do portão sul estimada |
| Celeiro das lhamas em toras | [Master Plan · Phase 1](https://www.highparkzoo.ca/about/master-plan/phase-1) | Acabamento em toras aplicado aos seis abrigos OSM; identidade de cada abrigo não confirmada |

`tools/extract_high_park_south.py` gera `src/high-park-zoo-osm.json` (só geometria).
A associação de espécies fica em `src/high-park-zoo.js`, separada dos dados geográficos.

## Disposição (do portão norte ao portão sul)

Lado nordeste de Deer Pen Road: renas (736298812), muflões (736298811),
carneiros-da-barbária (736298810), bisões (736298809) e emas no recinto
fechado pela cerca 1197716940.

Lado sudoeste: iaques (736300627), pavões na área de pequenos animais
(736300626), capivaras (736300625) e lhamas (736300624 e 736300623), junto ao
portão sul.

Pavões soltos aparecem também à beira do caminho, como no Zoo real.

## O que é ilustrativo

- Quantidade, pose e posição dos animais dentro de cada recinto.
- Lagos, montes de pedras, comedouros, abrigos extras e árvores internas. A planta
  de 2016 cita lagos para lhamas, capivaras, emas e iaques, montes de pedras para
  iaques, muflões e carneiros, e árvores dentro dos recintos. A posição de cada
  item é estimada.
- Gado Highland (West Highland cattle) está na lista atual, mas não aparece na
  planta de 2016. Nenhum recinto foi atribuído a ele até haver referência.
- A planta de 2016 é uma proposta. A atribuição pode ter mudado desde então,
  e a área de pequenos animais com pavões é a leitura menos segura.
- Desenho das placas, cores das bandeiras do portão sul e acabamento das cercas.
- A obra de Deer Pen Road anunciada para out/2026 a início de 2027 não aparece.

## Desempenho

Sem assets novos. Tudo é geometria procedural com cores por vértice.

- 5 draw calls para o Zoo inteiro: chão dos recintos, tela das cercas, lagos,
  placas (um atlas de canvas) e um lote único para animais, postes, abrigos e pedras.
- Cerca de 38 mil triângulos, montados em vários quadros pelo streaming
  (setor `high-park:zoo-exhibits`, raio de carga de 105 m).
- Bundle principal: +23 kB (+8 kB gzip).
- As cercas entram como obstáculos físicos depois do plantio, para não remover
  árvores. A câmera não colide com elas.
- O FPS em celular físico ainda precisa ser medido.

## Capturas

| | |
| --- | --- |
| ![Renas e ovelhas](high-park-zoo/1-renas-ovelhas.jpg) | ![Bisões](high-park-zoo/2-bisao.jpg) |
| ![Iaques](high-park-zoo/3-iaque-capivaras.jpg) | ![Lhamas](high-park-zoo/4-lhamas.jpg) |
| ![Emas](high-park-zoo/5-emas.jpg) | ![Portão sul](high-park-zoo/6-portao-sul.jpg) |
| ![Mobile, ovelhas](high-park-zoo/ovelhas-mobile.jpg) | ![Mobile, lhamas](high-park-zoo/lhamas-mobile.jpg) |
