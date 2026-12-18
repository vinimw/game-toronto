# 0001 · Baseline: arquitetura e decisões do estado atual da `main`

- **Status:** implementada
- **Data:** 2026-12-09 (registro retroativo; `main` em `c79fdd8`)
- **Área:** mapa-dados, render, personagem, controles, camera, memorias, performance, build-tooling, assets
- **Depende de:** —
- **Afeta:** tudo; é a base que as specs seguintes assumem
- **Specs lidas antes de começar:** — (primeira spec)

## Contexto
O projeto já tinha 101 commits quando o processo de specs foi adotado. Esta spec registra as decisões que estavam espalhadas em `AGENTS.md` e em `docs/`, para que tasks futuras saibam o que não devem quebrar. Foi escrita lendo documentação e estrutura de arquivos, **sem rodar o jogo, os testes ou o build**. Em caso de divergência, o código e os docs específicos de cada área valem mais que esta síntese.

O `README.md` raiz está parcialmente defasado (ainda fala em terreno plano e em "sem chunks", mas existem `high-park-terrain.js`, `world-streaming.js` e dados HRDEM). Não foi corrigido aqui.

Existia uma cópia antiga e não sincronizada do projeto em `jobs/game-love-high-park` (POC 0.1 com ~600 linhas de JS). **O repositório `game-toronto` é a fonte da verdade**, conforme decisão do usuário.

## Decisões vigentes (e porquês)

### Dados geográficos
1. **Dados geográficos separados da visualização.** `tools/` e `src/map-loader.js` cuidam de geografia; `src/world.js` desenha. A estilização muda sem mexer na fidelidade espacial. (`AGENTS.md`)
2. **Fontes: OpenStreetMap (ODbL) e HRDEM** para terreno. Nunca Google Maps (tiles, Street View, modelos 3D). A atribuição aparece no jogo. (`docs/HIGH_PARK_OSM.md`)
3. **Importação reproduzível e offline:** `npm run map:import` lê a resposta arquivada em `tools/data/high-park-north.osm-source.json`, sem rede.
4. **Contrato de coordenadas:** o manifesto usa WGS84 (`{lat, lon}`); cada região declara origem, bbox e posição local em metros (X leste, Z sul). `latLonToLocal`, `localToLatLon` e `reprojectLocal` convertem entre origens. Coordenadas locais nunca são copiadas entre cenas. (`docs/REGION_SCENES.md`, `docs/world/HIGH_PARK_V1_RELEASE.md`)
5. **Honestidade sobre o que é real:** Toronto é cena demonstrativa e não pode ser descrita como mapa fiel. O High Park usa OSM real, com fallback ilustrativo (`?map=demo` força o demo). A âncora de transição `43.6508, -79.4651` **não é um portão físico verificado**.

### Regiões e streaming
6. **Uma região construída por vez.** `regions.js` (manifesto), `scenes/load-region.js` (carga sob demanda), `scene-manager.js` (valida, descarta a cena antiga, constrói a nova, reaproveita avatar). Um renderer, uma câmera, um avatar, um conjunto de listeners. Transição por interação (E ou botão), com trava contra transições concorrentes.
7. **Falha de transição preserva a cena anterior.** Se a construção falha, descarta o parcial e reconstrói a região anterior na posição anterior.
8. **Streaming de High Park (`?park=expanded`):** setores de 16 intervalos HRDEM (~129 × 128 m), malha de terreno em chunks de 32; fila com previsão de 2 s de movimento e até 26 m na direção da câmera; lotes de edifícios construídos em fatias de ~3 ms entre frames; instalação atômica; no máximo 2 downloads/decodificações simultâneos; cache binário de 8 MiB; setor fora de alcance libera materiais, texturas, instâncias e sombras; nova tentativa após 2,5 s em falha de arte. (`docs/WORLD_STREAMING.md`)
9. **Novo landmark segue um roteiro:** âncora geográfica e footprint no manifesto de dados, colisões e interações persistentes separadas do GLB, base sempre navegável mesmo sem a arte.

