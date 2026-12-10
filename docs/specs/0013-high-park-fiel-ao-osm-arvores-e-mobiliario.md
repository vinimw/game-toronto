# 0013 · High Park mais fiel ao OSM: árvores, mobiliário, trilhas e água

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** mapa-dados, render, performance
- **Depende de:** 0001 (mapa OSM e streaming), 0006 (decoração do começo do parque), 0012 (arbustos)
- **Afeta:** `tools/import_osm.py`, `public/data/high-park-expanded.osm.json`, `src/park-forest.js`, `src/park-dressing-plan.js`, `src/world.js` (leitura dos pontos), `tests/`
- **Specs lidas antes de começar:** 0001, 0004, 0006, 0010, 0012

## Contexto
Pedido do usuário: deixar o High Park mais próximo do real (mapeamento e visual), ajustar caminhos, e reduzir árvores onde ajudar o peso. Prioridades escolhidas: árvores do OSM, trilhas, água e mobiliário; área piloto da entrada norte até Cherry Hill. O arquivo de origem arquivado (`tools/data/high-park-expanded.osm-source.json.gz`) já traz 555 árvores (`natural=tree`), 176 bancos, 107 lixeiras, 54 mesas de piquenique, 13 bebedouros e 9 banheiros, mas o importador só lê vias; as árvores do jogo são totalmente procedurais e o mobiliário é sorteado ao longo das trilhas. Não há nova consulta ao OSM: a fonte arquivada basta.

## Decisão
1. **Importador:** `convert_api` passa a emitir `points` (nós com etiquetas de interesse: árvores, bancos, lixeiras, mesas, bebedouros, banheiros) em metros locais, no mesmo conjunto de dados `high-park-expanded`. O snapshot é regenerado da mesma fonte; feições existentes não mudam.
2. **Árvores reais:** as árvores mapeadas entram nos mesmos setores de floresta (mesmos GLBs e instancing), na posição real, com escala pela copa (`diameter_crown`) quando houver; as procedurais continuam só para preencher o bosque e **o alvo cai de 2.400 para ~1.700**, desviando das reais. Áreas com arte própria (entrada, Cherry Hill, corredores) seguem como estão.
3. **Mobiliário real:** nas células de dressing, bancos, lixeiras e mesas vêm das posições OSM (virados para a trilha mais próxima) em vez de sorteados; postes, placas, rochas e arbustos continuam procedurais.
4. **Trilhas:** os ~35 trechos de madeira do OSM (`surface=wood`: boardwalks do Grenadier Pond e pontes de madeira) ganham tábuas, vigas laterais e, nas pontes mapeadas, guarda-corpo, em setores de 160 m (`src/park-boardwalks.js`). Antes apareciam como terra batida.
5. **Degraus (parte 2):** os 42 trechos `highway=steps` viram lances de degraus que seguem o terreno (`src/park-steps.js`), por setores de 160 m.
6. **Córregos (parte 2):** o importador passa a emitir `waterways` (córregos abertos; túneis e bueiros fora). Spring Creek, Wendigo Creek e canais menores (`src/park-streams.js`) seguem o estilo das lagoas: linha suavizada (Catmull-Rom), margem grama-terra-lama que some no gramado, fita de água de borda macia com o material animado do Grenadier Pond e juncos; o córrego "passa por bueiro" onde uma trilha o cruza. Antes eram omitidos (23 ways `waterway=stream`).
7. **Áreas (parte 2b):** o importador emite `areas` (canteiros, parquinhos, áreas de cães, pistas de patinação, mato, brejo, praia). Cada uma ganha piso desenhado no terreno com borda que se mistura ao gramado e adereços no estilo dos props: canteiros com flores, brinquedos (torre com escorregador, balanços, gangorra, caixa de areia), cerca nas áreas de cães pequenas e na pista, juncos no brejo e moitas no mato (`src/park-areas.js`). Sem colisão nos brinquedos.
9. **Colisão de cercas e lagos (parte 3):** o importador emite `barriers` (114 cercas, sebes, muros) e portões em `points`; lagos mapeados como relação (Upper Duck Pond e outros) viram `water` e passam a bloquear a caminhada como os demais lagos. `src/park-barriers.js` desenha e torna sólidas as cercas (caixas no grid de obstáculos, id `park-fence:*`), com aberturas de 2,6 m nos portões mapeados, onde uma trilha cruza ou termina na cerca, e uma entrada junto à trilha mais próxima em cercados fechados sem acesso. Zoo mantém suas cercas próprias. Córregos continuam atravessáveis (rasos). Sebes: bloco aparado único (coroa arredondada, faces irregulares) em vez de bolas, 0,4 m de colisão, abertas onde há trilha (jardim das sebes não bloqueia mais os corredores); o anel de arbustos redondos do Maple Leaf Garden foi removido por duplicar a sebe do OSM. Maple Leaf Garden: removidas as 2 árvores do bosque `pond-hillside-garden-grove-2` que ficavam no miolo, área protegida da floresta e das plantações (clearings); canteiro ganhou meio-fio de pedra e a laje de concreto virou lajotas com variação de tom e borda gasta. Rodada extra de acabamento: borda de narcisos no canteiro, 4 urnas de pedra com flores no pátio, sebes com variação de cor (vértices) e pé escuro, canteiros do OSM com meio-fio de pedra e 3x mais flores (mais pesado de propósito, cap 70 mil triângulos por célula). Volume (pedido "mais 3D como a personagem"): flores dos canteiros agora são tulipas esculpidas (copo torneado + roseta de folhas curvas) no lugar de octaedros; urnas com plinto quadrado, bojo torneado e copa cheia de flores; link de dev `?park=expanded&at=x,z,yaw` abre a personagem no High Park naquele ponto. Refino: nenhum trecho fica fechado por mais de 34 m (cercado) ou 56 m (cerca aberta); aberturas automáticas de 2,6 m são inseridas. Campos (`leisure=pitch`) usam alambrado fino e vazado (postos cinza, 6 fios, 2,4 m no beisebol); cercas de madeira ganham 3 travessas e capitel nos postes de abertura.
8. **Degraus:** degrau + espelho em dois tons, com corrimão e prumos nos lances longos.

