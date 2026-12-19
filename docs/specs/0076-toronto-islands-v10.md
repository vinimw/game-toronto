# 0076 · Toronto Islands: Ward's Island, Hanlan's Point e as três rotas da balsa (City Expansion V10)

- **Status:** implementada (validação manual do usuário pendente)
- **Data:** 2026-12-19
- **Área:** mapa-dados, render, colisão, ui, performance, streaming, transporte (balsa), inventário
- **Depende de:** 0075 (V9, Centreville, ticket de ida e volta, portões com barreira; mergeada), 0074 (V8), 0073, 0072, 0018
- **Afeta:** `tools/fetch_toronto_islands.py`, `tools/toronto_islands.py`, `tools/extend_terrain_islands.py`, `tools/import_toronto_city.py`, `ferry.js`, `ferry-counter.js`, `ferry-service.js`, `centre-island.js`, `toronto-waterfront.js`, `waterfront-geo.js`, `main.js`
- **Specs lidas antes de começar:** INDEX, 0075, 0074, 0072, 0018

## Contexto
Task V10 do board (issue #45): abrir Ward's Island e Hanlan's Point como destinos jogáveis, ligados à Centre Island por trilhas reais, com as três rotas da balsa ativas pelo mesmo fluxo de ticket do V9 (um ticket por ida e volta, portão físico, três portais azuis).

## Decisão
### A. Geografia e dados (mesma origem WGS84, X leste / Z sul, mesma projeção do importador)
1. **Caixa jogável do arquipélago:** `BOX = (4900, 2050, 9900, 4560)` em metros locais (de Hanlan's Point a Ward's Island e Gibraltar Point), com as caixas de cada região: Centre Island (6650, 3150, 7700, 4260; a mesma da V9, nada do V9 muda), Hanlan's Point (4900, 2450, 6650, 4560) e Ward's Island (7700, 2050, 9900, 4560). Fonte: OSM (ODbL) por 25 tiles da API 0.6 (`fetch_toronto_islands.py`, 33 637 elementos em `tools/data/toronto-islands.osm-source.json.gz`).
2. **Uma só terra (fim dos cortes artificiais do V9).** A relação OSM 1740345 "Centre Island" fecha, com as 15 vias que passaram a estar completas, o contorno da terra comprida que vai de Hanlan's Point e Gibraltar Point, passa pelo sul da lagoa (jardins e praia de Centre Island) e chega a Ward's Island. O contorno vira o segundo buraco do lago (`data.islands[1]`), inteiro, sem a janela de recorte `SOUTH_WINDOW` do V9; Middle Island segue `islands[0]`; as ilhotas (Algonquin, Snake, South, Olympic, Forestry, RCYC e outras, vindas das relações 10705563 e 1206310) entram como buracos adicionais (`islands[2..]`, 15 no total). Os testes que fixavam "2 buracos" passam a aceitar o arquipélago.
3. **Destinos** em `data.destinations['hanlans-point' | 'wards-island']` (`toronto_islands.destination`): doca, linha de navegação, bosques, filas de árvores, gramados, praias (vias e relações `natural=beach`), jardins, cercas, pontes, píeres, quadras, lugares nomeados e marcos. **Docas e rotas do OSM:** nó 56794382 "Hanlan's Point Ferry Dock" e via de balsa 33910090 "Toronto - Hanlan's Point"; via 251286976 "Ward's Island Ferry Dock" (centroide) e via 13538984 "Toronto - Ward's Island" (invertida: terminal primeiro). O píer do OSM é um pente de dedos de 3 m que o contorno trata como terra; por isso o berço do barco é **estimado** a partir do ponto da doca (`openWater`: direção média da água e primeiro trecho de 26 m livre), como o V8 estimou o píer de Centre Island.
4. **Terreno:** `toronto-terrain.json` vai de 1028 × 880 para 1411 × 900 células (mesma grade de 8 m, mesmo datum; HRDEM 2 m promediado), cobrindo Ward's Island a leste (−79,334) e Gibraltar Point a sul (43,6113); 1,27 milhão de células, `maxCells` 1 400 000. A faixa leste cobre também o continente a leste (não jogável).
5. **Setores:** 348 jogáveis (232 no V9; +116 de ilha), do mesmo importador e da mesma grade de 200 m (prédios, caminhos, árvores do OSM). Os prédios mapeados como farol saem dos setores (o farol é desenhado por um construtor próprio).
6. **Aeroporto:** Billy Bishop e o Western Gap ficam fora de qualquer contorno da terra (são água/terra do continente): não há setor jogável lá; a margem da água é a barreira natural. Não se inventa travessia.
7. **Lago:** o polígono da água (V6/V7) já cobre o porto até x = 10 050; os buracos do arquipélago bastam. A margem do Port Lands continua sendo a aproximação do V6 (limitação).

### B. Balsa: três rotas, três docas, o mesmo fluxo de ticket
8. `OPEN_ROUTES` passa a ter as três rotas (a chave única do V9). `ferry.js`: uma doca por ilha (`dockIdFor`, `isIslandDock`, `destinationOfDock`; a de Centre Island mantém o id da V8), uma linha de navegação por destino (`crossingPath(route, docks, destino)`, sempre sobre água: testado), uma volta por doca (`toronto`, sem ticket, o caminho inverso da própria ida). `ferryDocks` ganha `islands` (planos de todas as docas; `island` continua sendo Centre Island). O barco repousa no berço da ilha em que ela está (`service.dock(destino)`).
9. **Contrato do ticket inalterado (V9):** um ticket por ida e volta, no inventário geral, mantido na ida, gasto só ao pousar de volta no continente a partir de **qualquer** doca (`isIslandDock(route.from)` em `main.js`), portão com barreira que só abre com ticket válido e rota aberta, compra bloqueada enquanto houver ticket, falha ou cancelamento voltam a `valid`, recarga em ilha expira o ticket (`reconcileOnLoad`). Nada de preço, carteira ou fila nova. A volta vale da doca da ilha em que ela estiver.
10. Os três portais azuis seguem sendo rotas separadas (Hanlan's Point, Centre Island, Ward's Island, de oeste para leste), cada um com seu próprio modal de embarque; não há seletor de destino.

### C. Cena
11. **Docas** (`planIsland` generalizado: `openWater`, pier e berço, pouso apenas em terra ou sobre o píer): placas "HANLAN'S POINT FERRY DOCK" e "WARD'S ISLAND FERRY DOCK". Os píeres entram como superfícies caminháveis (`dockPiers`).
12. **Plano de cada ilha** reaproveita `centreville.js`/`centreville-build.js`: praias (areia e mobiliário, sem mobiliário na praia de nudismo, só a areia), jardins, cercas e sebes com colisão, e o **farol de Gibraltar Point** (torre cônica, galeria, lanterna e chapéu vermelho; **tamanho e cores estimados**, o OSM só mapeia a planta). Chalés de Ward's e Algonquin vêm dos prédios do OSM nos setores; sem interiores.
13. **Streaming em sete zonas de ilha** (`island`, `centreville`, `island-south`, `hanlans`, `gibraltar`, `wards`, `wards-south`), cada uma construída só perto do jogador e descartada ao sair (LOAD 480 m, RELEASE 640 m). Árvores dos bosques com espaçamento 2,3× maior nas novas ilhas (o V8 usa 1×) para o triângulo caber.
14. **Pontes:** as pontes (`bridge=yes|boardwalk`) das ilhas novas (Chippewa Avenue, Algonquin Bridge Road, Lakeshore Avenue e outras) entram como superfícies de passarela (`createSurfaces`); a água continua bloqueando fora delas.
15. **Mapa e descobertas:** 7 lugares novos (docas de Hanlan's e Ward's, estátua Ned Hanlan, praia de Hanlan's, farol, comunidade de Ward's, praia de Ward's), como descobertas sem objetivo.

## Alternativas consideradas
- Terreno só plano para Ward's/Hanlan's: rejeitado; o HRDEM já cobre e a extensão segue o V8/V9.
- Manter o recorte artificial do V9: rejeitado; com as vias completas o contorno da relação 1740345 fecha sozinho e remove as margens falsas.
- Desenhar os píeres/clubes de iate do OSM (60 píeres): fora do escopo; só a doca da balsa é construída.
- Ponte inventada entre ilhas: não existe; a conectividade a pé do V10 vem inteira do OSM (a terra comprida e as pontes mapeadas), checada por teste.
- Interior dos chalés, jogabilidade do aeroporto, barcos pilotáveis, nova economia de tickets: fora do escopo (dito na issue).

## Impactos e riscos
- **Desempenho:** a região jogável quintuplicou em área; só as zonas próximas são construídas. Medidas na seção de resultado.
- **Dados:** +116 setores, +~1,8 MB de terreno, +~120 KB de waterfront; o arquivo de terreno ficou com 6,7 MB.
- **Save:** nenhum campo novo; um ticket em uso ao carregar ainda expira (nova sessão começa no continente).
- **Numeração:** a `main` tem duas specs 0074 (agentes e V8); 0075 é a V9 e esta é a 0076.

## Resultado
*(valores medidos no navegador do desktop; a validação manual do usuário está pendente)*
- **Rotas:** ida e volta completas nas três (Hanlan's Point, Centre Island, Ward's Island), 6 travessias seguidas no mesmo carregamento com os ingressos 1 na ida e 0 na volta e a posição de pouso certa (píer da doca, balsa de volta no terminal); o heap oscila (≈ 620–1040 MB no painel do navegador) sem crescer de forma monotônica, as zonas das ilhas são descartadas ao sair, mas não foi feita uma medição formal de descarte (ver limitações).
- **A pé:** teste Node (`tests/islands.test.js`) com o flood fill de 2 m sobre a colisão real (água, píeres e pontes, cercas, prédios dos setores): de Centre Island o jogador alcança as docas de Hanlan's e Ward's, a estátua, a praia de Hanlan's, o farol, a comunidade e a praia de Ward's, Algonquin Island (pela Algonquin Bridge Road), a praia e Centreville de Centre Island.
- **Testes:** 399 + 5 novos (`tests/islands.test.js`: geografia, registro das três rotas, berços e pousos, ticket em todas as rotas, caminhada) com a suíte do V8/V9 ajustada ao novo arquipélago.
- **Desempenho (desktop, janela de 1052 px):** p95 do quadro 6,5–7,3 ms; malha sólida por zona 245–260 mil triângulos em Hanlan's/Gibraltar (a maior; as árvores dos bosques são a maior parte), Ward's menor. Não medidos: celular real (a zona de Hanlan's será a mais pesada), Safari, contagem de draw calls.
- Capturas verificadas no navegador: doca de Hanlan's Point com placa e píer, farol de Gibraltar Point, doca de Ward's Island, árvores e chalés de Ward's.
- **Limitações:** o berço do barco e o píer das docas de Hanlan's/Ward's são estimados (o OSM mapeia um pente de dedos de 3 m); farol com tamanho e cores estimados; píeres e clubes de iate do OSM não são desenhados; Algonquin tem pontes mas poucas faixas de acesso detalhadas; a margem do Port Lands (água do porto a norte de Ward's) é a aproximação do V6; o ponto mais a sudeste de Ward's (Toronto Harbour Light, Vicki Keith Point) está fora do contorno da terra e não é um lugar do mapa; sem medida de memória formal em 3 ciclos por rota; sem teste em celular real.

## Revisão 1 (teste manual do usuário)
- **Bandeiras:** os `man_made=flagpole` do OSM (Hanlan's, Gibraltar, Centre, Ward's: 31 postes) viram mastros de 9 m com a bandeira do `flag:name`/`subject` (Canadá, Toronto, Ontário, Progress Pride; Canadá quando o poste não diz). Desenho em canvas (`src/flag-art.js`), design simplificado ESTIMADO; o importador passa a gravar `flags` por ilha. Teste novo em `tests/islands.test.js`.
- **Telhados (`building=roof`):** o telhado de 3,6 m ficava na altura da câmera em terceira pessoa e sumia (só os postes apareciam); subiu para 4,8 m (postes de 4,5 m).
- **Revisão 1b:** (1) a face de baixo dos telhados deixou de ser invisível: o terminal da balsa ganhou forro (soffit) com os dois sentidos de enrolamento 3 cm abaixo do telhado, e as coberturas `building=roof` ganharam a face inferior; (2) as bandeiras agora ondulam ao vento: um relógio compartilhado alimenta um vertex shader (onda que cresce do mastro até a ponta), sem custo de JavaScript por bandeira (`flagMesh` em `src/flag-art.js`).
- **Revisão 1c:** (1) cercas do OSM nas ilhas continuam desenhadas mas não bloqueiam mais (fechavam caminhos em vários pontos; só as cercas dos brinquedos seguem sólidas); (2) as fontes decorativas do OSM (`amenity=fountain`, 3 em Centre Island) viram uma fonte animada: bacia de pedra, água, pedestal em dois níveis e gotas que sobem e caem no vertex shader (relógio compartilhado em `src/animation-clock.js`); (3) um modelo de flor novo (`src/flower-art.js`: caule, duas folhas, seis pétalas e miolo, ~50 triângulos) substitui o "pirulito" nos canteiros das ilhas e da praça do porto. Modelos 3D externos não foram baixados (ficariam fora do pacote e pediriam licença); o modelo é procedural.
- **Revisão 1d:** (1) as cercas voltaram a ser sólidas, mas abrem um vão onde um caminho ou rua mapeado as cruza (meia largura do caminho + margem), então cada trecho termina e recomeça conforme o desenho do chão (o importador grava `walks` por ilha); (2) canteiros mais densos (uma flor a cada ~0,9 m²) com três espécies (margarida, tulipa, flor aberta de duas camadas) de ~30 triângulos, mais uma roseta de folhas no pé; (3) terra com aparência real: manchas de cinco marrons, torrões e pedrinhas, também no canteiro da praça do porto.
- **Revisão 1e:** (1) as árvores plantadas das ilhas (Centre, Hanlan's, Ward's) não são mais cones e bolas: viram árvores de espécie do pacote 3D que o jogo já usa (carvalho, bordo, bétula-like, abeto, pinheiro), desenhadas por setor junto com as demais (`islandTrees` do `toronto-waterfront` → `mappedTrees` de `toronto-scene`); (2) bancos: cada banco do OSM encara o caminho ou rua mais próximo (até 14 m); se há uma árvore à frente (5 m) ele gira, e sem caminho por perto fica de costas para a árvore mais próxima (4,5 m), nunca de frente para um tronco (`benchYaw` em `toronto-street-art.js`; vale para toda a cidade).
- **Revisão 1f:** bicicletários do OSM (`bicycle_parking`) que cairiam sobre a superfície de um caminho ou rua são omitidos e os demais giram ao longo do caminho mais próximo (uma fileira mapeada cruzava o caminho em Centre Island); vale para toda a cidade.
- **Revisão 1g:** o que cruzava o caminho em Centre Island era a estação do Bike Share (`bicycle_rental`, capacidade 31 → fileira de 24 docas, 17 m, girada pela rua mais distante), não os bicicletários. A fileira agora gira ao longo do caminho mais próximo, sai de cima dele e é cortada onde outro caminho a cruzaria (`dockLayout` em `city-streets.js`; vale para toda a cidade).
- Nota: o Vite do dev guarda um hash dos dados no início; depois de mudar `public/data` é preciso reiniciá-lo, senão o jogo carrega o JSON antigo.

## Notas posteriores
*(append-only)*
