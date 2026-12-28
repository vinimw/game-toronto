# Licenças e proveniência de assets

| Arquivo | Origem | Licença e uso |
| --- | --- | --- |
| north-gate.glb | Modelagem original em Blender, escopo Toronto Live | Asset autoral do projeto. O desenho aproxima a arquitetura documentada nas referências da entrada. |
| maple-*, oak-*, sakura-*.glb | Gerador e atlas autorais em tools/art | Assets autorais do projeto. Folhas e flores recortadas por máscara, sem fotografias. |
| toronto-tree-pack.glb | [“Handpainted Tree Pack”, rudolfs, Sketchfab](https://sketchfab.com/3d-models/handpainted-tree-pack-d246b8b4439d44c6adc854ebc5ffc5ba) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modificado: só as árvores verdes (carvalho, bétula, pinheiro, abeto), eixo Y para cima, texturas reduzidas a 512 px (`tools/art/build_toronto_tree_pack.mjs`; SHA-256 da origem em `tools/data/toronto-tree-pack.source.json`). Crédito no rodapé do jogo, cena Toronto. |
| asphalt_track-*.jpg | [Poly Haven · Asphalt Track](https://polyhaven.com/a/asphalt_track) | CC0. Diffuse, normal GL e ARM de 1K reamostrados para 512 px. |
| concrete_pavement-*.jpg | [Poly Haven · Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | CC0. Diffuse, normal GL e ARM de 1K reamostrados para 512 px. |
| stone_wall-*.jpg | [Poly Haven · Stone Wall](https://polyhaven.com/a/stone_wall) | CC0. Diffuse, normal GL e ARM de 1K reamostrados para 512 px. |
| grass_medium_01-*.jpg | [Poly Haven · Grass Medium 01](https://polyhaven.com/a/grass_medium_01) | CC0. Diffuse, normal GL e ARM de 1K reamostrados para 512 px. |
| high-park-gates-sookie.jpg | [“High park gates.jpg”, sookie, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:High_park_gates.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Foto de referência, arquivo original sem alteração e fora dos assets do jogo. |
| Apresentação municipal p. 12 | [City of Toronto · High Park Movement Strategy](https://www.toronto.ca/wp-content/uploads/2026/04/95bc-Presentation-1HPMS-Road-Redesign-Phase-2-Public-MeetingAODA033026.pdf#page=12) | Consultada como referência, sem redistribuição e sem uso como textura. |
| `public/assets/loading/street.webp` e `streetcar.webp` | Imagem de referência enviada pelo dono do projeto em 2026-12-22 (rua ao pôr do sol, Second Cup, bordos, CN Tower, streetcar 512), separada em duas camadas: cenário sem textos, logo e bonde (1672×941) e recorte do bonde com transparência (480×310). Spec [0108](../specs/0108-tela-de-carregamento-animada.md). | Autoria, fonte e licença de redistribuição não informadas pelo dono. Uso na tela de carregamento; a alteração se limita à separação em camadas e ao preenchimento descritos na spec 0108. |
| `public/assets/subway/platform.webp`, `stations/high-park-station.webp` e `stations/union-station.webp` | Imagem de referência enviada pelo dono do projeto em 2026-12-22 (trem chegando na plataforma, placa "Next Stop", símbolo da TTC), sem os textos, a rota e as fotos; as duas fotos redondas foram recortadas dela. Spec [0112](../specs/0112-tela-de-viagem-do-metro.md). | Autoria, fonte e licença de redistribuição não informadas pelo dono. O símbolo da TTC é marca da Toronto Transit Commission. |
| `public/assets/subway/stations/*.webp` (as outras 18) | Capturas do próprio jogo. | Conteúdo do projeto; geografia © OpenStreetMap (ODbL). |

Os arquivos de Poly Haven usam a [licença CC0](https://polyhaven.com/license). As
folhas, a placa do jogo e a arquitetura são originais. AmbientCG e Sapling
foram avaliados como fontes alternativas. Esta entrega usa geometria autoral
e os mapas de Poly Haven.

## Personagens

O [avatar aprovado](approved-character.md) é o modelo ativo no jogo. A documentação registra sua origem, o SHA-256 e as condições conhecidas do pacote recebido.

O estudo do quimono foi derivado do STL `asian-girl-in-kimono.stl` fornecido pelo usuário. A derivação reduz a malha e adiciona cores por vértice. O autor e os termos de redistribuição do STL não foram informados. O GLB derivado fica nos artefatos locais. Os scripts de estudo estão no [arquivo de arte](../../tools/art/archive/character-v3/README.md).

## Vegetação (Fab)

- **Devongreen stylized plant**, de Enkarra3D (https://www.fab.com/listings/c411c8cf-b1e5-4cc7-bc4a-3969d7dd0b8a), usado nos arbustos da entrada norte ([spec 0012](../specs/0012-arbustos-devongreen-na-entrada.md)). Anunciado como gratuito; a licença efetiva (Fab Standard) deve ser conferida pelo responsável do projeto. O GLB em `public/assets/north-entrance/devongreen.glb` é uma versão otimizada por `tools/optimize-devongreen.mjs`; o original fica fora do git, em `/assets/`.
- **Vegetation Stylized Kit**, de Lux Art Studios: baixado, **não usado**. A licença exige crédito visível no projeto e proíbe tornar os assets extraíveis por terceiros; só entra após decisão explícita.
- **Créditos no jogo:** quando houver tela de créditos (fim do jogo), listar Enkarra3D e, se o Lux Kit entrar, LUX ART STUDIOS.

- Coyote em assets/coyote, modelo fornecido pelo usuário, autoria e licença de redistribuição não informadas. Derivação local em public/assets/animals/coyote-rig.glb com simplificação, rig de 20 ossos, pesos e ciclos Walk/Run gerados por tools/art/build_coyote.py.

- **Broadway campus (spec 0100):** modelos autorais gerados por `tools/landmarks/broadway-campus.mjs`; contornos OSM já arquivados em `toronto-midtown.osm-source.json.gz` (ODbL, atribuição mantida). Fotos de CS&P Architects e da paróquia St. Monica usadas somente como referência visual, com direitos dos respectivos autores; nenhuma foto é distribuída no jogo. A referência de Oreo Priest no Wikimedia Commons está em domínio público. Não foram usados modelos ou imagens do Google Maps.

- **Bishop Strachan School (spec 0104):** modelos autorais gerados por `tools/landmarks/bishop-strachan.mjs`; contornos e tags OSM da área (relação 312479 e ways citadas na spec 0104), ODbL, atribuição mantida. Fotos da escola, do campo e da praça vistas em buscas (Flickr, ACO Toronto, ourkids.net, The Canadian Encyclopedia, experienceboarding.ca) e a página da [Wikipedia](https://en.wikipedia.org/wiki/The_Bishop_Strachan_School) usadas somente como referência visual, com direitos dos respectivos autores; nenhuma foto é distribuída no jogo. Não foram usados modelos ou imagens do Google Maps.
- **Backpack1 (spec 0103):** arquivo `assets/backpack1/20261222120532_5e7621f2.glb` fornecido pelo usuário, autor e licença de redistribuição não informados. Derivação em `public/assets/characters/backpack1.glb`, simplificada e com texturas reduzidas por `tools/art/build_backpack.py`. Original e fotos de referência permanecem fora do git.

- **Street resident (spec 0117):** `assets/homeless/20261223015643_6ce2f9c6.glb` e imagens fornecidos pelo usuário; autor e licença de redistribuição não informados. Derivação otimizada em `public/assets/characters/street-resident.glb`, com bake de atlas e redução da malha por `tools/art/build_street_resident.py`. Papelão, copo, manta e bolsa são geometria autoral do projeto, baseada visualmente nas referências locais. Originais e imagens não são versionados.

- **Passos da varanda (spec 0120):** `public/assets/home/balcony-steps.wav`, cinco passos cortados e filtrados por `tools/art/build_balcony_steps.mjs` da gravação [Freesound nº 167685](https://freesound.org/people/cris/sounds/167685/), de cris, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Cópia obtida do pacote npm `com.mavrodiev.asset-library` 1.4.0, que declara a mesma origem e licença.

- **Postcard da cama (spec 0123):** `public/assets/memories/*.webp`, recortes da imagem fornecida pelo usuário, feitos por `tools/art/build_memory_postcard.py`. Autoria e licença de redistribuição não informadas.
- **Fontes manuscritas das memórias (spec 0123):** Caveat, Shantell Sans (pacotes `@fontsource` 5.3.1, subconjunto latino) e Gamja Flower ([Google Fonts](https://github.com/google/fonts/tree/main/ofl/gamjaflower), só as letras usadas), todas sob a SIL Open Font License 1.1, copiada em `public/assets/memories/fonts/OFL.txt`.
- **Som da entrada do postcard (spec 0123):** `public/assets/audio/postcard-*.mp3`, montados por `tools/art/build_postcard_sounds.mjs`. A melodia de prêmio é composição original do projeto, sem samples. O resto vem de arquivos [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/):
  - Papel e lápis: "Page Turn Fast", "Page Turn 2" e "Mech Pencil Writing", do pacote "Books, Paper, Writing (Jan 2021)", de Ben Burnes (abstractionmusic.com).
  - Corpo da batida do selo: `impactSoft_heavy_000`, do pacote "Impact Sounds", de [Kenney](https://kenney.nl/assets/impact-sounds).
  - Cópias do pacote npm `media-cut-workbench-sounds-sfx` (arquivos 015, 014, 166 e 029), que declara a origem de cada arquivo e traz os textos de licença dos dois autores. Aponta para a coleção [CC0-Public-Domain-Sounds](https://github.com/lavenderdotpet/CC0-Public-Domain-Sounds).
- **Sons da rua (spec 0121):** feitos de gravações [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
  - `public/assets/audio/street-steps.wav` (spec 0147), montado por `tools/art/build_street_steps.mjs` a partir de: `footstep_concrete` e `footstep_grass` do pacote [Impact Sounds](https://kenney.nl/assets/impact-sounds), de Kenney (cópia do pacote npm `game-sound-effects`, que declara a mesma origem e licença); [Freesound nº 319224](https://freesound.org/people/worthahep88/sounds/319224/), de worthahep88; e [Freesound nº 251660](https://www.freesound.org/people/blukotek/sounds/251660/), de blukotek (as duas do Minetest Game no Ubuntu, cujo README declara a mesma origem e licença).
  - `public/assets/audio/birds.mp3`, cortado por `tools/art/build_street_birds.mjs`: de [Freesound nº 156826](https://freesound.org/people/kvgarlic/sounds/156826/), de Kevin Garlic (kvgarlic). Cópia do código-fonte do Blanket 0.8.0 no Ubuntu, cujo arquivo de copyright declara a mesma origem e licença.
- **Música da rua (spec 0121):** `public/assets/audio/street-music.mp3`, composição original do projeto, gerada por `tools/art/build_street_music.mjs` sem samples nem gravações de terceiros.
- **Mais duas músicas calmas (spec 0197):** `public/assets/audio/street-music-pads.mp3` (cordas lentas) e `street-music-bells.mp3` (caixinha de música), composições originais do projeto geradas por `tools/art/build_street_music_options.mjs`, sem samples nem gravações de terceiros. Do projeto, sem restrição de uso.
- **Sons da cidade (spec 0197):** carros, fundo de cidade e obras são sintetizados em tempo de execução pela Web Audio API em `src/city-sounds.js` (ruído filtrado e osciladores). Não há arquivo de áudio nem gravação de terceiros: origem e licença são do próprio projeto.

- **Álbum de memórias (spec 0125):** `public/assets/memories/album/header.webp`, recorte do modelo fornecido pelo usuário (`docs/references/memories/album-modelo.webp`); autoria e licença de redistribuição não informadas. As outras miniaturas são fotos do próprio jogo. Montagem em `tools/art/build_memory_album.py`.
- **Source Serif 4 (spec 0125):** `source-serif-4-700.woff2`, pacote `@fontsource/source-serif-4` 5.3.2, SIL Open Font License 1.1, copiada em `public/assets/memories/fonts/OFL.txt`.
- **Ilustrações das seis memórias da casa (spec 0128) e da memória do Second Cup (spec 0142):** fornecidas pelo usuário e hospedadas por ele fora do repositório; a cópia local fica em `assets/memory-uploads/`, ignorada pelo git. Autoria e licença de redistribuição não informadas.

- **Campus da Universidade de Toronto (spec 0147):** `public/assets/landmarks/{university-college,hart-house,soldiers-tower,trinity-college,knox-college,convocation-hall,simcoe-hall,robarts-library,massey-college,wycliffe-college,sanford-fleming,varsity-stadium,back-campus-fields}-{near,far}.glb`, gerados por `tools/landmarks/uoft-campus.mjs` e `uoft-fields.mjs` a partir de contornos e partes do OpenStreetMap (ODbL), sem texturas nem modelos de terceiros. Cores, janelas e todo o detalhe são estimativas originais do projeto.

## Coyote calls · Spec 0234

`public/assets/audio/coyote-calls.mp3`: efeito original gerado com Sound a pedido do dono (2026-12-28), sem música nem fala humana. Dois coiotes com chamados agudos e uivos curtos, curiosos/alertas, sem ataque ou rosnado. Fonte WAV de 7 s e continuação DAT preservadas em pasta privada `assets/coyote-sound/` (não versionada). MP3 derivado sem mudar duração, com libmp3lame qualidade 3; cerca de 130 kB. Não é gravação de campo.
