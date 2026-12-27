# 0015 · Do High Park à estação High Park a pé (Toronto City Expansion V1)

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** mapa-dados, render, ui, performance, assets, build-tooling
- **Depende de:** 0001 (origem/projeção única, streaming por setores, HRDEM, colisões, regiões), 0005 (carregamento real), 0006 (arte da entrada norte), 0013 (pontos/barreiras do importador), 0014 (personagem intacta)
- **Afeta:** região `toronto` (`src/regions.js`, `src/scenes/load-region.js`, `src/map-loader.js`): deixa de ser a praça demonstrativa e vira a cidade real. Também `tools/import_toronto_city.py`, `public/data/toronto-city.osm.json`, `public/assets/north-entrance/high-park-station.glb`, `src/world.js` (cena Toronto: volumes da estação, colisão do portão, arte urbana), `src/local-map.js`, `src/game-state.js` (chegada persistente), `src/main.js` (objetivo), `tools/check-pages-dist.mjs` e o Review Export. O High Park fica igual ao da `main`.
- **Specs lidas antes de começar:** 0001, 0004, 0005, 0006, 0012, 0013, 0014

## Contexto
Pedido do usuário ("GAME LOVE — TORONTO CITY EXPANSION V1"): sair a pé pelo portal norte do High Park (Bloor St W × High Park Ave), seguir por ruas e calçadas reais e chegar à entrada externa da High Park Station (TTC Linha 2) pelo acesso da High Park Ave, e poder voltar. Mundo contínuo, sem troca de cena nem teletransporte. Sem downtown, Bloor inteira, metrô funcional, NPCs, reconstrução do parque ou redesenho da personagem.

## Auditoria (resumo)
- **Cena/regiões:** `SceneManager` troca cenas só por portal com `E`; a prévia ampliada (`?park=expanded`) é uma única cena `high-park`. O portal "Voltar a Toronto" (demo) continua; a expansão vive **dentro** da mesma cena.
- **Coordenadas:** uma origem só (`43.65235, -79.465`, equiretangular local, X leste, Z sul) em `geo.js` e no importador. O corredor usa a **mesma origem**; nada novo de projeção.
- **Recorte atual:** `high-park-expanded` termina em 43.65415 N (z = −200,38). A porta da estação já cai **dentro** dele (z ≈ −176), a 25 m da borda; ao norte da borda o mundo acaba (céu).
- **Terreno:** grade HRDEM 161×255 alinhada ao bbox WGS84; setores `high-park:col:row` dependem dela (o setor de chegada `high-park:4:0` é fixo). Mudar o bbox principal renumeraria tudo, então o corredor é uma **grade irmã** com o mesmo passo e as mesmas colunas, encostada na linha norte.
- **Streaming:** `WorldStreaming` com raios de carga e retenção, faixas (lanes) e pré-compilação; serve para os setores urbanos sem sistema novo.
- **Colisão:** `createWalkTest` (bbox + prédios/água OSM) + grade de obstáculos físicos (`world-obstacles.js`). Prédios do corredor entram pelo mesmo caminho.
- **Mapa:** `drawLocalMap` desenha todas as feições no bbox do mundo, sem distinção de área disponível.
- **Pages:** `check-pages-dist.mjs` recusa arquivos desconhecidos em `public/`; novos arquivos precisam entrar na lista.

## Fatos verificados (OSM + TTC)
- Página da TTC (estação High Park, "Entrances"): acesso da High Park Ave "on the west side of High Park Avenue travel 62 metres north of Bloor Street West, then continue west along the Bus Platform for 87 metres". Projeto Easier Access concluído em março de 2025: dois elevadores, sinalização, CCTV e "new main entrance structure and automatic sliding doors" (a render oficial mostra a entrada da **Quebec Ave**).
- OSM (consulta à API 0.6 em 2026-12-09, ODbL): nó `10949282305` `railway=subway_entrance`, `name=High Park Avenue`, `wheelchair=yes` em 43.6539281, −79.4666493 → local (−132,8; −175,7). Via `255411155` "High Park Bus Platform" liga (−53,3; −199,9), na calçada oeste da High Park Ave, até essa porta: **83 m** (TTC: 87 m). Calçada oeste `1447849675` da Bloor (−35,3; −141,5) até a plataforma: **62 m** (TTC: 62 m). Travessia sinalizada `719506065` (`crossing=traffic_signals`, `crossing:markings=ladder`) liga o portal à calçada norte pela perna oeste do cruzamento. Semáforo `50367550` no cruzamento.
- Prédios: `663018121` (`layer=1`, faixa coberta sobre a plataforma e bloco oeste da estação) e `663018120` (corpo leste). Muro `283881299` ao norte do laço dos ônibus.

