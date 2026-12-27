# Toronto Live · Toronto / High Park · POC 0.1

Protótipo jogável de exploração em terceira pessoa por Toronto, com visual low-poly estilizado, geografia baseada em dados reais e foco em desktop + celular.

**Status:** prova de conceito. **Toronto é uma cena demonstrativa e ilustrativa**, não um mapa fiel. O **High Park** usa geometria do OpenStreetMap em dois níveis:

| Modo | Como abrir | O que carrega |
| --- | --- | --- |
| Entrada norte (só desenvolvimento) | `/?park=basic` | Recorte OSM de aproximadamente 400 × 400 m na entrada norte, em terreno plano (rápido de carregar, para ferramentas e testes) |
| High Park ampliado (padrão, spec 0210) | `/` (também `/?park=expanded`) | Recorte OSM maior com **terreno HRDEM**, carregamento por setores (streaming), entrada, Nature Centre, conjunto esportivo, Cherry Hill, Grenadier Pond, Maple Leaf Gardens, Grenadier Café, Trackless Train (estático) e Zoo |
| Demonstrativo | `/?map=demo` | Cena ilustrativa do High Park, usada também como fallback se os dados não carregarem |

O rodapé indica se a cena atual é **OSM REAL** ou **DEMO**.

## Executar no Mac / PC

Requisitos: Node.js 20.19+ ou 22.12+, Python 3.10+, internet na primeira instalação.

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. O jogo começa em **Toronto DEMO**. Aproxime-se do portal de madeira e use `E` (ou o botão na tela) para **entrar no High Park**. A saída do parque oferece **Voltar a Toronto**, com o mesmo personagem e o mesmo progresso. O High Park abre sempre ampliado (spec 0210); para o recorte pequeno da entrada norte, abra `http://localhost:5173/?park=basic`.

Antes do mundo aparece a [seleção de personagem](docs/specs/0065-tela-de-selecao-de-personagem.md); depois o jogo começa no portão do High Park, na Bloor St W.

Para evitar conflito com outros projetos na porta padrão:

```bash
npm run dev -- --port 5175 --strictPort
```

### Parâmetros de URL

| Parâmetro | Efeito |
| --- | --- |
| `?character=man`, `?character=woman`, `?select=0` | Entra direto no jogo, sem a tela de seleção de personagem |
| `?map=demo` | Força a cena ilustrativa do High Park |
| `?park=basic` | Abre o recorte pequeno da entrada norte em vez do High Park ampliado (que é o padrão e também aceita `?park=expanded`) |
| `?entrance=legacy` | Na prévia ampliada, usa a entrada anterior em vez da arte atual |
| `?review=1`, `?streaming=eager`, `?grounding=v1`, `?grounding=legacy`, `?collision-debug` | Diagnóstico, **somente no servidor de desenvolvimento** |
| `?throttle=400`, `?fail=texto`, `?flaky=texto`, `?precompile=off` | Simulam rede lenta, falha de download e comparam a pré-compilação, **somente no servidor de desenvolvimento** ([LOADING](docs/LOADING.md)) |

## Reproduzir os dados do recorte norte

```bash
npm run map:import
```

O comando lê a [resposta arquivada da API OSM](tools/data/high-park-north.osm-source.json) e grava `public/data/high-park.osm.json` **sem rede**. O recorte cobre Bloor Street West, a calçada da entrada norte e o High Park Nature Centre, na extensão (sul, oeste, norte, leste) `43.65055, -79.467485, 43.65415, -79.462515`. Os elementos de origem mantêm seus IDs e coordenadas WGS84 no arquivo arquivado. A cena usa metros locais (X leste, Z sul), com recorte nas bordas. Veja [proveniência, verificação e limitações](docs/HIGH_PARK_OSM.md).

Os dados da prévia ampliada e do terreno ficam em `public/data/` (`high-park-expanded.osm.json`, `high-park-terrain.json`). As ferramentas de extração estão em `tools/` (`extract_high_park_south.py`, `import_terrain.py`); o método está em [High Park reconstrução V2](docs/HIGH_PARK_RECONSTRUCTION_V2.md).

## Controles

| Plataforma | Controle |
| --- | --- |
| PC | `W A S D` mover · arrastar o mouse gira a câmera · rolagem dá zoom |
| PC | `Shift` ou botão **↟ Correr** para correr · `C` recentraliza a câmera |
| PC | `E` interagir (memória, portais) · `I` álbum · `M` mapa · `Esc` fecha painéis |
| PC (desenvolvimento) | `+` / `-` (ou `=`) ajustam o painel de velocidade de 1× a 5× |
| Celular | joystick à esquerda · deslizar o lado direito gira a câmera · ↟ para correr · botão de ação para interagir |

