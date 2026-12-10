# Do High Park à estação High Park, a pé

Expansão V1 da cidade, documentada na spec [0015](specs/0015-do-high-park-a-estacao-a-pe.md). A personagem sai do High Park pelo portal norte (Bloor St W × High Park Ave) e caminha até a entrada externa da estação High Park, na Linha 2 da TTC. Ela fica do lado de fora e pode voltar ao parque. Tudo acontece num mundo contínuo: sem troca de cena nem teleporte.

O trecho urbano é uma **prévia geográfica**. As posições vêm dos dados; formas, cores e alturas não medidas são interpretação, marcada abaixo.

## Como ver

```bash
npx vite --host --port 5179 --strictPort
```

Depois abra `http://localhost:5179/?park=expanded`, entre no High Park pelo portal e siga o objetivo “Caminhe até a estação High Park”.

## Fontes e licenças

| Dado | Fonte | Licença | Arquivo no repositório |
| --- | --- | --- | --- |
| Ruas, calçadas, travessias, edifícios, semáforo, postes, bicicletário e entradas do metrô | OpenStreetMap, API 0.6 `map.json`, bbox −79.4685, 43.6528, −79.463, 43.6553. Resposta arquivada sem `user`, `uid` e `changeset`. | ODbL 1.0, © OpenStreetMap contributors | `tools/data/high-park-station.osm-source.json.gz` → `public/data/high-park-station.osm.json` |
| Elevação | HRDEM mosaic 2 m DTM (NRCan, CGVD2013), recorte COG | Open Government Licence – Canada | `tools/data/high-park-station-hrdem.tif` → `public/data/high-park-station-terrain.json` |
| Percurso da entrada (62 m + 87 m) e reforma de março de 2025 | Página da estação High Park no site da TTC e aviso de conclusão do Easier Access (11/03/2025) | Fatos citados, sem cópia de texto ou imagem | Spec 0015 |
| Volume da estação | `public/assets/north-entrance/high-park-station.glb`, gerado por `tools/art/build_high_park_station.mjs` a partir das plantas OSM | Arte própria do projeto | Script e GLB |

Não houve scraping do Google Maps nem uso de fotos de terceiros. A placa “TTC SUBWAY” é genérica, sem o logotipo da TTC.

Para reproduzir os dados:

```bash
python3 tools/import_station_corridor.py
```

```bash
python3 tools/import_station_terrain.py tools/data/high-park-station-hrdem.tif public/data/high-park-station-terrain.json
```

O segundo comando exige `rasterio`. Com `--download`, ele refaz o recorte do COG.

## Diagnóstico geográfico (OSM × posição renderizada)

O jogo usa o mesmo referencial local do parque: origem (43.65235, −79.465), X para leste e Z para sul, em metros. O corredor adiciona uma faixa de 14 linhas da grade HRDEM ao norte da grade principal. A faixa usa as mesmas colunas (45..90) e o mesmo passo. Não há segundo sistema de coordenadas nem novo streaming de terreno.

### Dados confirmados (posição exata do OSM no jogo)

| Elemento | OSM | Posição local | Observação |
| --- | --- | --- | --- |
| Entrada High Park Avenue | nó 10949282305, `railway=subway_entrance`, `wheelchair=yes` | (−132.84, −175.67) | A porta do GLB fica sobre este nó, num erro menor que 5 cm (teste `station-corridor.test.js`). |
| Entrada Quebec Avenue | nó 10949282307 | (−157.55, −167.61) | Fica no extremo oeste do volume; não é destino. |
| Estação (nó) | 424028625, `public_transport=station` | (−150.17, −168.85) | Dentro do volume. |
| Semáforo da Bloor × High Park Ave | nó 50367550 | (−20.55, −131.5) | Os postes veiculares aparecem a menos de 26 m dele. |
| Calçada do portal | way 1507795250 (`footway=sidewalk`) | 16,7 m | Primeiro trecho da rota. |
| Travessia da perna oeste da Bloor | way 719506065, com `crossing=traffic_signals`, `crossing:markings=ladder` e `button_operated=yes` | 21,5 m | Recebe pintura em escada e dois postes de pedestre. |
| Calçada oeste da High Park Ave | way 1447849675 | 61,3 m | A TTC indica 62 m. ✓ |
| Plataforma externa de ônibus | way 255411155, “High Park Bus Platform” | 83,2 m até a porta | A TTC indica 87 m. A diferença de 3,8 m vem de a TTC medir a partir do meio-fio, não do nó da esquina. |
| Edifícios da estação | ways 663018121 (`layer=1`: cobertura da plataforma e volume oeste) e 663018120 (corpo leste) | plantas exatas | O volume oeste é recortado da way 663018121 pelos seus próprios vértices. |
| Rota total | — | 182,7 m | Do portal até a porta. |