## Decisão
1. **Dados do corredor, não da cidade.** Novo conjunto `high-park-station` (`public/data/high-park-station.osm.json`), gerado por `tools/import_station_corridor.py` de uma resposta arquivada da API OSM (`tools/data/high-park-station.osm-source.json.gz`), com a mesma origem. Faixa nova: 43.65415–43.65516 N × −79.4680…−79.4635 (≈ 363 × 112 m) ao norte da borda atual, mais os nós de rua (semáforos, travessias, entradas, pontos de ônibus, bike share, árvores) do trecho portal → estação. Prédios que cruzam a borda vêm com o contorno completo e substituem a metade recortada do recorte principal (mesmo `osmId`, mesmo índice).
2. **Terreno HRDEM irmão.** `tools/import_station_terrain.py` amostra o mesmo HRDEM 2 m nas mesmas colunas e passo da grade principal, 14 linhas ao norte; a linha compartilhada recebe exatamente os valores da grade principal (costura sem degrau). Em runtime, `composeTerrain` despacha `at(x,z)` para a grade certa.
3. **Ruas urbanas por dados.** `src/city-streets.js` desenha, só no corredor, asfalto com largura pelas faixas do OSM, meio-fio, calçadas nas linhas `footway=sidewalk`, faixas de pedestre onde `crossing:markings=ladder/lines`, postes semafóricos só nos nós `traffic_signals`, abrigos só em pontos `shelter=yes` (não há nenhum na zona) e bike share só onde mapeado. Sem comércio, interiores ou árvores inventadas.
4. **Prédios do corredor** usam o mesmo `makeFacadeBuilding` (fachadas modulares por shader, telhados inferidos) com alturas por `building:levels`; streaming em células urbanas de 96 m (`city:x:z`) com versão simplificada (volume sem detalhe) enquanto a célula não está ativa.
5. **Exterior da estação** como GLB próprio (`public/assets/north-entrance/high-park-station.glb`, junto dos outros GLBs de ambiente servidos por `acquireEnvironmentAsset`), gerado por `tools/art/build_high_park_station.mjs` (three + GLTFExporter, sem Blender disponível nesta máquina): volume baixo sobre o contorno OSM, cobertura plana em balanço sobre a plataforma de ônibus, portas de vidro de correr com caixilhos, letreiro HIGH PARK, placa TTC (círculo vermelho genérico com "TTC", sem logotipo copiado), corrimãos e meio-fio da plataforma. A porta é parede sólida (colisão pelo contorno OSM). **Aproximado:** cores, materiais, proporções das portas e posição do letreiro (sem foto verificada do acesso da High Park Ave).
6. **Gameplay.** Objetivo "Caminhe até a estação High Park" no cartão de missão; destino = ponto na plataforma 2,2 m a leste da porta (na via OSM). Ao chegar: objetivo concluído, rótulo flutuante "High Park Station · TTC Linha 2", registro em `progress.arrivals['high-park-station']` no save existente (memórias e álbum intocados). A personagem fica do lado de fora.
7. **Mapa:** área disponível (High Park + corredor) destacada; resto fora de área esmaecido com rótulo "fora da área"; nomes Bloor St W e High Park Ave; estação e destino marcados; norte para cima.
8. **Limite do corredor:** o mundo caminhável passa a ser o bbox principal ∪ bbox do corredor (mesma regra de borda que já existe no parque). Ao bater nessa borda dentro da cidade aparece um aviso "Esta parte de Toronto ainda não está no jogo". Nenhum obstáculo invisível novo.

## Revisão: cena Toronto (2026-12-09, pedido do usuário)
Depois da primeira implementação, o usuário pediu que a cidade real fosse a **cena Toronto**, onde o jogo começa, e não uma extensão do mundo do High Park. Ele confirmou a troca sabendo que ela abandona o "mundo contínuo sem troca de cena". A personagem começa "bem na entrada principal", junto ao caminho que leva à estação.

Esta revisão **substitui** as decisões 1, 2, 4 e 8 acima e o requisito de mundo contínuo. As decisões 3, 5, 6 e 7 continuam valendo, agora dentro da cena Toronto:

- **R1. Dados:** `tools/import_toronto_city.py` gera `public/data/toronto-city.osm.json` (dataset `toronto-city`) da mesma resposta OSM arquivada.
  - Recorte: 43.6532–43.655156 N × −79.468…−79.4635, cerca de 363 × 217 m, do portão do parque até o quarteirão da estação.
  - Mesma origem dos recortes do parque, então o portal do portão fica nas mesmas coordenadas nas duas cenas.
  - Ficam fora: o terreno irmão, os contornos que substituíam prédios recortados e os setores urbanos no streaming do parque.
