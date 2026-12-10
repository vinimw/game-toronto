# Índice de specs

Ler este arquivo **antes** de qualquer task. Regras em [README.md](README.md).

| ID | Título | Status | Área | Afeta |
| --- | --- | --- | --- | --- |
| [0001](0001-baseline-arquitetura-atual.md) | Baseline: arquitetura e decisões do estado atual da `main` | implementada | mapa-dados, render, personagem, controles, camera, memorias, performance, build-tooling, assets | tudo |
| [0002](0002-processo-de-specs.md) | Processo de specs para toda task | implementada | processo | todas as tasks futuras |
| [0003](0003-renomear-para-toronto-live.md) | Renomear o projeto para "Toronto Live" e atualizar o README | implementada | processo, ui, memorias, build-tooling, assets | 0001 (itens 15, 18, 20), skills, Review Export, progresso salvo |
| [0004](0004-casas-e-edificios-realistas.md) | Gráfico mais realista e pintado (casas, luz, vegetação, chão) | proposta | render, mapa-dados, performance, assets | `world.js`, lotes de edifícios, `buildingHeight`, auditoria do Review Export |
| [0005](0005-carregamento-real-com-progresso.md) | Carregamento real com progresso, pré-compilação e cache entre visitas | implementada | performance, assets, ui, render, build-tooling | 0001 (itens 8, 10, 19), 0004 (custo de carga), `main.js`, `scene-manager.js`, loader de assets/mapa/avatar, streaming (liberação do 1º quadro), tela de transição |
| [0006](0006-comeco-do-high-park-mais-fiel.md) | Começo do High Park mais fiel à referência | implementada | render, assets, performance | `north-entrance-art.js`, `world.js` (obstáculos da entrada), 0004 (custo de triângulos e de chamadas do setor da entrada) |
| [0007](0007-aceno-de-ocioso-da-personagem.md) | Aceno de ocioso da personagem (vira para a câmera, acena e sorri) | implementada | personagem, controles, performance | `avatar.js`, `character.js`, `main.js` (laço do quadro), `controls.js`, IK dos pés, 0001 (itens 10 e 11) |
| [0008](0008-joystick-mobile-esterco-suave.md) | Esterço mais suave no joystick do mobile | implementada | controles, personagem, camera | `third-person-rig.js` (`coupledRigSettings`, `steerResponse`), 0001 (item 13) |
| [0009](0009-passos-na-virada-do-aceno.md) | Passos naturais na virada do aceno | implementada | personagem, performance | `avatar.js`, `idle-greeting.js`, `turn-steps.js`, 0007 (decisão 3), 0001 (item 11) |
| [0010](0010-zoo-e-objetos-mais-bonitos.md) | Zoológico e objetos mais bonitos e sem serrilhado | implementada | render, assets, performance | `high-park-zoo.js`, `zoo-animals.js`, `main.js` (antialias), `world.js` (abrigos do zoo), 0006 (reuso de mesher e materiais) |
| [0011](0011-animais-do-zoo-com-vida.md) | Animais do zoo com vida | implementada | render, performance | `zoo-animals.js`, `zoo-animation.js`, `high-park-zoo.js`, 0010 (animais deixam de ser estáticos) |
| [0012](0012-arbustos-devongreen-na-entrada.md) | Arbustos Devongreen na entrada norte (piloto) | implementada | render, assets, performance | `entrance-dressing.js`, `north-entrance-art.js`, `public/assets/north-entrance/` |
| [0013](0013-high-park-fiel-ao-osm-arvores-e-mobiliario.md) | High Park mais fiel ao OSM: árvores, mobiliário, trilhas e água | implementada | mapa-dados, render, performance | `import_osm.py`, `park-forest.js`, `park-dressing-plan.js` |
| [0014](0014-personagem-sem-serrilhado-nas-costuras.md) | Personagem sem serrilhado nas costuras da textura | implementada | personagem, render, assets, performance | `approved-character/avatar.js`, `atlas-seams.js` (+ worker), 0001 (item 10, GLB intacto), 0005 (fase de decodificação) |
| [0015](0015-do-high-park-a-estacao-a-pe.md) | Cena Toronto real: do portão do High Park à estação High Park a pé (Toronto City Expansion V1) | implementada | mapa-dados, render, ui, performance, assets, build-tooling | 0001 (região `toronto` real, `progress.arrivals`), 0006 (portão na cena Toronto), 0013 (reuso do importador), `regions.js`, `world.js`, `local-map.js`, `main.js` |
| [0016](0016-borda-do-high-park-vista-de-toronto.md) | Borda do High Park vista da cena Toronto: árvores do parque, letreiro de tijolo e aura de entrada no portão | implementada | render, mapa-dados, assets, performance | 0015 (arte da cena Toronto; portal por aura substitui o raio de R4), 0013/0006 (reuso de `createForestPlacements` e `entranceTrees`), `toronto-scene.js`, `map-loader.js` |