## Alternativas consideradas
- Nova consulta Overpass: desnecessária, a fonte arquivada já tem os pontos.
- Substituir todas as árvores procedurais: o OSM tem 555 árvores em ~3 km²; sem as procedurais o parque ficaria vazio.

## Impactos e riscos
- Tamanho do snapshot cresce pelos pontos (~100 KB); o teste de reprodutibilidade do importador continua valendo.
- Banco/lixeira/mesa reais podem cair sobre trilha ou inclinação: usam o mesmo sistema de obstáculos físicos; sem colisão nova com a personagem além da existente.
- Menos árvores procedurais baixa triângulos e instâncias; as reais adicionam ~555 no máximo.

## Resultado
- **Dados:** `import_osm.py` emite `points` (555 árvores, 176 bancos, 107 lixeiras, 54 mesas, 13 bebedouros, 5 banheiros) no snapshot; as feições não mudaram (comparado campo a campo) e o teste de reprodutibilidade passa.
- **Árvores:** 402 árvores mapeadas entram na posição real (as demais ficaram de fora por cair em trilha, prédio, água ou nas áreas com arte própria); alvo procedural de 2.400 para 1.700, total ~2.100 (-12%). Escala pela copa quando mapeada. Coníferas e salgueiros usam os modelos de carvalho (não há modelo próprio).
- **Mobiliário:** nas células de dressing, bancos, lixeiras e mesas vêm do OSM, virados para a trilha mais próxima; os sorteados de banco/mesa foram desligados. A entrada norte e as áreas com arte própria seguem com o plano procedural.
- **Boardwalks:** ~35 trechos de madeira, planks + vigas (+ guarda-corpo em pontes). Caminhar continua na cota do terreno (deck 7,5 cm acima).
- **Verificado:** 231+ testes (novos: pontos no snapshot, mobiliário único por célula, árvores nas posições reais, boardwalks), build e Pages ok, capturas no navegador do boardwalk e de um banco real, sem erros no console.
- **Parte 2:** 16 trechos de córrego (~2,6 km) e ~40 lances de degraus no jogo; verificado no navegador (Spring Creek com margem e água, degraus de concreto). O Grenadier Pond e as outras lagoas já tinham água animada, margem, espuma e plantas; não foram alterados. Degraus seguem o terreno (HRDEM de 8 m), então em encostas suaves parecem lajes escalonadas; a personagem caminha na cota do terreno. Aviso: o servidor de dev precisa reiniciar quando o JSON do mapa muda (versão do cache calculada na subida).
- **Refino (a pedido do usuário, estilo "simples e diferente"):** córrego passou de fita reta com borda marrom dura para curva suave com margem macia, juncos e interrupção sob trilhas; degraus ganharam espelho, desgaste e corrimão; novas áreas (17 canteiros, 6 parquinhos, 10 áreas de cães, 2 pistas, 5 matos, 3 brejos, 2 praias) agora desenhadas. Capturas no navegador: córrego, parquinho com balanço e bancos reais, canteiro.
- **Pendente (não feito):** colisão dos brinquedos e das escadas; margem dos córregos sem escavar o terreno; mato com os arbustos Devongreen; hedge facetado pré-existente (jardim de bordos) ainda com estilo antigo; conífera própria; medir FPS/memória em celular real; auditoria trilha a trilha de largura/superfície (a tabela de larguras e superfícies já cobre os tipos mapeados, não achei divergência medida).

## Notas posteriores
*(append-only)*

- 2026-12-09: a spec [0015](0015-do-high-park-a-estacao-a-pe.md) reusa `classify`, `clip_line`, `clip_polygon`, `collect_areas`, `collect_barriers` e `project` do importador num recorte novo, `tools/import_station_corridor.py`. Na área urbana do corredor não se planta nada procedural: só árvores e mobiliário mapeados.
- 2026-12-09: na revisão "cena Toronto" da 0015, o importador reutilizado passou a se chamar `tools/import_toronto_city.py` e gera a cena Toronto, não mais uma faixa do parque. As árvores da cena são só as mapeadas.
- 2026-12-09: a [0016](0016-borda-do-high-park-vista-de-toronto.md) reutiliza `createForestPlacements` fora do parque, via `tools/build_toronto_park_edge.mjs`, para gravar a faixa ao sul da Bloor vista da cena Toronto. Mudanças no posicionamento ou no OSM do parque exigem regenerar `public/data/toronto-park-edge.json`; o teste avisa.