- **R2. Chão plano:** a cena Toronto não usa HRDEM. Ao longo da rota a variação real é de −0,16 a +0,53 m, medida antes desta revisão.
- **R3. Cena:** a região `toronto` usa o loader `toronto-city`. A cena demonstrativa antiga continua como fallback (`?map=demo` ou falha nos dados).
  - `buildWorld` monta os prédios OSM direto, já que a área é pequena.
  - `src/toronto-scene.js` acrescenta:
    - meio-fio, faixas, semáforos, postes e bicicletário só do OSM;
    - as 14 árvores mapeadas (`natural=tree`), com colisão no tronco;
    - o portão real do High Park (`north-gate.glb`, spec 0006) com os mesmos pilares sólidos;
    - a estação (GLB), com volumes simples até carregar.
- **R4. Entradas:**
  - `start` fica na calçada da Bloor St W logo ao norte do portão principal, em (−29,2; −121,2), virada para a travessia semaforizada.
  - `high-park-gate`, a volta do parque, fica sobre o portal do portão (como na `main`), virada para a cidade.
  - O portal "Entrar no High Park" continua no portão. O High Park é idêntico ao da `main`.
- **R5. Objetivo e mapa:**
  - O objetivo, o rótulo e a chegada (`progress.arrivals`) passam a valer na cena Toronto.
  - O mapa mostra a cena inteira com a rota portão → estação, o destino e o portal.
  - A borda da cena é a borda dos dados, com o mesmo aviso de limite.

## Alternativas consideradas
- **Reimportar o recorte principal mais ao norte:** renumeraria a grade/setores do parque e traria a Bloor inteira (1,3 km); descartado.
- **Nova região com portal:** contraria "mundo contínuo, sem troca de cena".
- **Modelar a estação em Blender:** Blender não está instalado; o GLB sai de script versionado e reprodutível.
- **Mobiliário procedural nas calçadas:** proibido sem dado.

## Impactos e riscos
- +~2 arquivos pequenos de dados (dezenas de KB) na carga da prévia ampliada; o GLB da estação só baixa por streaming ao se aproximar.
- Substituir prédios recortados por contornos completos muda o visual de ~6 prédios na borda norte (para melhor).
- `createWalkTest` ganha um parâmetro opcional; chamadas antigas iguais.
- Save: novo campo dentro de `progress` (já existente e preservado); versão do save inalterada.
- Performance: setores urbanos e GLB devem caber no orçamento; medir High/Balanced desktop e Balanced/Low mobile emulado. Sem teste em aparelho físico.

## Resultado
A versão final é a da revisão **"cena Toronto"**. A primeira implementação, com o mundo contínuo emendado ao parque, ficou nos commits 3b3af8c a 6b8fa3d e foi substituída nos commits seguintes da mesma branch (`feat/park-to-station`, a partir de `origin/main` 961c8df). Diagnóstico geográfico, fontes, licenças e limitações estão em [`docs/HIGH_PARK_STATION.md`](../HIGH_PARK_STATION.md).

**O que vale agora:**
- O jogo abre na cena Toronto real (OSM `toronto-city`, 61 KB). A personagem nasce na calçada da Bloor St W, logo ao norte do portão principal do High Park.
- O caminho segue pela travessia semaforizada 719506065, pela calçada oeste da High Park Ave (61,3 m; a TTC diz 62 m) e pela plataforma de ônibus (83,2 m; a TTC diz 87 m) até a porta, que fica sobre o nó OSM 10949282305 e é sólida.
- A volta ao portão e o portal levam ao High Park, que é idêntico ao da `main`.
- O objetivo, o rótulo e a chegada persistente funcionam. As memórias e o álbum não mudaram, e o GLB da personagem está intacto.

**Caminhada real** (`tools/review/station-corridor.mjs`, PlayerController e câmera reais, W ou joystick emulado): ida de 162 m em cerca de 54 s; volta de cerca de 178 m em cerca de 60 s até o portal. Depois disso, a ferramenta clica em "Entrar no High Park" e espera o parque carregar. Os quatro perfis passaram, chegaram, entraram no parque e terminaram com 0 erros, 0 requisições com falha, 0 pop-ins e 0 paradas por colisão. O desvio máximo da rota foi de 0,85 m.

