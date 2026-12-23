# 0081 · 6 Parkwood Ave e o bairro de Parkwood (Toronto V14)

- **Status:** implementada; **Parkwood segue pendente de ajustes visuais até o OK explícito do dono** (ver Pendências)
- **Data:** 2026-12-19
- **Área:** landmark, render, colisão, mapa-dados, ui, performance
- **Depende de:** 0043 (pipeline de landmarks), 0077 (Midtown: St Clair West e o caminho a pé até Parkwood), 0078 e 0079 (padrão de landmark com âncoras e descoberta; `edges` de `src/the-parker.js` é reaproveitado)
- **Afeta:** `tools/toronto_corridor.py` (`LANDMARKS`), `tools/landmarks/` (`parkwood-6.mjs`, `build-landmarks.mjs`), `public/data/toronto-landmarks.json`, `public/data/toronto-city.osm.json`, `public/data/toronto-context/toronto_22_-19.json`, `public/assets/landmarks/parkwood-6-*.glb`, `src/parkwood.js` (novo), `src/toronto-landmarks.js`, `src/toronto-objectives.js`, `src/local-map.js`, `tools/check-pages-dist.mjs`, `tools/test_import_toronto_city.py`, `tests/parkwood.test.js`, `tools/review/parkwood-6.mjs`
- **Specs lidas antes de começar:** INDEX, 0043, 0077, 0078, 0079
- **Numeração:** 0080 está reservada para a V13.1 (outra PR em andamento). Esta PR roda em paralelo com ela, por pedido do dono, mesmo com a issue pedindo para esperar a versão anterior.

