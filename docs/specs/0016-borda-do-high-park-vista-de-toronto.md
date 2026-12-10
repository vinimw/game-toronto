# 0016 · Borda do High Park vista da cena Toronto: árvores do parque e letreiro de tijolo

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** render, mapa-dados, assets, performance
- **Depende de:** 0015 (cena Toronto real, chão plano, portal no portão), 0013 (árvores OSM do parque), 0006 (árvores e portão da entrada norte), 0001 (origem única, colisões sem colisor invisível)
- **Afeta:** `src/regions.js` e `src/scene-manager.js` (portal da cena Toronto por aura, iteração 3), novo `src/gate-aura.js`, `src/toronto-scene.js` (arte da cena Toronto), novo `src/toronto-park-edge.js`, novo `tools/build_toronto_park_edge.mjs` → `public/data/toronto-park-edge.json`, `src/map-loader.js` (carga do arquivo), `tools/check-pages-dist.mjs`, `docs/HIGH_PARK_STATION.md`. O High Park (cena do parque) não muda.
- **Specs lidas antes de começar:** 0001, 0006, 0013, 0015

## Contexto
Com a 0015 mesclada, o usuário notou que, vista da cena Toronto, a borda do High Park não parece um parque: além da Bloor há só gramado e 14 árvores em forma de pirulito. Ele pediu que a vista seja "como se fosse um parque mesmo com as árvores". Também mandou a foto de um letreiro de entrada: muro baixo de tijolo com placa clara "HIGH PARK", pedras, capins ornamentais roxos e canteiros de folhagem vermelha e amarela, com arbustos verdes atrás. Pediu algo assim na entrada.

## Decisão
1. **As mesmas árvores do parque, nas mesmas posições.**
   - `tools/build_toronto_park_edge.mjs` roda o posicionamento do próprio parque, `createForestPlacements` da 0013, sobre `high-park-expanded.osm.json`. Isso inclui as árvores `natural=tree` do OSM e o bosque procedural dentro de `natural=wood`.
   - A ferramenta guarda só as árvores da faixa sul da Bloor visível da cena, em `public/data/toronto-park-edge.json`, com a proveniência (SHA do OSM de origem e semente).
   - As 11 árvores da entrada norte (0006) entram com o mesmo modelo, escala e giro.
   - Assim, quem cruza o portal vê as mesmas árvores dos dois lados.
2. **Modelos do parque:** as árvores usam os GLBs de bordo e carvalho já publicados (`maple-43/79`, `oak-31/67`, LOD `balanced`), em InstancedMesh, uma chamada por parte e variante. Os pirulitos das 6 árvores mapeadas perto do portão saem; as outras 8 árvores OSM da cena (perto da Quebec Ave) continuam como estão.
3. **Colisão honesta:** árvores dentro da área caminhável da cena ganham um círculo no tronco, como no parque. As que ficam além da borda dos dados são inalcançáveis e não têm colisor.
4. **Letreiro de tijolo "HIGH PARK"**, procedural como a decoração da 0006, sem arquivos novos de arte:
   - muro baixo de tijolo com capa de pedra e placa clara gravada "HIGH PARK";
   - pedras;
   - capins ornamentais roxos;
   - canteiro de folhagem vermelha e amarela;
   - arbustos verdes atrás.

   Fica no gramado do parque, ao lado do portão principal, voltado para a Bloor. É interpretação, inspirada na foto do usuário, sem posição medida. O muro é sólido no tamanho do muro; pedras e plantas não colidem.
5. **Chão:** a cena continua plana. No HRDEM, a faixa varia de 0 a −4 m em relação ao portão, quase sempre menos de 2 m; as árvores ficam no chão plano da cena.

## Alternativas consideradas
- **Mais pirulitos procedurais:** descartado. Não pareceriam o parque e não bateriam com as árvores do outro lado do portal.
- **Carregar o mundo inteiro do parque na cena Toronto:** descartado. Custo alto (dados de 894 KB, terreno e streaming) para uma vista de fundo.
- **Impostores ou billboards de árvore:** descartado por agora. Não há sistema pronto, e as árvores instanciadas cabem no orçamento medido.
- **Letreiro em GLB:** descartado. Exigiria Blender (ausente) e um arquivo novo; o procedural segue o caminho da 0006.

