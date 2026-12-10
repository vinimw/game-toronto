# Cena Toronto: do portão do High Park à estação High Park

Spec [0015](specs/0015-do-high-park-a-estacao-a-pe.md), revisão "cena Toronto".

O jogo começa na cena **Toronto**, que agora é a cidade real em volta da estação High Park, da Linha 2 da TTC:

- a Bloor St W diante do portão principal do High Park;
- o cruzamento com a High Park Ave;
- o quarteirão da estação.

A personagem nasce na calçada da Bloor, logo ao norte do portão principal, e pode:

- caminhar até a entrada externa da estação, sem entrar;
- voltar ao portão;
- entrar no High Park pelo portal do portão, numa troca de cena. O parque é o mesmo da `main`.

Esta cena é uma **prévia geográfica**. As posições vêm dos dados; formas, cores e alturas não medidas são interpretação, marcada abaixo.

## Como ver

```bash
npx vite --host --port 5179 --strictPort
```

Depois abra `http://localhost:5179/`. A cena Toronto já é a primeira. Com `?map=demo`, volta a praça demonstrativa antiga.

## Fontes e licenças

| Dado | Fonte | Licença | Arquivo no repositório |
| --- | --- | --- | --- |
| Ruas, calçadas, travessias, edifícios, árvores, semáforo, postes, bicicletário e entradas do metrô | OpenStreetMap, API 0.6 `map.json`, bbox −79.4685, 43.6528, −79.463, 43.6553. Resposta arquivada sem `user`, `uid` e `changeset`. A cena usa o recorte 43.6532–43.655156 N × −79.468…−79.4635. | ODbL 1.0, © OpenStreetMap contributors | `tools/data/toronto-city.osm-source.json.gz` → `public/data/toronto-city.osm.json` |
| Portão do High Park | `public/assets/north-entrance/north-gate.glb` | Arte do projeto (spec 0006) | — |
| Árvores do High Park vistas da cena (spec 0016) | Mesmo posicionamento do parque (`createForestPlacements`) sobre `high-park-expanded.osm.json`: pontos `natural=tree` do OSM e bosque procedural dentro de `natural=wood` | ODbL 1.0 (posições OSM); modelos de árvore do projeto | `tools/build_toronto_park_edge.mjs` → `public/data/toronto-park-edge.json` |
| Letreiro de tijolo “HIGH PARK” (spec 0016) | Procedural, inspirado numa foto de referência enviada pelo usuário; posição escolhida no gramado ao lado do portão | Arte própria do projeto | `src/toronto-park-sign.js` |
| Percurso da entrada (62 m + 87 m) e reforma de março de 2025 | Página da estação High Park no site da TTC e aviso de conclusão do Easier Access (11/03/2025) | Fatos citados, sem cópia de texto ou imagem | Spec 0015 |
| Volume da estação | `public/assets/north-entrance/high-park-station.glb`, gerado por `tools/art/build_high_park_station.mjs` a partir das plantas OSM | Arte própria do projeto | Script e GLB |

Não houve scraping do Google Maps nem uso de fotos de terceiros. A placa “TTC SUBWAY” é genérica, sem o logotipo da TTC.

Para reproduzir os dados:

```bash
python3 tools/import_toronto_city.py
node tools/build_toronto_park_edge.mjs
```

## Diagnóstico geográfico (OSM × posição renderizada)

A cena Toronto usa o mesmo referencial local dos recortes do parque: origem (43.65235, −79.465), X para leste e Z para sul, em metros. Assim, o portal do portão (OSM, calçada 1507795250) fica no mesmo ponto nas duas cenas.

### Dados confirmados (posição exata do OSM no jogo)

| Elemento | OSM | Posição local | Observação |
| --- | --- | --- | --- |
| Entrada High Park Avenue | nó 10949282305, `railway=subway_entrance`, `wheelchair=yes` | (−132.84, −175.67) | A porta do GLB fica sobre este nó, num erro menor que 5 cm (teste `station-corridor.test.js`). |
| Entrada Quebec Avenue | nó 10949282307 | (−157.55, −167.61) | Fica no extremo oeste do volume; não é destino. |
| Estação (nó) | 424028625, `public_transport=station` | (−150.17, −168.85) | Dentro do volume. |
| Semáforo da Bloor × High Park Ave | nó 50367550 | (−20.55, −131.5) | Os postes veiculares aparecem a menos de 26 m dele. |
| Calçada do portão principal | way 1507795250 (`footway=sidewalk`) | 16,7 m | Liga o portal do parque à esquina da Bloor. |
| Travessia da perna oeste da Bloor | way 719506065, com `crossing=traffic_signals`, `crossing:markings=ladder` e `button_operated=yes` | 21,5 m | Recebe pintura em escada e dois postes de pedestre. |
| Calçada oeste da High Park Ave | way 1447849675 | 61,3 m | A TTC indica 62 m. ✓ |
| Plataforma externa de ônibus | way 255411155, “High Park Bus Platform” | 83,2 m até a porta | A TTC indica 87 m. A diferença de 3,8 m vem de a TTC medir a partir do meio-fio, não do nó da esquina. |
| Edifícios da estação | ways 663018121 (`layer=1`: cobertura da plataforma e volume oeste) e 663018120 (corpo leste) | plantas exatas | O volume oeste é recortado da way 663018121 pelos seus próprios vértices. |
| Rota total | — | 182,7 m do portal até a porta; cerca de 162 m do ponto de início | — |