### Personagem, câmera e controles
10. **Personagem aprovada:** `public/assets/characters/character_deformacao.glb` (176.000 triângulos, 36 ossos, 7 clipes), mantida byte a byte. Avatar procedural é fallback durante a carga e em erro. Autor e termos de licença do pacote **não foram informados**. (`docs/art/approved-character.md`)
11. **Animação e IK dependem do preset de qualidade:** High (mais subpassos de molas), Balanced (menos iterações), Low (cabelo simplificado, sem IK nem sombra do avatar). Trocas de cena e descontinuidades reiniciam bloqueio dos pés e molas.
12. **Rig de terceira pessoa:** esterço contínuo integrado uma vez como velocidade angular; o heading define orientação e alvo da câmera no mesmo frame; o yaw renderizado entra só na interpolação da câmera, para evitar realimentação. Modo Estável mantém A/D laterais. Corrida é toggleável. (`docs/THIRD_PERSON_RIG.md`, `docs/SPEED_CONTROL.md`)
13. **Mobile é requisito de primeira classe:** joystick (componente horizontal governa o esterço), segundo toque para câmera, botão de ação.

### Memórias e estado
14. **Memórias são dados** em `src/memories.js` (ID, região, âncora, título, narrativa, raio, imagem opcional) e **fictícias** até o usuário fornecer conteúdo. A `memory-001` ancora na calçada OSM 225583279; se a feição se afastar mais de 3 m ou o ponto deixar de ser caminhável, o ponto não é colocado.
15. **Estado do jogador independente das cenas** (`game-state.js`): inventário, memórias desbloqueadas e progresso em `localStorage`, formato versão 2, com migração da chave original `game-love-memory-001`. Falha de storage mantém o estado só na sessão.
16. **O conteúdo do build é público.** Só textos e imagens autorizados para publicação entram em `src/` ou `public/`. Fotos privadas não vão para o repositório (repo público).

### Build, publicação e revisão
17. **Vanilla Three.js 0.187 + Vite 7, sem framework de UI** e sem dependências novas arbitrárias. `playwright-core` só em devDependencies, para o export de revisão.
18. **Deploy no GitHub Pages por Actions** (`deploy.yml`: `npm ci`, testes, build, verificação, envio de `dist`). A base vem de `configure-pages`, ou de `PAGES_BASE_PATH` / `PAGES_REPOSITORY_NAME`. URLs de assets em JS passam por `src/asset-url.js` (`import.meta.env.BASE_URL`).
19. **`tools/check-pages-dist.mjs` falha o deploy se houver arquivo desconhecido em `public/` ou `dist/`.** Novas imagens, vídeos ou assets exigem aprovação explícita e inclusão na lista do verificador.
20. **Review Export** (`npm run review:export`, `docs/REVIEW_EXPORT.md`) gera capturas e JSONs de aceite; `artifacts/reviews/` fica fora do git. Evidência rejeitada não conta como validada.
21. **Fidelidade visual em áreas prioritárias:** comparar vistas desktop e mobile com a referência documentada antes de aceitar mudanças em arquitetura, folhagem, materiais ou iluminação. (`AGENTS.md`)
22. **Fluxo de trabalho:** commits convencionais e branches pequenas; testes com `npm test` (node:test + testes do importador).

## Alternativas consideradas
Não documentadas na origem, salvo: `meshwalk` e `three-player-controller` foram avaliados e **não adotados** para o rig (incompatibilidade de versão do Three.js ou dependências extras); AmbientCG e Sapling foram avaliados como fontes de assets alternativas a Poly Haven (`docs/THIRD_PERSON_RIG.md`, `docs/art/asset-licenses.md`).

## Impactos e riscos
- Aumentar bbox, setores carregados ou geometria afeta FPS mobile (itens 8 e 11). **FPS em aparelho físico ainda não foi validado** (backlog V2).
- Mudar a chave ou o formato do `localStorage` quebra progresso salvo (item 15).
- Mudar o formato do JSON importado exige atualizar `map-loader.js`, `world.js`, `geo.js`, `tools/import_osm.py` e seus testes juntos.
- Adicionar arquivo em `public/` sem atualizar o verificador derruba o deploy (item 19).
- Mudar o rig de câmera/locomoção toca quase todos os controles (itens 12 e 13) e os testes de movimento.