## Contexto
Task V14 do board (issue #49): bairro residencial em volta de 6 Parkwood Ave com a fachada externa, a rua e a futura entrada da casa. Só o exterior. O interior fica bloqueado até a V20; nenhuma cena falsa é aberta e o ponto inicial do jogo não muda.

## Identificação (fontes)
- 6 Parkwood Ave é o prédio OSM 106100836 (`building=apartments`, 9 andares, `name=6 Parkwood Avenue`), em 43,6852 N, −79,4099 O. A estação que o serve é **St Clair West** (Line 1), a cerca de 550 m (spec 0077).
- O OSM dá a volumetria em escada por `building:part`: núcleo de 9 andares (663869181), faixa de 8 (1018887362), 7, 6, 5, 4, 3 andares descendo para St Clair e uma baia térrea de 1 andar (1018887360).
- A frente fica a leste, na Parkwood Ave (que corre NNE–SSW); a fachada longa ao sul dá para St Clair Ave W. A calçada oficial fica a ~2 m da fachada leste.
- Casas vizinhas na Parkwood Ave (7, 8, 9, 10, 11, 15 e 17) continuam nos setores; o modelo só veste a frente delas.
- **Revisão 1 (feedback do dono, com foto de referência):** o prédio real é um condomínio moderno de ~9 andares, com revestimento de painéis metálicos cinza, janelas de piso a teto em caixilhos claros, colunas verticais de painéis cor de cobre/madeira entre as baias, base de tijolo escuro, térreo envidraçado entre pilares cor de cobre e varandas recuadas com guarda-corpo de vidro nos andares altos. A primeira versão (tijolo vermelho clássico) estava errada. A foto serviu **só como observação**: a descrição acima está nas nossas palavras e nenhuma imagem foi copiada, usada como textura ou incluída no repositório (regra do projeto).
- Medidas, proporções e posição exata da porta continuam estimadas. Nenhuma unidade, código de acesso ou dado pessoal entra no repositório.

## Decisão
1. **Um landmark no pipeline da 0043**: `parkwood-6` (contorno 106100836; as 9 partes saem dos setores com ele; 7 casas como `refs`). Só o setor `toronto:22:-19` mudou.
2. **Modelo gerado** (`tools/landmarks/parkwood-6.mjs`, geometria original, sem textura): massa em escada pelas partes, platibanda, caixa de escada/máquinas; fachada de painéis cinza com janela de piso a teto em caixilho claro em cada baia (3,2 m) de cada andar, colunas cobre a cada três baias, base de tijolo escuro, térreo envidraçado, varandas recuadas com guarda-corpo de vidro (cerca de um quinto das baias dos andares 4 a 9) e cornija. Entrada na Parkwood Ave: porta envidraçada embutida, moldura cobre, toldo escuro, três degraus e dois canteiros. Paisagismo só onde o chão está livre (checado contra calçadas, ruas e prédios dos setores): sebes, árvores, um poste e um banco. Nas casas vizinhas: varanda com telhado e degraus, sebes laterais. `parkwood-6-far`: só a massa.
3. **Colisão**: o contorno é sólido (regra da 0043). Calçadas, ruas, faixas, árvores de rua e postes já vêm dos setores do Midtown (0077); nada foi inventado.
4. **Âncoras** (`src/parkwood.js`, `content: 'pending'`): `parkwood-6:entrance`, `parkwood-6:street-view` (do outro lado da Parkwood Ave) e `parkwood-6:st-clair-side` (lado da St Clair Ave W). Todas fora de qualquer obstáculo.
5. **Contrato da futura entrada** (`homeEntry()`, id `parkwood-6:home-entry`): `enabled: false`, `blockedBy: 'interior-v20'`, `interiorScene: null`; gatilho (ponto da porta, raio 1,6 m, só por fora), `exteriorArrival` (como se chega à porta), `exteriorExit` (onde o personagem reaparece ao sair, de frente para a rua) e `saveKey: 'homeEntry'` reservado, sem escrita no save. Nada em `src/` lê o contrato além de `parkwood.js` (teste); `main.js` não foi tocado, então o spawn inicial segue o mesmo.
6. **Mapa e descoberta**: contorno e rótulo "6 Parkwood Ave" saem pelo desenho de landmarks; o distrito do mapa "Midtown · St Clair West · Parkwood" passa a incluí-lo; descoberta na porta (7 m, por fora), texto em inglês, nunca objetivo.
7. **Limites do bairro** (`PARKWOOD_BOUNDS` = [4380, −3790, 4560, −3600] m): St Clair Ave W ao sul, as casas da Parkwood Ave até o nº 17 ao norte, a Shorncliffe Ave a oeste, o lado leste da Parkwood a leste. Dentro das caixas do Midtown da 0077; nenhum outro distrito foi ampliado.

## Alternativas consideradas
- Entrada falsa ou cena provisória — rejeitada: a issue proíbe; só o contrato travado.
- Texturas de fachada por foto — rejeitada: regra do projeto (nada do Google Maps) e peso no celular.
- Reconstruir as casas vizinhas inteiras — rejeitada: já existem nos setores; só se veste a frente.
- Novo parâmetro de produção para spawn por URL — adiada: o `?city=x,z,yaw` do modo dev já atende o teste e evita conflito com a V13.1.

## Impactos e riscos
- Dados: só o setor `toronto:22:-19`, `toronto-city.osm.json` e `toronto-landmarks.json`.
- Desempenho: GLB near de 812 KB (15,7 mil triângulos) carrega a 500 m; far de 16 KB.
- O contorno OSM não traz o recuo real entre a calçada e a fachada leste (~2 m): degraus ficam colados na parede.

## Resultado
- **Arquivos**: ver *Afeta*; dados e GLBs gerados.
- **Testes**: `npm test` 437/437 (7 novos em `tests/parkwood.test.js`: identidade e partes, setores sem o prédio, LOD e Pages, colisão, âncoras e descoberta, contrato travado sem spawn novo, e conectividade a pé e laço a partir de St Clair West ida e volta); `npm run build` e o build do Pages (`/game-toronto/`) mais `check-pages-dist` OK.
- **Medição** (`tools/review/parkwood-6.mjs`, Chromium com renderização por software, 5 vistas, sem erros de console): 141 a 219 draw calls e 1,24 a 2,19 M de triângulos na cena inteira. **Não foi medido p95 de frame nem desempenho em celular**: sem GPU (1–2 FPS por software), então esses números não valem como FPS. Medir em GPU real e no celular antes de expandir o mapa.
- **Limitações**: fachada interpretada a partir da descrição do dono (largura de baia, janelas, cores, porta e toldo estimados; os recuos e a distribuição das varandas não seguem o prédio real); sem sacadas, sem texto nem número na porta, sem interior; sem parque mapeado perto (só jardins e gramados do OSM); sem referência do dono usada; sem comparação aérea contra imagem de referência (nenhuma recebida).
- **Checklist manual**: ir de metrô até St Clair West e andar até 6 Parkwood Ave; comparar a entrada e a vizinhança com as referências aprovadas; andar pelas ruas ao redor e testar colisão; conferir que não há cena de casa nem mudança do ponto inicial.
- **Teste direto (dev)**: `npm run dev` e abrir `/?city=4467.85,-3660.01,1.849` (porta), `/?city=4480.4,-3662.66,1.849` (do outro lado da rua) ou `/?city=4448.97,-3638.55,0.299` (lado da St Clair).

## Pendências (aberto até o OK do dono sobre Parkwood)
- O dono aprovou abrir a PR, mas pediu **ajustes visuais adicionais em Parkwood**, principalmente no prédio de 6 Parkwood Ave (proporções, janelas, varandas, cores e a região em volta devem ficar bem fiéis ao real). Esta spec e a V14 **não estão fechadas**: Parkwood fica pendente até o dono dar o OK. Novos ajustes entram nesta mesma spec/PR.
- O dono também registrou itens pendentes nas regiões de **The Parker** (V12) e **Eglinton** (V11); não fazem parte desta PR e serão tratados à parte.

## Notas posteriores
*(append-only)*
- 2026-12-19: PR aberta com a revisão 1 da fachada; Parkwood segue pendente de ajustes até o OK do dono. Não fazer merge antes disso.
- 2026-12-20: spec 0085 (V15.02) liga 6 Parkwood Ave a Casa Loma a pé; o landmark `parkwood-6`, as âncoras e o contrato travado da casa não mudam; as âncoras de Parkwood passam a valer em `?spawn=` (`?spawn=parkwood-6`).
- 2026-12-22: a [spec 0118](0118-interior-do-apartamento-parkwood-v20.md) destrava a entrada da casa: `homeEntry()` passa a `enabled:true` com `interiorScene:'parkwood-home'`. O exterior não muda e segue pendente do OK do dono.