Travessias pintadas, só onde o OSM registra marcação:

- 719506064, 719506065 e 719506066: escada, semaforizadas;
- 719508510: escada, sem semáforo;
- 1175908404, 1175908405 e 1175908406: `lines`.

A travessia 719506062, junto ao portal, já é desenhada pela arte da entrada (spec 0006). As travessias com `crossing:markings=surface` não recebem pintura.

Mobiliário urbano, também só a partir do OSM:

- 5 postes de iluminação (`highway=street_lamp`) na área de rua;
- 1 estação Bike Share, “High Park Subway Station”, com `capacity=12`;
- as 14 árvores mapeadas (`natural=tree`) do recorte. As 6 perto do portão usam os modelos de bordo e carvalho do parque (spec 0016); as 8 perto da Quebec Ave são simples (tronco e copa).

### O High Park visto da cena (spec 0016)

Ao sul da Bloor, a cena mostra o parque com as **mesmas árvores, nas mesmas posições** do parque: 9 das 11 árvores da entrada norte (0006) e 209 árvores da faixa x −320…200, z −118…140 do posicionamento do parque (116 delas são pontos `natural=tree` do OSM, o resto é o bosque procedural da 0013). Ficam de fora duas árvores artísticas da entrada, que nesta cena cairiam sobre a Bloor (−39, −124) e junto à calçada da Colborne Lodge Dr (−5, −102). No perfil Low, só as fileiras mais próximas são desenhadas.

Ao lado do portão, no gramado logo a oeste do pilar da ala oeste, há um **letreiro de tijolo “HIGH PARK”**: muro baixo com capa de pedra e placa clara gravada, pedras, capins ornamentais roxos, canteiro de folhagem vermelha e amarela e arbustos atrás. Do outro lado, logo a leste da ala leste, há um canteiro irmão sem muro. Os dois ficam voltados para a Bloor e visíveis da travessia. É interpretação a partir de uma foto de referência; a posição não foi medida.

Ficam de fora: os 6 bancos e 7 lixeiras mapeados (ficam na borda do parque, ao sul da Bloor) e os 4 pontos de ônibus, que não têm abrigo (`shelter`) mapeado. Não há colisor sem objeto visível.

### Elevação

A cena é plana, e isso é interpretação. Pelo HRDEM 2 m (NRCan), o terreno ao longo da rota varia de −0,16 a +0,53 m em relação ao portão: diferença imperceptível a pé. O High Park continua com o HRDEM completo.

### Alinhamento do portal

A calçada OSM 1507795250 passa a 0,3 m do centro do segundo pilar de alvenaria do portão norte. Esse pilar foi posicionado a partir de fotografia na spec 0006, numa interpretação artística. O mesmo portão aparece na cena Toronto, com os mesmos pilares sólidos. Como o pilar é sólido, a rota de caminhada usa a abertura de pedestres entre os pilares 0 e 1 (3,3 m livres), 1,6 m a oeste da linha mapeada, e cruza o portão em ângulo reto. A geometria OSM não foi alterada: só a linha de rota das ferramentas de revisão e do mapa contorna o pilar.

### Interpretação artística (não confirmada por dado)

- **Alturas da estação:** o OSM não registra `height` nem `building:levels` para 663018121/663018120. Foram adotados: volume oeste com 5,25 m até o topo da platibanda, cobertura da plataforma com 3,5 m livres (3,98 m no topo) e corpo leste com 4,05 m.
- **Fachada da entrada High Park Ave:** proporção das portas de vidro de correr, caixilhos, placa HIGH PARK sobre a porta, placa TTC vermelha genérica, corrimãos, cor do tijolo e do pré-moldado, ritmo dos pilares da cobertura. Não foi verificada nenhuma fotografia desta entrada. A imagem oficial da TTC mostra a entrada da Quebec Ave.
- **Edifícios do entorno sem altura:** a altura vem de `building:levels` × 3,2 m quando existe (por exemplo, 31367733 com 25 andares). Sem essa tag, vale o padrão do projeto (`buildingHeight`). As fachadas são modulares e ilustrativas, sem lojas nem interiores.
- **Postes:** o OSM marca a travessia e o nó do semáforo, mas não a posição de cada poste. Os postes de pedestre ficam a 1,05 m além do meio-fio e 1,9 m ao lado da faixa.
- **Meio-fio:** é derivado da largura de rua do projeto (`realPathAppearance`), não de `kerb=*` mapeado.

