# 0077 · Midtown: Eglinton e St Clair West pelo TTC (Toronto V11)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-19
- **Área:** mapa-dados, transporte (metrô), streaming, render, colisão, ui, performance
- **Depende de:** 0019 (corredor V4 e metrô), 0068 (chegadas seguras do metrô), 0043, 0072–0076 (waterfront e ilhas: nada muda nelas)
- **Afeta:** `ttc-network.js`, `metro.js`, `tools/toronto_corridor.py`, `tools/import_toronto_city.py`, `tools/fetch_toronto_midtown.py` (novo), `tools/extend_terrain_midtown.py` (novo), `public/data/toronto-terrain.json`, `toronto-city.osm.json`, `toronto-context/*`, `toronto-ground.js`
- **Specs lidas antes de começar:** INDEX, 0019, 0068, 0076

## Contexto
Task V11 do board (issue #46): levar o metrô ao Midtown, com acessos reais e caminhos a pé da estação até as áreas dos próximos marcos (The Parker e 122 Broadway Ave, a escola EC Toronto em 124 Eglinton Ave W, e 6 Parkwood Ave), sem fachadas detalhadas, interiores nem economia nova.

## Decisão
### A. Onde fica cada coisa (verificado no OSM / Nominatim, 2026-12-19)
| Lugar | WGS84 | Estação mais próxima |
|---|---|---|
| Eglinton Station (Line 1, Yonge) | 43.7055, −79.3992 | — |
| The Parker (Redpath Ave) | 43.7103, −79.3941 | Eglinton, ~650 m a pé |
| 122 Broadway Ave | 43.7110, −79.3923 | Eglinton, ~800 m a pé |
| EC Toronto, 124 Eglinton Ave W | 43.7061, −79.4025 | Eglinton, ~300 m a oeste |
| 6 Parkwood Ave | 43.6852, −79.4099 | **St Clair West** (Line 1, ramal Spadina), ~550 m |

A issue fala em "Parkwood/St. Clair": a estação que serve 6 Parkwood Ave é **St Clair West** (no ramal Spadina da Line 1), não a St Clair da Yonge (1,4 km a leste). Usamos St Clair West.

### B. Rede do TTC
1. A Line 1 vira o "U" real: St Clair West, Dupont, Spadina, St George, …, Union, King, Queen, Dundas, College, Wellesley, Bloor–Yonge, Rosedale, Summerhill, St Clair, Davisville, Eglinton. A Line 2 ganha Bay e Bloor–Yonge a leste de St George. Bloor–Yonge passa a ser baldeação ativa; Spadina continua desligada (St Clair West fica na Line 1 depois de St George, e as rotas mantêm a baldeação aprovada em St George).
2. Só viram destino as estações com área de chegada jogável: **Eglinton** e **St Clair West** (além das 16 de antes). As outras entram no mapa esquemático como "not part of this walk" (desativadas), como já acontece.
3. A viagem continua sendo a mesma transição esquemática dentro do mesmo mundo (sem simulação de trem): os setores em volta da chegada são construídos primeiro e ela sai na calçada, na frente da entrada principal. A rota mais curta (BFS por paradas) leva de St George a Eglinton por Bloor–Yonge, e de St George a St Clair West pela Line 1 (Spadina, Dupont).

### C. Mesmo mundo, mesma origem
4. O Midtown entra no mesmo mundo de Toronto (mesma origem da High Park, X leste / Z sul, grade de setores de 200 m). Isso evita reprojeção e mantém mapa, streaming, colisão e metrô como já funcionam. Ruas que definem os setores jogáveis (novos eixos em `toronto_corridor.AXES`, com faixa de latitude para ruas norte–sul): Yonge St e Eglinton Ave (W até a EC Toronto, E até Redpath), Redpath Ave, Broadway Ave e Holly/Lillian quando servirem de ligação; St Clair Ave W, Spadina Rd e as ruas até Parkwood Ave. Os setores ficam a até 180 m dessas ruas (a mesma regra do V4), em duas manchas separadas (Eglinton e St Clair West), sem ligação a pé com o centro.
5. **Terreno:** a grade do HRDEM (8 m) cresce para o norte até 43,7135 (≈ 520 linhas, a largura toda), com a mesma fonte e datum. As linhas novas ficam no arquivo em formato compacto (Uint16 em base64, `northRows`), expandido por `torontoGround` antes de validar, para não somar ~4 MB de JSON.
6. Entradas das estações: nós `railway=subway_entrance` do OSM, com a entrada principal sendo a acessível do nível da rua. Registro e chegada calculados pelo mesmo `station_registry`.

### D. Fora do escopo
Fachadas detalhadas de The Parker, 122 Broadway, EC Toronto e Parkwood (V12, V13, V13.1, V14), interiores, memórias, economia, trens, Line 5 Eglinton como linha jogável.

## Alternativas consideradas
- **Região separada (outra cena) para o Midtown** — evitaria crescer o terreno, mas exigiria troca de cena no metrô (hoje a viagem é no mesmo mundo) e duplicaria o carregador da cidade. Descartada.
- **Segunda grade de terreno só para o Midtown** — mais leve, mas muitas funções usam a grade única (`get`, `xAt`, tiles, prédios, trincheiras). Arriscado demais para esta task.
- **Chão plano no Midtown (sem estender o HRDEM)** — o Midtown fica 30–50 m acima do lago; plano ficaria errado. Descartada.
- **St Clair (Yonge) para Parkwood** — a 1,4 km; St Clair West está a ~550 m.

## Impactos e riscos
- Terreno com ~2 milhões de células (era 1,27 milhão): mais memória e carregamento. O formato compacto limita o arquivo; medir no fim.
- Novos setores jogáveis só no norte: não mudam os existentes. Testes de regressão de metrô, balsa e ilhas precisam continuar passando.
- Alturas dos prédios: o 3D Massing da Prefeitura (zip de 81 MB) **não** foi baixado sem permissão; as alturas vêm de `height`/`building:levels` do OSM ou da estimativa padrão do importador.

## Resultado
**Dados**
- `tools/fetch_toronto_midtown.py` (novo): 25 tiles da API do OSM em duas caixas (Eglinton e Parkwood), 49 537 elementos → `tools/data/toronto-midtown.osm-source.json.gz`; árvores de rua da Prefeitura (alas 08 e 12), 15 448 → `toronto-midtown-trees.json.gz`.
- `tools/extend_terrain_midtown.py` (novo): +522 linhas do HRDEM ao norte (até 43,71356), grade 1411 × 1422 (2,0 M células), 0 células vazias, alturas 75–191 m. O arquivo passou de 6,7 para 8,7 MB graças ao `northRows` compacto (o JSON simples teria ~11 MB). `expandTerrain` em `toronto-ground.js` monta a grade; `maxCells` 2 300 000.
- Importador: fonte Midtown mesclada **por baixo** das antigas (`merge_sources(..., under=)`: os arquivos antigos vencem onde se sobrepõem), eixos com faixa de latitude, busca de setores até o norte do terreno, `terrainBox` lido do próprio terreno, Centreline comparada só dentro da caixa do seu extrato (0,971; antes 0,969). Setores: **417 jogáveis** (348 antes; +69 no Midtown), 669 no total.
- Estações (OSM `railway=subway_entrance`): **Eglinton**, principal 392509130 "Yonge St Entrance" (wheelchair=yes), mais 5 entradas; **St Clair West**, principal 209248121 "St. Clair Av West, North Entrance" (wheelchair=yes), mais 2. Chegada a 2,4 m da entrada, voltada para ela.

**Jogo**
- `ttc-network.js`: Line 1 em U completa (21 estações), Line 2 com Bay e Bloor–Yonge; Bloor–Yonge baldeação ativa; Spadina segue desligada (as rotas mantêm St George; ver item 1 da Decisão). Union → Eglinton: Line 1 direto; High Park → St Clair West: Line 2 até St George, Line 1 até St Clair West.
- `metro.js`: `REMOTE_STATIONS` (Eglinton, St Clair West nunca ficam escondidas pela opção "só estações alcançadas a pé", porque não dá para chegar a pé); o mapa esquemático mostra a Line 1 inteira; estações não construídas aparecem como "not part of this walk".
- `toronto-objectives.js`: duas descobertas novas (Eglinton, St Clair West); `local-map.js`: dois distritos (Midtown · Yonge & Eglinton; Midtown · St Clair West · Parkwood).
- `main.js`: o rótulo flutuante da estação dizia "Line 2 Bloor–Danforth" para todas; agora mostra a(s) linha(s) da própria estação.

**Verificação**
- `npm test`: 408 passam, 0 falham (novo `tests/midtown.test.js`: rotas e registro, terreno expandido e alturas reais em Eglinton/St Clair West, setores jogáveis e **conectividade a pé** pelas ruas/calçadas mapeadas de cada estação até The Parker, 122 Broadway, 124 Eglinton W e 6 Parkwood). Testes antigos ajustados às contagens (16 → 18 estações, grade 900 → 1422 linhas).
- `python3 -m unittest tools/test_import_toronto_city.py`: 8 OK. `npm run build` e `PAGES_BASE_PATH=/game-toronto/ npm run build` OK; `check-pages-dist`: verificado.
- Navegador (desktop, painel interno): viagem real de Union a Eglinton pelo modal (chegada "Arrived at Eglinton.", na calçada diante da porta com o portal azul); St Clair West; vistas aéreas de Yonge–Eglinton e de St Clair Ave W; mapa com o distrito Midtown e a descoberta marcada. Desempenho em Eglinton: p95 6,2 ms (p50 6,1), 142 draw calls, 1,49 M triângulos desenhados (3,09 M na cena).

**Limitações / não verificado**
- Alturas do Midtown vêm do OSM (`height`/`building:levels`) ou da estimativa padrão: o 3D Massing (zip de 81 MB) não foi baixado sem permissão do usuário.
- Celular, Safari e controles touch numa estação nova: não testados (item do checklist do dono).
- Três arquivos de contexto antigos (`toronto_27..29_-12`) mudaram 1 cm num ponto de corte, porque agora existe o setor vizinho ao norte; sem efeito visível.
- Na chegada de Eglinton há uma faixa de grama entre a porta e a calçada (o OSM não mapeia o piso ali).
- Line 5 Eglinton (LRT) não entra; não há trem simulado.

## Notas posteriores
- 2026-12-19 — **Revisão 1 (pedido do usuário: Eglinton e The Parker "bem por fora")**. Comparação com o OSM, a vista de satélite e o Street View (só como referência visual; nada de imagem ou malha do Google entra no jogo):
  - *Problemas*: (a) as torres de vidro recentes (eCondos, E2, eCentral, 2221 Yonge, Quantum, CityLights, The Parker, 223 Redpath…) saíam com a fachada bege de laje dos anos 60, a única que o jogo dava a prédios residenciais; (b) o canteiro de obras da esquina SO de Yonge & Eglinton (`landuse=brownfield`) e os de Redpath/Broadway (`construction`) eram gramado; (c) as áreas pavimentadas do OSM só valiam no distrito da CN Tower e na orla, e o pátio de Canada Square diante da entrada do metrô era grama; (d) Canada Square (2190 Yonge), prédio de concreto de ~5 andares com a entrada da estação, saía como sobrado de tijolo de 2 andares (o OSM não tem andares).
  - *Decisão*: (1) tabela `MIDTOWN_REFERENCE` (`toronto_corridor.py`), por id do OSM, com o material (e andares onde faltam) conferido no Street View/satélite; só preenche chaves que o OSM não tem. (2) Fachada nova `condo` para torres residenciais com `building:material=glass`: vidro claro do piso ao teto, borda de laje branca a cada andar e varandas de vidro (as torres residenciais de vidro de qualquer área passam a usá-la; as de escritório continuam com o curtain wall de 0019). (3) No Midtown (caixas de `fetch_toronto_midtown.py`), as áreas pavimentadas do OSM passam a valer, e `landuse=commercial/retail` vira piso de concreto (abaixo dos gramados mapeados) e `construction/brownfield` vira terra.
  - *Alternativas*: regra só por altura (≥ 25 andares = vidro) — rejeitada: as torres de concreto dos anos 70 de Tower Hill/Heath St (34 andares) viravam vidro; baixar o registro de prédios da Prefeitura com ano de construção — precisa de download (permissão) e não cobre condomínios.
  - *Resultado*: `MIDTOWN_REFERENCE` com 11 torres de vidro e o bloco de Canada Square (parte 114719303: 5 andares de concreto; a parte de escritório de 7 andares atrás segue de vidro escuro, como no Street View); fachadas novas `condo` (vidro residencial) e `concrete` (pré-moldado dos anos 70, térreo envidraçado); no Midtown, 70 áreas de piso novas (40 de concreto comercial, 30 de terra), as praças do OSM, um pátio de 6 m em volta de prédios comerciais/escritórios/estação e o passeio de concreto de 12 m a partir do eixo de Yonge/Eglinton (ruas `primary`/`secondary`). Os dados mudam só em setores do Midtown (52 arquivos; nenhum setor antigo). `npm test` 409/0 (teste novo em `midtown.test.js`), importador 8 OK, os dois builds e `check-pages-dist` OK. Eglinton: p95 6,2 ms, 146 draw calls (+4), 1,50 M triângulos. Limites: a lista de torres de vidro cobre só as conferidas; as demais torres residenciais seguem com a laje bege (correta para as de aluguel dos anos 60–70 de Redpath/Broadway, Tower Hill e Lillian Park); resta uma linha fina de grama do gerador de calçadas ao longo do meio-fio.
- 2026-12-19 — [0078](0078-the-parker-v12.md): a The Parker (1024709999) saiu dos setores genéricos e virou landmark com modelo próprio; o teste de fachada de `midtown.test.js` foi ajustado.

- 2026-12-19 — O "122 Broadway Ave" desta spec é o Line 5 Condos, 117 Broadway Ave, confirmado pelo dono na spec 0079.

- 2026-12-19 — [0080](0080-eglinton-west-v13-1.md): o eixo da Eglinton Ave W foi até −79,4072 e `MIDTOWN_BOXES` ganhou a faixa oeste até a Avenue Rd; o arquivo OSM de Midtown recebeu essa faixa sem trocar elementos já arquivados. A EC Toronto (124 Eglinton Ave W) virou landmark.

- [0082](0082-yonge-eglinton-ate-broadway.md) detalha as fachadas comerciais da Yonge Street entre Eglinton e Broadway com os dados já importados deste recorte.

- 2026-12-20 — [0083](0083-chinatown-v15.md): segunda fonte `under` (Chinatown, com corte a leste da McCaul St); o passeio de concreto do Midtown também vale nos setores `chinatown`.
- 2026-12-20: spec 0085 (V15.02) acrescenta a caixa (3900, −3189, 4800, −2690) a `MIDTOWN_BOXES` (até a Davenport Rd) e numera as travessias dessa caixa a partir de −84000; as travessias e setores já aprovados não mudam.
- 2026-12-20: spec 0085 (revisão 1) acrescenta, por baixo deste arquivo, o de Forest Hill Village (`tools/fetch_toronto_forest_hill.py`), só ao norte de 43,6885 N; os setores do Midtown só ganham dados na borda norte.
- 2026-12-22: spec 0106 (V16–V18) — TTC permanece gratuito na economia; a nova tela Objectives e os marcadores de entrega convivem com a ação de metrô e bonde (prioridade em `interact()`).
- 2026-12-21: a spec 0097 estende o mapa jogável ao norte (até 43.7215 N) com Sherwood Park, Mount Pleasant Rd e árvores de quintal.
- 2026-12-22 — [0111](0111-mapa-das-estacoes-de-metro.md): o mapa do metrô passa a ser um diagrama da rede (Linhas 1, 2 e 4), com Eglinton e St Clair West em negrito como destinos. A regra de destinos não muda.
- 2026-12-22 · [0109](0109-yonge-e-sheppard.md): a Linha 1 segue até North York Centre e o relevo ganha retalhos destacados (`patches`) fora da grade.
- 0131: a Linha 2 segue de Broadview até Woodbine, e Woodbine abre a região Woodbine Beach (`REGION_STATIONS`).