## Impactos e riscos
- **Desempenho:** algumas centenas de árvores instanciadas somam triângulos (LOD `balanced`, cerca de 1 a 2 mil cada). Será medido nos quatro perfis; o perfil Low pode receber uma faixa menor.
- **Carregamento:** quatro GLBs de árvore (cerca de 230 KB) e um JSON pequeno a mais na cena Toronto. Os GLBs são os mesmos do parque, então já ficam em cache para a troca de cena.
- **Dados:** a faixa vem do mesmo OSM do parque (ODbL). O bosque procedural é arte, como no parque.
- **Colisão:** os novos troncos não podem ficar sobre calçadas da cena (teste).

## Resultado
Branch `feat/toronto-park-edge`, a partir de `origin/main` e6b14a9 (com a 0015 mesclada).

**Árvores do parque:**
- `tools/build_toronto_park_edge.mjs` roda `createForestPlacements` sobre `high-park-expanded.osm.json`. Ele grava em `public/data/toronto-park-edge.json` (8 KB) 209 árvores da faixa x −320…200, z −118…140: 116 pontos `natural=tree` do OSM e 93 do bosque procedural. O SHA do arquivo de origem e a semente vão junto.
- `src/toronto-park-edge.js` junta essas árvores às 11 da entrada norte. O array `entranceTrees` passou a ser exportado de `north-entrance-art.js`, só como export; o parque não muda.
- Saem as árvores com tronco a menos de meia largura + 1,2 m de uma rua ou calçada da cena. São duas artísticas da entrada: (−39, −124), sobre a Bloor, e (−5, −102), junto à calçada da Colborne Lodge Dr. Sobram 218.
- Desenho: GLBs `balanced` do parque em InstancedMesh, 8 chamadas.
- No perfil Low, só as fileiras até z = 40.
- Troncos dentro do recorte da cena são sólidos, com o raio do parque. Os de fora são inalcançáveis e não colidem.
- `loadTorontoCity` carrega o arquivo junto com os dados da cena; se faltar, a cena segue sem a borda.

**Letreiro** (posição da iteração 1, alterada na iteração 2): `src/toronto-park-sign.js`, procedural, 3 chamadas. Ficava em (−62, −104), 6,7 m ao sul da calçada da Bloor, a oeste do portão, voltado para a rua.
- Muro de tijolo de 5,4 × 1,45 m, com capa de pedra e placa “HIGH PARK” desenhada em canvas.
- Três pedras, cinco touceiras de capim roxo, tapete de folhagem bordô com a ponta oeste verde-limão e flores, arbustos atrás.
- Sólidos: o muro, numa caixa do tamanho do muro, e as duas pedras maiores, com raio abaixo do raio visual.
- As 6 árvores OSM perto do portão deixaram de ser pirulitos e usam os modelos do parque.

**Caminhada real** (`tools/review/station-export.mjs`, quatro perfis; celular emulado com CPU 4×): todos passaram (chegada, volta, portal e entrada no parque), com 0 erros, 0 requisições falhas, 0 pop-ins e 0 paradas.

| Perfil | FPS ida / volta | p99 (ms) | Draw calls máx. | Triângulos máx. (antes) | Cena pronta |
| --- | --- | --- | --- | --- | --- |
| desktop High | 59 / 59 | 33,3 / 33,3 | 192 | 0,87 M (0,41 M) | 3,9 s |
| desktop Balanced | 60 / 59 | 16,8 | 150 | 0,87 M (0,41 M) | 1,2 s |
| mobile Balanced (emulado) | 60 / 60 | 16,8 | 123 | 0,86 M (0,40 M) | 2,1 s |
| mobile Low (emulado) | 60 / 60 | 16,8 | 93 | 0,33 M (0,22 M) | 2,1 s |

As árvores dobram os triângulos da cena, que ainda fica abaixo do parque (1,3 a 2,5 M). O FPS desktop está limitado pelo vsync de 60 Hz. “Cena pronta” varia entre execuções por causa do cache. Nenhum aparelho físico foi testado.

**Testes:** `tests/toronto-park-edge.test.js` (4):
- o arquivo é exatamente o posicionamento do parque sobre o OSM atual (regenerar se o SHA mudar);
- as árvores ficam fora das ruas e só colidem dentro da cena;
- o letreiro está no gramado, longe de caminhos e árvores, e só é sólido no muro e nas pedras;
- a rota portão → estação continua livre.

`npm test` passa com 252 testes JS e os testes Python. O build e o `check-pages-dist` também passam.

**Evidências:** o Review Export (fora do Git) traz duas capturas novas, `12-letreiro-high-park` e `13-parque-visto-da-bloor`.