## Jogabilidade

- A cena Toronto abre com o objetivo “Caminhe até a estação High Park” e a distância em linha reta.
- A 60 m da porta, surge o rótulo flutuante “Estação High Park”.
- A chegada vale num raio de 3,2 m do destino, que fica 2,2 m a leste da porta, sobre a plataforma. Ela grava `progress.arrivals['high-park-station'] = {firstArrivedAt}`, mostra um aviso e marca o objetivo como concluído. O álbum e as memórias não mudam.
- A porta é um limite sólido: não há interior, catracas, elevadores, plataformas subterrâneas nem trens.
- No arco principal do portão há uma **aura azulada e transparente** (spec 0016). Ao encostar nela, aparece “Entrar no High Park”; ela fica mais forte enquanto a personagem a toca. Na volta do parque, a personagem aparece na passagem de pedestres ao lado, fora da aura, virada para a cidade.
- Nas bordas da cena aparece um aviso de limite, no máximo a cada 9 s.

## Mapa

Com o norte para cima, o mapa mostra a cena inteira:

- a posição real da personagem;
- Bloor St W, High Park Ave e a estação (quadrado vermelho);
- a rota tracejada do portão até a porta, o anel de destino e o portal do parque;
- a indicação “High Park ↓” ao sul.

## Carregamento

A cena é pequena (cerca de 363 × 217 m). Prédios, ruas, árvores e o letreiro são montados na chegada, e os GLBs (estação, 82 KB, portão e os quatro modelos de árvore do parque, cerca de 230 KB) carregam junto, antes da tela de carregamento sair. Enquanto não chegam, a estação aparece como volume simplificado. Os dados somam 61 KB de OSM e 8 KB de posições de árvores. Nada além disso carrega no início: o High Park só baixa na prefetch ociosa ou ao passar pelo portal, como na `main`.

## Colisões

| Elemento | Tipo |
| --- | --- |
| Edifícios OSM, incluindo o volume oeste e o corpo leste da estação | sólido, polígono da planta |
| Porta da estação | sólida: o nó da entrada fica sobre a parede |
| Pilares da cobertura | círculo do raio do pilar |
| Corrimãos | caixa orientada do tamanho do corrimão |
| Postes de semáforo e iluminação | círculo de 0,11 a 0,12 m |
| Bicicletário | caixa do tamanho da fileira de bicicletas |
| Pilares do portão do High Park | sólidos, como no parque (spec 0006) |
| Árvores mapeadas simples (Quebec Ave) | círculo do tronco (0,24 m) |
| Árvores do parque dentro da cena | círculo do tronco, como no parque (0,55–0,64 m × escala); as de fora do recorte são inalcançáveis e não colidem |
| Letreiro “HIGH PARK” e canteiro ao lado do portão | muro: caixa do tamanho do muro; três pedras maiores: círculo menor que a pedra; plantas não colidem |
| Calçadas, travessias e plataforma | livres |
| Além do recorte | fora da área caminhável |

Nenhum colisor é maior que a malha correspondente. Não há colisor invisível: muros e cercas mapeados não são desenhados nesta cena, por isso também não colidem. O limite da cena é o fim do chão de dados, como na borda do parque.

## Evidências

`tools/review/station-corridor.mjs` faz a caminhada portão → estação → portão → portal → High Park, e `tools/review/station-captures.mjs` gera as capturas. Ambos salvam em `artifacts/reviews/station-corridor/`, pasta fora do Git. As métricas estão na spec 0015, em Resultado.

## Limitações

- Não foi verificada nenhuma fotografia da entrada High Park Avenue: a fachada é uma interpretação, e a comparação foto × render ficou impossível.
- Celulares foram **emulados** (viewport, toque e CPU 4× mais lenta). Nenhum aparelho físico foi testado.
- Blender não estava instalado: o GLB é gerado por script com o GLTFExporter do three, com materiais simples e sem texturas assadas.
- Alturas da estação e de parte do entorno são estimadas; a cena é plana.
- As 8 árvores mapeadas perto da Quebec Ave são simples (tronco e copa), sem as espécies do OSM.
- As árvores do parque ficam no chão plano da cena; no HRDEM, a faixa fica até 4 m abaixo do portão.
- O letreiro de tijolo existe só na cena Toronto, não dentro do parque, e sua posição é interpretação.
- Os muros e cercas mapeados, os bancos e as lixeiras não aparecem nesta cena.
- A rota contorna o segundo pilar do portão, posicionado por fotografia, que fica sobre a calçada OSM.
- Ir do parque à cidade passa pela troca de cena do portal (pedido do usuário; ver a revisão na spec 0015).
- Fora do escopo: o resto da Bloor, outras entradas jogáveis, interior da estação, metrô funcional e NPCs.
