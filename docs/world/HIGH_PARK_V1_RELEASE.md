# High Park V1 · relatório de encerramento

O recorte expandido existente usa [OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL) e HRDEM. O passe de encerramento mantém a bbox, o raster, os caminhos e as implantações anteriores. O teste de cobertura verifica cada célula HRDEM uma vez e a concordância de amostras na grade de chunks. O audit de navegação e tráfego do Review Export complementa esse teste.

## Cobertura

A entrada norte, o Nature Centre, o conjunto esportivo, Cherry Hill, Grenadier Pond, Maple Leaf Gardens, Grenadier Café e a parada do Trackless Train reutilizam os modelos e superfícies aprovados. O trem permanece estático. A documentação municipal contém um diagrama de serviço e paradas, sem um itinerário digital verificado, e nenhuma via nova foi desenhada para o trem. [Documento municipal](https://www.toronto.ca/legdocs/mmis/2026/gg/bgrd/backgroundfile-284637.pdf#page=4)

As áreas do Zoo (OSM 23661410) e do Jamie Bell (OSM 203862363) são extraídas do mesmo snapshot preservado. O Zoo possui identificação externa junto a Deer Pen Road. Os recintos individuais e a visita interna ficam fora da V1. Jamie Bell tem identificação e silhueta simplificada de torres, coerente com a descrição municipal. As posições das torres dentro do contorno são ilustrativas. Exteriores são setores próprios, carregados por distância. Não são um inventário de equipamentos. [Parque e playground](https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/high-park/) · [Animal Display](https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/zoos-farms/high-park-animal-display/)

A iluminação usa gradiente de primavera e névoa mais longa na base expandida. As zonas de solo e via usam o mesmo acabamento, com intensidade maior nos corredores artísticos. A entrada mantém seus materiais e configuração própria em proximidade. Copa, água, fundações e canteiros característicos permanecem como antes.

## Evidências e limites

- O percurso norte–sul usa os nós OSM, do portão e setor esportivo a Deer Pen Road, até o acesso externo próximo a Jamie Bell. O JSON do Review registra distância, setores, pontos alcançados e o vídeo desktop. As rotas prévias cobrem também West Road, Cherry Hill, café, lago e jardins.
- World Streaming registra separadamente a validação funcional e o vídeo. Uma divergência de cor após a codificação é mantida como aviso de evidência com motivo e tolerância original. Falhas em movimento, ativação, descarregamento, cache, recuperação ou persistência continuam bloqueantes. A lista de setores inteira consta no JSON. O overlay resume a contagem para reduzir ruído visual no vídeo.
- As células de paisagismo antecipam a solicitação de carga em 12 m. Ativações em campo de visão são indícios para inspeção, sem equivalência automática a uma alteração perceptível.
- A auditoria de caixas, o mapa e a montagem dos chunks não certificam acessibilidade física do parque. Os 14 casos de fundação extrema permanecem sinalizados. Os testes mobile usam Chromium emulado.
- O estado de aceite deve ser lido de `metadata.json`, `connected-exploration.json` e `world-streaming.json` do ZIP da mesma revisão. O álbum e a persistência são avaliados pela suíte de memória. Evidências rejeitadas não são tratadas como validadas.

## Contrato para Toronto

Dados geográficos e ligações entre regiões usam latitude e longitude WGS84. Cada região preserva sua origem, bbox e posição local em metros (X leste, Z sul). `latLonToLocal`, `localToLatLon` e `reprojectLocal` convertem pontos entre origens sem misturar os planos locais. Para recortes urbanos maiores, a escolha de projeção e datum deve ser verificada antes da importação. O HRDEM conserva a elevação absoluta em metadados e o render usa a base vertical da região.

O portal norte já liga dois IDs estáveis pelo SceneManager e usa um ponto WGS84 compartilhado. A Toronto atual permanece DEMO. A futura região urbana pode resolver a entrada para uma calçada verificada, mantendo a transição em sessão e o estado do jogador. Chunks e respectivos IDs são derivados do recorte ativo. O streaming pode receber manifestos de outras regiões, e a interface do mapa pode projetar bbox e pontos pelo mesmo contrato. Uma visão cartográfica metropolitana ainda não foi implementada.

## Resultado da revisão de encerramento

O Review Export de `2f777a1` terminou com status `complete`, 120 capturas e ZIP íntegro. O baseline `f9167f9` teve SHA-256 verificado. Passaram build, 109 testes, validação cartográfica, implantação, streaming desktop/mobile/recuperação, touch, câmera, controles, memórias e álbum. A compilação separada para `/game-toronto/` passou.

O trajeto norte–sul percorreu 1.765 m e atingiu os 141 segmentos nas duas execuções. O Chromium mediu 59,3 FPS desktop e 59,9 FPS no mobile emulado, com p95 de 16,8 ms. Em Balanced, as poses das quadras e Cherry Hill registraram 66 e 78 draw calls, respectivamente, e cerca de 24,5 MiB de texturas e sombras estimadas.

O vídeo auxiliar mobile passou com os mesmos limites de quadro. O baseline havia rejeitado uma comparação de cor do vídeo codificado. A nova execução confirmou separadamente o descarregamento, retorno, cache e persistência, além do vídeo.

Neste ensaio, a antecedência maior das células de paisagismo não reduziu os contadores dos percursos anteriores. Permaneceram três ativações em campo de visão no percurso norte desktop, quatro no corredor oeste desktop e duas no oeste mobile. Os setores detectados foram `north-corridor`, `arrival-planting`, `north-sports-grove-0`, `west-road-corridor`, `west-bank-planting`, `west-cherry-cafe-grove-0` e `cherry-trail-planting`. A rota norte–sul teve três ativações desktop e nenhuma no mobile emulado. O JSON preserva os eventos para inspeção e a avaliação perceptual em aparelho físico continua pendente.

Arquivos principais em `artifacts/reviews/latest/`: `report.html`, `metadata.json`, `connected-exploration.json`, `world-streaming.json` e `high-park-north-south-connected.webm`. O pacote fica em `artifacts/reviews/game-love-review.zip`.
