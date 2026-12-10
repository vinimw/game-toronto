# 0015 · Do High Park à estação High Park a pé (Toronto City Expansion V1)

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** mapa-dados, render, ui, performance, assets, build-tooling
- **Depende de:** 0001 (origem/projeção única, streaming por setores, HRDEM, colisões, regiões), 0005 (carregamento real), 0006 (arte da entrada norte), 0013 (pontos/barreiras do importador), 0014 (personagem intacta)
- **Afeta:** `tools/` (novo importador do corredor e do terreno), `public/data/` (2 arquivos novos), `public/assets/north-entrance/high-park-station.glb` (GLB novo), `src/map-loader.js` (carga e fusão do corredor), `src/high-park-terrain.js` (terreno composto), `src/world.js` (canWalk com área extra, ruas urbanas), `src/high-park-streaming.js` (setores urbanos), `src/movement.js` (`createWalkTest` aceita áreas), `src/local-map.js` (mapa), `src/game-state.js` (chegada persistente), `src/main.js` (objetivo), `src/preload-plan.js`, `tools/check-pages-dist.mjs`, Review Export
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
Implementada em quatro commits na branch `feat/park-to-station`, a partir de `origin/main` 961c8df. Diagnóstico geográfico, fontes, licenças e limitações estão em [`docs/HIGH_PARK_STATION.md`](../HIGH_PARK_STATION.md).

**Critérios de aceite:**
- A personagem sai a pé pelo portal, atravessa a Bloor na travessia semaforizada 719506065, sobe a calçada oeste da High Park Ave (61,3 m; a TTC diz 62 m) e segue a plataforma de ônibus (83,2 m; a TTC diz 87 m) até a porta.
- A porta fica sobre o nó OSM 10949282305. Ela é sólida, e a personagem volta ao parque pelo mesmo caminho.
- O mundo é contínuo: mesma origem e mesmo streaming, sem troca de cena nem teleporte.
- O objetivo, o rótulo e a chegada persistente funcionam. As memórias e o álbum não mudaram, e o GLB da personagem está intacto.

**Caminhada contínua** (`tools/review/station-corridor.mjs`): PlayerController e câmera reais, W ou joystick emulado, mirando a câmera nos pontos da rota. Ida de cerca de 179 m (desde o ponto de chegada do portal, no sul) e volta de cerca de 201 m (até a entrada norte do parque). Todos os perfis chegaram, voltaram, gravaram a chegada e terminaram sem erros de console nem requisições com falha.

| Perfil | Ida: FPS / p95 / p99 (ms) | Volta: FPS / p95 / p99 (ms) | Draw calls máx. | Triângulos máx. | Heap JS máx. | Pop-ins |
| --- | --- | --- | --- | --- | --- | --- |
| desktop High | 58 / 16,8 / 33,3 | 58 / 16,8 / 33,4 | 379 | 2,49 M | 301 MB | 0 |
| desktop Balanced | 60 / 16,8 / 16,8 | 60 / 16,7 / 16,8 | 362 | 1,92 M | 259 MB | 1* |
| mobile Balanced (emulado, CPU 4×) | 50 / 33,4 / 50,1 | 48 / 33,4 / 50,0 | 215 | 1,73 M | 248 MB | 0 |
| mobile Low (emulado, CPU 4×) | 51 / 33,4 / 50,0 | 55 / 33,3 / 49,9 | 172 | 1,31 M | 252 MB | 1* |

\* O pop-in ocorreu nos primeiros 270 ms após a chegada pelo portal, em setores do parque (`high-park:forest:-320:-320`, `high-park:north-corridor`/`park-dressing:0:-1`). Nenhum veio de setor urbano, e a contagem de pop-ins do parque é igual à da `main` (abaixo). O desvio máximo da rota na ida foi de 0,85 m. Na volta, o último trecho vai além da rota até a entrada do parque, por isso a métrica sobe para cerca de 22 m. A elevação percorrida varia de −0,16 a +0,53 m. Paradas por colisão: 0 em todos os perfis. A segunda rodada, a do export, também passou nos quatro perfis. Teve FPS igual ou até 9 acima, os mesmos picos de draw calls e triângulos e o mesmo padrão de pop-ins, e o heap JS chegou a 368 MB no mobile Balanced emulado.

**Não regressão do High Park** (`tools/review/station-park-baseline.mjs`: mesmas poses encenadas, desktop 1280×720, duas rodadas, `origin/main` × branch): FPS de 59,2 a 60,3 nos dois lados, p95 e p99 iguais (16,7–16,8 ms) e pop-ins idênticos aos da `main` nas quatro poses. As draw calls sobem só onde a cidade entra no enquadramento:
- portal sul, olhando ao norte: 292 → 326;
- entrada norte: 128 → 217;
- Grenadier: 93 → 116, por causa dos volumes distantes.

Os triângulos variam até +0,4 M nessas poses. O FPS desktop fica limitado pelo vsync de 60 Hz, então a margem de GPU não aparece nesse número.

**Streaming:** a estação fica `massing` à distância e `detailed` perto. As ruas carregam a 150 m. As células urbanas mostram volumes simples até serem ativadas. As lanes urbanas entram no pré-carregamento do portal norte. Os dados extras somam cerca de 122 KB: 35 KB de OSM, 5 KB de terreno e 82 KB de GLB.

**Testes:** `tests/station-corridor.test.js` (8 testes) e `tools/test_import_station_corridor.py` (3). `npm test` passa com 250 testes JS e 9 Python, e `npm run build` e `tools/check-pages-dist.mjs` passam.

**Evidências:** `node tools/review/station-export.mjs [--target URL]` gera `artifacts/reviews/station-corridor-review.zip`, fora do Git, com:
- o vídeo contínuo portal → estação → volta (desktop High);
- 11 capturas desktop High e 3 mobile Balanced;
- JSON de métricas e proveniência, o diagnóstico e o `index.html` do relatório.

**Achados e limitações:**
- O gancho de revisão `aimExplorationReview` (de antes desta spec) não girava `view.yaw`, então a mira não mudava a direção de caminhada. Foi corrigido.
- O segundo pilar do portão norte (0006) fica sobre a calçada OSM, e a rota passa pela abertura de pedestres.
- Não há foto verificada da entrada da High Park Ave, e as alturas da estação são estimadas.
- Os celulares foram só emulados; nenhum aparelho físico foi testado.
- Blender não estava disponível: o GLB é gerado por script.

## Notas posteriores
*(append-only)*