Travessias pintadas, só onde o OSM registra marcação:

- 719506064, 719506065 e 719506066: escada, semaforizadas;
- 719508510: escada, sem semáforo;
- 1175908404, 1175908405 e 1175908406: `lines`.

A travessia 719506062, junto ao portal, já é desenhada pela arte da entrada (spec 0006). As travessias com `crossing:markings=surface` não recebem pintura.

Mobiliário urbano, também só a partir do OSM:

- 5 postes de iluminação (`highway=street_lamp`);
- 1 estação Bike Share, “High Park Subway Station”, com `capacity=12`;
- 1 árvore mapeada na faixa nova.

Esta zona não tem bancos, lixeiras ou abrigos de ônibus mapeados, por isso o jogo não inventa nenhum.

### Elevação e continuidade do terreno

- Ao longo da rota, o terreno local varia de −0,16 m a +0,49 m, com zero em 111,29 m CGVD2013. O maior degrau entre amostras de 1 m é de 3,4 cm.
- Costura: na borda compartilhada, a grade nova divergia até **16 cm** da grade principal (reamostragem bilinear do HRDEM). A linha sul da grade nova foi substituída pela linha norte da principal. O teste confirma diferença menor que 8 cm a ±5 cm da borda, em toda a largura.
- Dentro do parque, a elevação é idêntica à de antes: o teste compara pontos do parque nas duas versões.

### Alinhamento do portal

A calçada OSM 1507795250 passa a 0,3 m do centro do segundo pilar de alvenaria do portão norte. Esse pilar foi posicionado a partir de fotografia na spec 0006, numa interpretação artística. Como o pilar é sólido, a rota de caminhada usa a abertura de pedestres entre os pilares 0 e 1 (3,3 m livres), 1,6 m a oeste da linha mapeada, e cruza o portão em ângulo reto. A geometria OSM não foi alterada: só a linha de rota das ferramentas de revisão e do mapa contorna o pilar.

### Interpretação artística (não confirmada por dado)

- **Alturas da estação:** o OSM não registra `height` nem `building:levels` para 663018121/663018120. Foram adotados: volume oeste com 5,25 m até o topo da platibanda, cobertura da plataforma com 3,5 m livres (3,98 m no topo) e corpo leste com 4,05 m.
- **Fachada da entrada High Park Ave:** proporção das portas de vidro de correr, caixilhos, placa HIGH PARK sobre a porta, placa TTC vermelha genérica, corrimãos, cor do tijolo e do pré-moldado, ritmo dos pilares da cobertura. Não foi verificada nenhuma fotografia desta entrada. A imagem oficial da TTC mostra a entrada da Quebec Ave.
- **Edifícios do entorno sem altura:** a altura vem de `building:levels` × 3,2 m quando existe (por exemplo, 31367733 com 25 andares). Sem essa tag, vale o padrão do projeto (`buildingHeight`). As fachadas são modulares e ilustrativas, sem lojas nem interiores.
- **Postes:** o OSM marca a travessia e o nó do semáforo, mas não a posição de cada poste. Os postes de pedestre ficam a 1,05 m além do meio-fio e 1,9 m ao lado da faixa.
- **Meio-fio:** é derivado da largura de rua do projeto (`realPathAppearance`), não de `kerb=*` mapeado.

