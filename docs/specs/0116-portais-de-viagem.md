# 0116 · Portais de viagem mais claros e interativos (V19.1, parte de portais)

- **Status:** implementada (validação visual do dono pendente)
- **Data:** 2026-12-22
- **Área:** render, ui
- **Depende de:** 0016 (aura do portão), 0019 (portais do metrô), 0074 a 0076 (balsa: balcão, portões, docas), 0106 (azul é só de portal, dourado é de ação)
- **Afeta:** 0016, 0019, 0074/0075 (só o desenho; viagem, ticket e colisão não mudam); `src/gate-aura.js` (reaproveitado), `src/metro.js`, `src/ferry-service.js`, `src/toronto-scene.js`, `src/world.js`, `src/local-map.js`, `src/main.js`
- **Specs lidas antes de começar:** INDEX, 0016, 0019, 0043, 0074, 0075, 0083, 0106, 0108

## Contexto
O card V19.1 (issue 60) pede portais melhores. Os três tipos (portão do High Park, entradas do metrô, portões da balsa) usavam o mesmo véu azul, e várias entradas de metrô ficavam escondidas (Union, Museum: só sobrava o brilho no chão). Na saída do High Park nada marcava o portal, e o balcão de tickets da balsa tinha azul e dourado juntos. O dono pediu uma PR só de portais. Marcadores de lojas e landmarks ficam para outra tarefa.

## Decisão
1. **Um componente só** (`src/portal-arch.js`, `buildPortal`) em volta da aura existente, com variantes: `park` (sem moldura: o portão já tem pilares de pedra), `metro` (porta de estação), `ferry` (moldura de madeira) e `ring` (círculo em campo aberto). O véu agora é um redemoinho translúcido com borda clara (`gate-aura.js`, estilo `swirl`), com contorno de luz e partículas subindo.
1a. **Porta de estação (revisão 1, pela imagem de referência do dono):** estrutura escura com pilastras, letreiro "SUBWAY · NOME STATION" sobre a porta e na fachada com o círculo TTC, marquise com luzes embutidas, placa vermelha "TTC SUBWAY", totem com as linhas da estação e piso tátil amarelo. É só desenho (sem colisão), fica à frente da entrada, e só é montada quando ela chega a 70 m. A saída da High Park Station foi usada como modelo. O nome da estação e as linhas vêm do registro da TTC.
2. **Visível de longe:** coluna de luz fina nos portais sem estrutura própria (parque, balsa, saída do parque); no metrô a própria porta, com letreiros, faz esse papel.
3. **Nome do destino** flutuando sobre o portal ("Subway · Union", "High Park", "Back to Toronto"). Aparece a 24 m e fica inteiro a 10 m. O teste de profundidade o esconde atrás de paredes. O sprite só é criado quando ela chega perto.
4. **Três estados:** longe, perto (12 m: chão e moldura mais fortes) e tocando (o brilho do véu que já existia).
5. **Saída do High Park:** o círculo de toque de 5,3 m ganhou o portal `ring`, só no desenho; a interação não muda.
6. **Balcão da balsa:** sem aura azul; fica só o marcador dourado de ação.
7. **Mapa e minimapa:** losango azul em cada portal pronto (entradas de metrô, portões e docas da balsa) e item na legenda.
8a. **Chão livre na frente de cada portal de metrô (revisão 2):** na Christie um abrigo de ônibus tapava a porta. `src/portal-zones.js` define, para cada portal, uma caixa de 0,7 m de cada lado da abertura, de 1 m dentro da aura até 3,4 m para a rua. Dentro dela: o ponto de ônibus escorrega ao longo da rua (3 a 8 m) até sair, e perde o abrigo se não achar lugar; lixeiras, bancos, caixas de correio e bicicletários saem; árvores de rua não são plantadas; postes de sinal e de luz deslizam para o lado. `tests/portal-clearance.test.js` monta os setores de todas as estações prontas e falha se algum obstáculo sólido (exceto a porta e as paredes da própria estação) cair numa caixa.
8. **Desempenho:** portais a mais de 140 m não são desenhados; materiais por portal, sem laço de render extra.

## Alternativas consideradas
- **Arcos físicos novos em cada entrada:** descartado pelo próprio card (não colocar arco onde não há estrutura) e porque podia bloquear calçadas.
- **Um modelo 3D (GLB) de arco:** custo de download e de desenho por entrada, sem ganho sobre a moldura procedural.
- **Reescrever o véu (shader):** o véu atual funciona e é o que o dono já aprovou; o ganho vem do entorno.
- **Marcadores unificados para lojas e landmarks:** é outra tarefa (restante da V19.1).

## Impactos e riscos
- O ponto de ônibus da Christie e os de outras estações podem ficar a alguns metros do local mapeado no OSM.
- Nenhuma mudança em viagem, ticket, colisão, ids ou save. `portal-arch.js` não conhece o gerenciador de cenas nem a economia (teste).
- A marquise (3,3 m de altura) pode cruzar a câmera por um instante; é só desenho.
- A escada atrás da porta da imagem de referência não foi modelada: o redemoinho escuro faz esse papel.
- Sem medição de FPS em aparelho real; o ambiente roda com render por software.

## Resultado
**Arquivos:** `src/portal-arch.js` (novo), `src/metro.js`, `src/ferry-service.js`, `src/toronto-scene.js`, `src/world.js`, `src/local-map.js`, `src/main.js`, `src/styles.css`, `index.html`, `tests/portal-arch.test.js`.

**Verificado:** `node --test tests/*.test.js`: 685 testes passam (11 novos: 7 do portal e 4 de chão livre). Chromium com GPU por software: portão do High Park, Union (antes escondido), portão da balsa, saída do High Park e minimapa com os losangos. Não rodados: celular físico, `npm run check:importer`, Safari.

**Fora desta PR:** marcadores de loja e landmark, filtro por categoria no mapa, preparação para a casa (V20/V21).

## Notas posteriores
*(append-only)*


## Nota posterior · 0248
[0248](0248-acesso-e-sinalizacao-dos-portais.md) habilita os três acessos mapeados de St Clair West, ajusta o afastamento dos dois adicionais e de quatro entradas adicionais de Sheppard–Yonge e reforça a indicação de interação do metrô. Portas OSM, chegada principal e regras da introdução são preservadas.
