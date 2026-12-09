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
| [0010](0010-zoo-e-objetos-mais-bonitos.md) | Zoológico e objetos mais bonitos e sem serrilhado | implementada | render, assets, performance | `high-park-zoo.js`, `zoo-animals.js`, `main.js` (antialias), `world.js` (abrigos do zoo), 0006 (reuso de mesher e materiais) |