## Jogabilidade

- Ao entrar no parque, o objetivo “Caminhe até a estação High Park” aparece com a distância em linha reta.
- A 60 m da porta, surge o rótulo flutuante “Estação High Park”.
- A chegada vale num raio de 3,2 m do destino, que fica 2,2 m a leste da porta, sobre a plataforma. Ela grava `progress.arrivals['high-park-station'] = {firstArrivedAt}`, mostra um aviso e marca o objetivo como concluído. O álbum e as memórias não mudam.
- A porta é um limite sólido: não há interior, catracas, elevadores, plataformas subterrâneas nem trens.
- Perto das bordas da área urbana aparece um aviso de limite, no máximo a cada 9 s. Fora da faixa do corredor não há chão caminhável.

## Mapa

Com o norte para cima, o mapa mostra o High Park e o corredor continuamente, além de:

- a posição real da personagem;
- Bloor St W, High Park Ave e a estação (quadrado vermelho);
- a rota tracejada e o anel de destino.

O contexto ao norte da Bloor fora da área jogável aparece esmaecido, com o rótulo “fora da área”. A cidade inteira não é marcada como implementada.

## Streaming

- **Células urbanas** de 96 m (`city:x:z`, lane `city`): versão distante em volumes simples, substituída pela versão detalhada ao se aproximar.
- **Setor `city:streets`** (meio-fio, faixas, postes, iluminação, bicicletário): carrega a 150 m e mantém até 230 m.
- **Setor `city:high-park-station`** (GLB e colisores): carrega a 170 m e mantém até 250 m, com apresentação contínua. Enquanto o GLB não chega, aparece um volume simplificado.
- As três lanes também são pré-carregadas na chegada ao portal norte. Nada de Toronto inteira carrega no início: o corredor ocupa 35 KB de OSM, 5 KB de terreno e 82 KB de GLB.
- O dressing procedural do parque (flores, pedras, lampiões vitorianos, árvores sem dado) é excluído da área urbana.

## Colisões

| Elemento | Tipo |
| --- | --- |
| Edifícios OSM, incluindo o volume oeste e o corpo leste da estação | sólido, polígono da planta |
| Porta da estação | sólida: o nó da entrada fica sobre a parede |
| Pilares da cobertura | círculo do raio do pilar |
| Corrimãos | caixa orientada do tamanho do corrimão |
| Postes de semáforo e iluminação | círculo de 0,11 a 0,12 m |
| Bicicletário | caixa do tamanho da fileira de bicicletas |
| Muros e cercas OSM (`barriers`) | sólidos, como no parque |
| Calçadas, travessias e plataforma | livres |
| Norte da faixa do corredor | fora da área caminhável |

Nenhum colisor é maior que a malha correspondente. Não há colisor invisível; o limite norte do corredor é o fim do chão de dados, como na borda do parque.

## Evidências

`tools/review/station-corridor.mjs` faz a caminhada contínua, e `tools/review/station-captures.mjs` gera as capturas. Ambos salvam em `artifacts/reviews/station-corridor/`, pasta fora do Git. As métricas estão na spec 0015, em Resultado.

## Limitações

- Não foi verificada nenhuma fotografia da entrada High Park Avenue: a fachada é uma interpretação, e a comparação foto × render ficou impossível.
- Celulares foram **emulados** (viewport, toque e CPU 4× mais lenta). Nenhum aparelho físico foi testado.
- Blender não estava instalado: o GLB é gerado por script com o GLTFExporter do three, com materiais simples e sem texturas assadas.
- Alturas da estação e de parte do entorno são estimadas (ver acima).
- A rota contorna o segundo pilar do portão, posicionado por fotografia, que fica sobre a calçada OSM.
- Fora do escopo: o resto da Bloor, outras entradas jogáveis, interior da estação, metrô funcional e NPCs.
