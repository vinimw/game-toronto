# 0011 · Animais do zoo com vida

- **Status:** implementada
- **Data:** 2026-12-09
- **Área:** render, performance
- **Depende de:** 0010 (modelos dos animais, mesher, cercados), 0001 (streaming do setor `high-park:zoo-exhibits`)
- **Afeta:** `src/zoo-animals.js`, `src/zoo-animation.js` (novo), `src/high-park-zoo.js`, `src/dressing-mesher.js`, `src/scene-resources.js`, `tests/zoo-animation.test.js` (novo); 0010 (animais deixam de ser estáticos)
- **Specs lidas antes de começar:** 0001, 0002, 0006, 0010

## Contexto
Pedido do usuário: "fazer os animais com animação, andar um pouco, nada muito grandioso, mas dar intenção de cenário vivo".

## Decisão
- Cada animal vira uma `SkinnedMesh` própria com esqueleto rígido de nove ossos (corpo > pescoço > cabeça, quatro pernas, rabo, extra para o leque do pavão); cada parte do modelo segue um só osso. Uma chamada de desenho por animal, sem animação de vértices no shader.
- Comportamento (`src/zoo-animation.js`): parado respirando e olhando ao redor, pastar (pavão bica em mergulhos), caminhar alguns metros até um ponto sorteado no cercado, com marcha em pares diagonais, balanço de corpo, pescoço e rabo. Pavão macho abre e fecha o leque. Pesos e velocidades por espécie.
- Limites: só pisam onde `zooWalkable` permite (dentro da cerca com margem, longe de prédios, props, poças e árvores) e param se outro animal está à frente. Pavões do caminho vagam num raio de ~3 m, fora dos cercados.
- Custo: só animais a menos de 85 m da câmera são atualizados; o relógio vem do `onBeforeRender` do chão do zoo. A sombra de contato dos animais é uma malha única cujas quadrículas os seguem.

## Alternativas consideradas
- Animar vértices no shader (balanço por parte): mais barato em chamadas, mas sem marcha nem pescoço real e pouco crível.
- Esqueleto com mistura de pesos nas juntas: descartado; juntas rígidas com blobs sobrepostos bastam nessa escala.

## Impactos e riscos
- ~38 chamadas de desenho a mais (uma por animal), sobre os ~105 mil triângulos do zoo. **FPS e memória não medidos em celular real.**
- `dressing-mesher` ganha o atributo opcional de osso; `scene-resources` passa a descartar o esqueleto.

## Resultado
35 animais animados; teste de 4 min por animal sem sair da área permitida nem encostar em outro; poses de pasto sem enterrar a cabeça; marcha em pares diagonais; só o pavão macho abre o leque. Verificado no navegador (pastar, olhar, caminhar). Pendente: FPS em aparelho real, versão mais leve para o perfil `low`, reação à personagem.

## Notas posteriores
*(append-only)*