| Perfil | Ida: FPS / p95 / p99 (ms) | Volta: FPS / p95 / p99 (ms) | Draw calls máx. | Triângulos máx. | Heap JS máx. | Cena pronta |
| --- | --- | --- | --- | --- | --- | --- |
| desktop High | 59 / 16,8 / 16,8 | 58 / 16,8 / 33,3 | 172 | 0,41 M | 161 MB | 1,2 s |
| desktop Balanced | 60 / 16,7 / 16,8 | 60 / 16,8 / 16,8 | 136 | 0,41 M | 122 MB | 2,3 s |
| mobile Balanced (emulado, CPU 4×) | 60 / 16,8 / 16,8 | 60 / 16,8 / 16,8 | 109 | 0,40 M | 122 MB | 3,7 s |
| mobile Low (emulado, CPU 4×) | 60 / 16,8 / 16,8 | 60 / 16,8 / 16,8 | 89 | 0,22 M | 121 MB | 6,8 s |

A cena Toronto custa uma fração do parque: 0,2 a 0,4 M triângulos, contra 1,3 a 2,5 M na versão emendada ao parque. O FPS desktop fica limitado pelo vsync de 60 Hz. O High Park não mudou: os arquivos só do parque não têm diff contra a `main`, e as adições em `world.js` só valem com `dataset==='toronto-city'`.

**Testes:**
- `tests/toronto-city.test.js` (6 testes):
  - origem e proveniência;
  - região real com início e portal;
  - entrada da TTC;
  - rota caminhável com porta sólida;
  - mobiliário só do OSM;
  - chegada persistente.
- `tools/test_import_toronto_city.py` (3).
- Os testes existentes de cena continuam usando a praça demonstrativa como fallback.
- `npm test` passa com 248 testes JS e os testes Python, e `npm run build` e `tools/check-pages-dist.mjs` passam.

**Evidências:** `node tools/review/station-export.mjs [--target URL]` gera `artifacts/reviews/station-corridor-review.zip`, fora do Git, com:
- o vídeo portão → estação → portão → High Park (desktop High);
- 11 capturas desktop High e 3 mobile Balanced;
- JSON de métricas e proveniência, o diagnóstico e o `index.html`.

**Achados e limitações:**
- O gancho de revisão `aimExplorationReview` (de antes desta spec) não girava `view.yaw`. Foi corrigido.
- O segundo pilar do portão (0006) fica sobre a calçada OSM, e a rota passa pela abertura de pedestres.
- O projeto não tem favicon (`/favicon.ico` dá 404, também na `main`).
- A cena é plana.
- Não há foto verificada da entrada da High Park Ave.
- Os celulares foram só emulados; nenhum aparelho físico foi testado.

## Notas posteriores
*(append-only)*
- 2026-12-09: [0016](0016-borda-do-high-park-vista-de-toronto.md) acrescenta à cena Toronto as árvores do High Park (mesmo posicionamento do parque) e um letreiro de tijolo "HIGH PARK" ao lado do portão. As 6 árvores mapeadas junto ao portão passam a usar os modelos do parque. A rota continua livre; os triângulos sobem de cerca de 0,4 M para 0,87 M.
- 2026-12-09: a iteração 3 da [0016](0016-borda-do-high-park-vista-de-toronto.md) troca o portal da cena Toronto real, antes um círculo de 5,3 m na passagem de pedestres (R4), por uma aura azulada no arco principal do portão: encostar nela oferece "Entrar no High Park". A entrada de volta do parque (`high-park-gate`) não mudou; a praça demonstrativa mantém o portal por raio.
- 2026-12-10: a [0017](0017-ruas-e-predios-de-toronto-realistas.md) troca a arte das ruas e dos prédios da cena Toronto: asfalto, calçadas e pintura pelas tags, mobiliário de Toronto nos nós mapeados (decisão 3 estendida a lojas, paraciclos, bancos, lixeiras e correio, sempre com dado) e prédios por tipo com andares e partes do OSM. A rota, as larguras e as colisões não mudaram.
- 2026-12-10: [0018](0018-bloor-ate-keele-e-dundas-west.md) amplia o recorte jogável para leste pela Bloor St W até Keele e Dundas West, com o entorno carregado por setores de 200 m. A chegada à High Park Station passa a ser a primeira de três (`progress.arrivals`); o portão, o portal e a estação High Park não mudaram.
- 2026-12-10: a iteração "elevação e calçadas" da [0018](0018-bloor-ate-keele-e-dundas-west.md) substitui a decisão R2 (chão plano). A cena Toronto passa a usar o HRDEM, com o mesmo zero do parque. Ao redor do portão a mudança fica abaixo de 0,5 m; em Keele a Bloor desce 12 m.
- [0123](0123-postcard-da-memoria-da-cama.md): o jogo passa a começar em casa, na Parkwood; o primeiro objetivo é o lugar não visitado mais próximo.
- 0210: o High Park ampliado passa a ser o padrão (sem `?park=expanded`); `?park=basic` abre o recorte pequeno.