O comportamento do esterço e da câmera está em [Rig de terceira pessoa](docs/THIRD_PERSON_RIG.md); o painel de velocidade, em [Speed control](docs/SPEED_CONTROL.md).

O progresso (memórias descobertas, inventário e álbum) fica no `localStorage` do navegador, **somente naquele dispositivo e origem**. Veja [Descobertas e álbum](docs/MEMORIES.md).

## O que funciona

- Terceira pessoa com câmera de acompanhamento, colisão com prédios, água e obstáculos, e correr.
- Personagem animada aprovada (GLB com 36 ossos), com IK de pés e molas de cabelo e roupa, em três níveis de qualidade (High, Balanced, Low). Um avatar procedural serve de fallback. Veja [Personagem aprovada](docs/art/approved-character.md).
- Duas regiões ligadas por portais (Toronto demonstrativa e High Park), com apenas uma região construída por vez. Veja [Regiões e transições](docs/REGION_SCENES.md).
- Mapa local, caminhos, edifícios, água e áreas verdes a partir do OSM; terreno HRDEM e **streaming de setores** na prévia ampliada. Veja [World streaming](docs/WORLD_STREAMING.md).
- Edifícios do OSM com telhados, janelas, portas e materiais inferidos de forma procedural (ilustrativos; veja [fachadas](docs/art/building-facades.md)).
- Arte estilizada autoral: entrada norte, vegetação em `InstancedMesh`, Cherry Hill, Grenadier Pond, Maple Leaf Gardens e Zoo. Veja [docs/art](docs/art/).
- Uma memória fictícia com narrativa, imagem opcional e álbum persistido.
- Interface responsiva para desktop e celular, contador de FPS e painel de velocidade de desenvolvimento.
- Publicação estática por GitHub Actions e pacote de revisão externa (abaixo).

## O que ainda não funciona / limites

- **Desempenho em aparelhos físicos não foi validado.** Os testes mobile usam Chromium emulado; Safari iOS e Chrome Android reais continuam pendentes ([backlog V2](docs/world/HIGH_PARK_V2_BACKLOG.md)). Meça o FPS antes de ampliar a cobertura.
- O recorte padrão da entrada norte é plano; a elevação existe só na prévia ampliada.
- Não há transporte TTC, streetcars, NPCs, interiores, áudio, clima, ciclo dia/noite ou missões múltiplas. O Trackless Train é estático, porque não há itinerário digital verificado.
- Edifícios são volumes extrudados de footprints OSM, com altura estimada quando ausente; não há fachadas reais. 14 casos de fundação extrema seguem sinalizados.
- O OSM pode não conter todas as feições, e multipolígonos com furos não são processados.
- Toronto fora do High Park é ilustrativa. A âncora entre as regiões (`43.6508, -79.4651`) é uma referência de protótipo, **não um portão físico verificado**.
- A memória é uma demonstração fictícia, não uma história pessoal.

## Arquitetura

Vanilla **Three.js + Vite**, sem framework de interface, para medir o custo de renderização sem camadas extras. Dados geográficos e visual ficam separados: `tools/` e `src/map-loader.js` cuidam da geografia, e `src/world.js` a desenha.

```text
src/
  main.js                 bootstrap, HUD, câmera, interação, mapa e álbum
  regions.js              manifesto de regiões, portais e âncoras geográficas
  scene-manager.js        carga, troca e descarte de regiões
  scenes/                 Toronto demonstrativa e carregador de regiões
  map-loader.js           escolhe snapshot OSM, prévia ampliada ou demo
  world.js                malhas de vias, água, prédios, árvores e marcadores
  world-streaming.js      setores carregados por distância
  asset-fetch.js, loading-progress.js, preload*.js   download com cache e retry, progresso real do loading
  high-park-*.js          dados, terreno, streaming e zoo do High Park
  controls.js, movement.js, player-controller.js
  third-person-rig.js, camera-follow.js
  approved-character/     avatar aprovado, locomoção, IK e molas
  game-state.js, memories.js, memory-ui.js
  geo.js                  projeção local e utilitários geométricos
public/data/              recortes OSM e terreno HRDEM
public/assets/            personagem e texturas autorais/CC0 aprovadas
tools/                    importadores, verificação do deploy, arte e revisão
tests/                    testes com o runner nativo do Node
docs/                     documentação técnica por área
docs/specs/               specs: decisões, alternativas e impactos de cada task
```

