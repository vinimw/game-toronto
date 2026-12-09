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

Arquivos principais em `artifacts/reviews/latest/`: `report.html`, `metadata.json`, `connected-exploration.json`, `world-streaming.json` e `high-park-north-south-connected.webm`. O pacote fica em `artifacts/reviews/toronto-live-review.zip`.

## Final fix · navegação e acabamento

A execução posterior ao baseline 89bf461 corrige o terreno que escondia a água no ponto X=-442/Z=473, preserva a colisão e acrescenta diagnóstico com ID OSM. Também trata fachadas genéricas prioritárias, a transição superficial da entrada, o assentamento do pavimento nas encostas e as conexões externas do Zoo e Jamie Bell. O inventário de árvores e a arquitetura de streaming permanecem intactos.

Consulte [a auditoria e as limitações](../art/high-park-final-fix.md). `navigation-final-fix.json` registra os quatro testes de margem em teclado/touch, 1×/15×; a execução final deve ter commit correspondente e Git limpo. Resultados históricos acima não representam automaticamente esta execução: os resultados atuais estão no metadata do novo ZIP e no relatório agregado de avaliação. O fechamento artístico continua sujeito à inspeção das imagens, especialmente aos modelos ainda simplificados do sul e às construções de contexto.

## Candidato a lançamento · evidências de aceitação

Baseline local `high-park-final-fix-evaluation.zip`, SHA-256 `7343e525772a7071450f0a87c50d55c9938e02136a0faac9fa760bb8fe14868d`, com export limpo do commit `7d01fe2`. O baseline de comparação visual é o Review Export desse mesmo commit.

Jamie Bell recebe mais cobertura de torres e detalhes de cordas nas passarelas. A silhueta usa como referências a [descrição municipal](https://www.toronto.ca/explore-enjoy/parks-recreation/places-spaces/beaches-gardens-attractions/high-park/) e o [projeto de reconstrução](https://jrstudio.ca/project/jamie-bell-adventure-playground-castle). A disposição das peças permanece estilizada. Zoo e playground recebem vegetação baixa junto aos acessos, restrita ao contorno e afastada dos caminhos. A [documentação de Deer Pen Road](https://www.highparkzoo.ca/about/master-plan/phase-2) confirma recuperação paisagística e distingue obras em curso de estruturas concluídas. O modelo segue a composição de primavera, e a localização de estruturas adicionais do Zoo ainda precisa de confirmação cartográfica.

A antecipação dos corredores e do jardim aumenta o tempo disponível para montagem. Os contadores continuam ativos e a telemetria registra visibilidade, posição e tempo da montagem. O vídeo a 1× registra o percurso e permite avaliar a percepção em gameplay. As alterações de velocidade e gravação impedem usar os máximos de frame como comparação isolada de custo do renderer. Celulares físicos continuam pendentes.

## Integração de jogabilidade

O registro físico associado à cena usa uma grade de 8 m e consultas por círculo e caixa orientada. Árvores e rochas grandes registram uma aproximação da área sólida a partir das posições e escalas do mundo. A geometria da copa fica no sistema da câmera. A visibilidade por LOD não controla o registro. O pavimento, os pilares já bloqueados, os contornos OSM e o terreno HRDEM preservam os contratos anteriores. Ramos baixos, cercamentos estilizados e a cobertura exata de todas as árvores autorais ainda precisam de inspeção individual.

A base do gramado agora é o material compartilhado do terreno HRDEM, inclusive sob o portal. A entrada mantém o tratamento próprio de calçadas e asfalto, as árvores e as sombras. O terreno recebe as sombras diretamente. Na entrada, a cena espera pelos setores próximos antes de sair da transição. O Review Export registra a prontidão dessa apresentação inicial separadamente da montagem durante a exploração.

Character V2 usa geometria original gerada em Three.js e articulações hierárquicas. A animação combina cadência baseada na velocidade efetiva, flexão analítica das pernas e correção de apoio pela superfície HRDEM. É um rig procedural, sem asset Blender/GLB, skinning ponderado ou simulação de tecido. A luz da entrada projeta sombra direcional. Fora de sua área de sombra, o rig usa sombra de contato suave ajustada à inclinação.

Os seis contornos existentes dentro do Zoo recebem tratamento de madeira estilizado. Os volumes são OSM, e suas identidades individuais continuam indeterminadas. A documentação da [fase 1 do Zoo](https://www.highparkzoo.ca/about/master-plan/phase-1) confirma o edifício principal, mas não vincula um identificador cartográfico a ele. O portão e os caminhos verificados continuam como referência de chegada. A arquitetura do Zoo não está validada para receber o selo Release Candidate.