## Lacunas conhecidas (do backlog V2 e docs)
FPS e streaming em Safari iOS e Chrome Android físicos; 14 casos de fundação extrema de edifícios; recintos do Zoo e equipamentos do playground; itinerário verificado do Trackless Train; interiores, NPCs, clima e ciclo dia/noite.

## Resultado
Registro retroativo; nenhum código alterado.

## Notas posteriores
*(append-only)*
- **0003:** o projeto passou a se chamar Toronto Live. Os itens 15 (chave de `localStorage`, agora `toronto-live-progress-v1`, com migração da `game-love-progress-v1`), 18 (nome do workflow de deploy) e 20 (Review Export: `window.torontoLiveReview`, `toronto-live-review.zip`) foram alterados. O nome `game-love-high-park` citado no contexto acima é o antigo.
- **0004:** `buildingHeight` passa a assumir 1 pavimento para garagens/telheiros e 4 para `apartments` sem tag (item das alturas); edifícios genéricos ganham telhado inferido, fachadas por shader e `userData.representation` como inferência ilustrativa. Review Export passa a registrar `roofRise`/`roofExtent`. FPS em aparelho físico segue não validado.
- **0005:** o loading passou a mostrar progresso real por fase (item 8, "loading por etapas"); a liberação do primeiro quadro agora aguarda todos os setores desejados na chegada e a pré-compilação de shaders. Avatar aprovado (item 10) é baixado dentro do loading, via Cache Storage com chave versionada; o arquivo continua byte a byte o mesmo. Item 19: nenhum arquivo novo em `public/`; o manifesto de assets é embutido no JS.
- **0007:** a personagem aprovada (item 10) ganhou um aceno de ocioso procedural sobre o clipe `Idle` (sem alterar o GLB, que segue byte a byte) e o IK dos pés (item 11) tem o peso reduzido enquanto ela se vira para a câmera; ver 0007.
- **0008:** o esterço do joystick (item 13) passou a ter zona morta, curva de potência e taxa máxima menor (~86°/s); a regra "horizontal governa o esterço, magnitude a velocidade" segue igual; ver 0008.
- **0009:** o peso do `FootIK` (item 11) cai a zero enquanto a personagem dá passos na virada do aceno (`turn-steps.js`); ver 0009.
- **0009 (ampliada):** `WALK_SPEED`/`RUN_SPEED` passaram de 5,1/9 para 3,0/5,5 (`src/player-speed-settings.js`); animação inalterada; ver 0009.
- **0014:** o GLB da personagem continua byte a byte; as texturas dele passam a ter o gutter entre ilhas UV preenchido na carga (worker), sem mudar texels das ilhas.
- **0015:** o mundo do High Park ampliado (`?park=expanded`) continua para o norte até a estação High Park, sem troca de cena. Usa a mesma origem e a mesma projeção, e o terreno HRDEM ganha uma grade irmã de 14 linhas (`composeTerrain`). O streaming tem novas lanes `city`, `city-streets` e `city-assets`. `createWalkTest` aceita `areas`, uma união de caixas caminháveis. O save ganha `progress.arrivals`, com a versão inalterada. O GLB da personagem segue igual byte a byte.
- **0015 (revisão "cena Toronto"):** a nota anterior foi substituída. O High Park voltou a ser igual ao da `main`, sem terreno irmão, lanes urbanas nem `areas` em `createWalkTest`. A região `toronto` deixou de ser demonstrativa: é a cidade real em volta da estação High Park (OSM, chão plano), com o portal do portão levando ao parque. A cena demonstrativa continua como fallback (`?map=demo`). O save mantém `progress.arrivals`, com a versão inalterada.

- [0071](0071-direcao-do-joystick-mobile.md) ajusta a caminhada para trás e o rumo durante a órbita touch.