## Validação

```bash
npm test
npm run build
```

`npm test` roda os testes JavaScript (`node --test`) e os testes offline do importador. Em desktop e em celular na **mesma rede Wi-Fi**, acesse o IP do computador na porta `5173` e verifique joystick, câmera, memória e FPS no iPhone/Safari e no Android/Chrome. Confirme **OSM REAL** no rodapé antes de avaliar a fidelidade de Toronto. O histórico de estabilização está em [Stage 1 — Validation](docs/STAGE_1_VALIDATION.md).

### Pacote para revisão externa

```bash
npm run review:export
```

Gera capturas e relatórios em `artifacts/reviews/toronto-live-review.zip`. Use `npm run review:compare` para comparar com uma versão anterior. Veja [instalação, pontos de captura e solução de problemas](docs/REVIEW_EXPORT.md).

## Publicação

O deploy usa **GitHub Actions** e GitHub Pages: o workflow instala, roda os testes, compila, verifica os arquivos de `public/` e envia só `dist`. Um push em `main` ou a execução manual inicia a publicação. O endereço do projeto tem a forma `https://USUARIO.github.io/REPOSITORIO/`, e a prévia ampliada abre com `?park=expanded`. Arquivos desconhecidos em `public/` fazem o deploy falhar de propósito. Detalhes, variáveis e solução de problemas em [GitHub Pages](docs/GITHUB_PAGES.md).

## Documentação

| Assunto | Documento |
| --- | --- |
| Dados OSM, proveniência e limites | [HIGH_PARK_OSM](docs/HIGH_PARK_OSM.md) · [Reconstrução V2](docs/HIGH_PARK_RECONSTRUCTION_V2.md) · [Landmarks](docs/HIGH_PARK_LANDMARKS.md) |
| Regiões, streaming e Toronto | [REGION_SCENES](docs/REGION_SCENES.md) · [WORLD_STREAMING](docs/WORLD_STREAMING.md) · [LOADING](docs/LOADING.md) · [Briefing de Toronto](docs/world/TORONTO_CITY_EXPANSION_BRIEF.md) |
| Controles, câmera e velocidade | [THIRD_PERSON_RIG](docs/THIRD_PERSON_RIG.md) · [SPEED_CONTROL](docs/SPEED_CONTROL.md) |
| Memórias e progresso | [MEMORIES](docs/MEMORIES.md) |
| Arte, personagem e licenças | [docs/art](docs/art/) · [Licenças de assets](docs/art/asset-licenses.md) |
| Estado da V1 e próximos passos | [V1 release](docs/world/HIGH_PARK_V1_RELEASE.md) · [Backlog V2](docs/world/HIGH_PARK_V2_BACKLOG.md) |
| Revisão e publicação | [REVIEW_EXPORT](docs/REVIEW_EXPORT.md) · [GITHUB_PAGES](docs/GITHUB_PAGES.md) |
| **Decisões do projeto** | [docs/specs](docs/specs/INDEX.md) |

## Como contribuir (specs)

Toda task segue o processo de specs: leia o [índice](docs/specs/INDEX.md), crie uma spec antes de implementar e a atualize ao final. As regras estão em [docs/specs/README.md](docs/specs/README.md); os princípios de desenvolvimento, em [AGENTS.md](AGENTS.md).

## Dados, crédito e licenças

A geometria vem do [OpenStreetMap](https://www.openstreetmap.org/copyright). **© OpenStreetMap contributors**, dados disponíveis conforme ODbL 1.0, com atribuição apresentada no jogo no modo OSM. Se redistribuir dados adaptados, verifique suas obrigações segundo a ODbL. O terreno usa HRDEM; as fontes e condições estão em [docs/art/asset-licenses.md](docs/art/asset-licenses.md) e nos documentos de dados acima. As texturas PBR são CC0 (Poly Haven); folhas, placa e arquitetura da entrada são autorais. As árvores de rua da cena Toronto usam o “Handpainted Tree Pack” de rudolfs (Sketchfab, CC BY 4.0), com crédito no jogo. **O pacote da personagem não informa autor nem termos de licença**; a origem e o SHA-256 estão em [Personagem aprovada](docs/art/approved-character.md). Nenhum dado ou asset do Google Maps é copiado. O código deste protótipo é original e não reproduz assets do Summer Afternoon, usado apenas como referência de direção artística.