**Ficou de fora:**
- o letreiro dentro da cena do parque;
- os caminhos do parque além da borda dos dados (a vista mostra gramado e árvores);
- relevo: a cena continua plana.

### Iteração 2: letreiro e canteiros ao lado do portão
O usuário apontou a vista da travessia da Bloor diante do portão: as plantas da foto ainda não estavam ali. Depois esclareceu "não no portão e sim ao lado do portão". Mesma spec, mesma PR.

- O letreiro (muro de 4,6 × 1,35 m, placa e canteiro) saiu de (−62, −104), 35 m a oeste, e foi para o gramado logo a oeste do pilar da ala oeste, cerca de 5 m dele, voltado para a Bloor e alinhado ao portão.
- Um canteiro irmão sem muro fica logo a leste do pilar da ala leste, com pedras, capins roxos, folhagem bordô e verde-limão, flores e arbustos.
- Nada fica sobre o portão, a passagem, as calçadas ou a pista. Os testes verificam a área plantada inteira contra todos os caminhos da cena. A frente das grades tem só 2–3 m até a calçada da Bloor e ficou livre.
- Posições calculadas na linha dos quatro pilares do portão (`entranceGateBlocks`).
- Sólidos: o muro e três pedras, duas no letreiro e uma no canteiro, com raio menor que a pedra. As plantas não colidem.
- `tests/toronto-park-edge.test.js`: o teste do letreiro agora confirma que os dois ficam ao lado das alas, fora de todo caminho e longe das árvores.
- Capturas novas: `12-letreiro-ao-lado-do-portao` e `12b-portao-da-travessia`.
- Remedido nos quatro perfis: todos passaram, com 0 erros, 0 pop-ins e 0 paradas.
  - FPS: 58–60 no desktop High, 60 nos demais.
  - Draw calls máximas: 194, 157, 123 e 93.
  - Triângulos: 0,90, 0,90, 0,88 e 0,35 M; o canteiro irmão soma cerca de 0,02 M.
- `npm test`: 252 testes JS e os de Python passam.

### Iteração 3: aura azulada no portão
O usuário pediu, na mesma PR, uma aura azulada e transparente no portão de entrada do High Park: encostar nela mostra a opção de entrar no parque.

- `src/gate-aura.js`: véu azulado e transparente no arco principal, entre os dois pilares altos, com 9,8 m de largura e 3,6 m de altura. Tem luz que sobe e ondula (shader), um segundo véu logo atrás para dar profundidade e um halo no chão. Fica mais forte enquanto a personagem encosta. Não colide: a personagem entra nela. São 3 chamadas de desenho.
- `GATE_AURA` (em `regions.js`) define a zona de toque: a largura do arco e até 1,4 m de cada lado do véu, na mesma convenção de caixa dos obstáculos. Na cidade real (OSM), o portal `toronto:high-park-gate` fica no centro do arco e só responde a essa zona (`SceneManager.nearbyPortal`). Ao encostar, aparece "Entrar no High Park"; o botão e a tecla E continuam iguais.
- **Substitui** o portal antigo da cena Toronto real: um círculo invisível de 5,3 m na passagem de pedestres (0015). A praça demonstrativa (fallback e testes de cena) mantém o portal por raio. A volta do parque continua chegando na passagem de pedestres, fora da aura, sem abrir a opção sozinha. O portal "Voltar a Toronto", dentro do parque, não mudou.
- Teste novo, `the gate aura…`: centro no arco, toque dentro, sem toque um passo à frente ou ao lado do pilar, e início e chegada de volta fora da aura.
- A caminhada de revisão volta pela calçada da Bloor e entra na aura antes de tocar no botão. Captura nova: `12c-aura-entrar-no-high-park`.
- Medido com a aura:
  - desktop High, desktop Balanced e celular Balanced passaram, a 59–60 FPS, com 194, 157 e 122 draw calls e 0,90, 0,90 e 0,88 M triângulos;
  - no celular Low, uma execução não confirmou a entrada no parque depois do toque. Ele passou em 3 execuções isoladas (60 FPS, 93 calls, 0,35 M), e o usuário testou a entrada manualmente;
  - a ferramenta agora espera o botão por até 8 s e registra o motivo quando a entrada falha (`enteredParkError`).
- `npm test`: 253 testes JS e os de Python passam.

## Notas posteriores
*(append-only)*

- **2026-12-10 · spec 0019:** o material da aura do portão (`gate-aura.js`) é reaproveitado, menor, como portal do metrô TTC na entrada principal de cada estação. A aura do portão não muda.

