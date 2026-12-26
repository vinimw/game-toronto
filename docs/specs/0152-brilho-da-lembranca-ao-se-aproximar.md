# 0152 · Brilho da lembrança ao se aproximar (memória 09)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-25
- **Área:** memorias, render, ui, performance
- **Depende de:** 0151 (memória 09, Loblaws na St Clair), 0106 (memórias desbloqueadas no save), 0080 (links `?spawn=`)
- **Afeta:** `src/memory-markers.js`, `src/memory-aura.js`, `src/memories.js` (campo `aura`), `src/main.js`, `src/world.js`, `src/memory.css`, `index.html`, `src/loblaws-memory.js`
- **Specs lidas antes de começar:** README, INDEX, 0118, 0123, 0142, 0146, 0149, 0151

## Contexto
Quem chega perto da memória 09 não percebe que há uma memória ali: o marcador pequeno some na rua. O dono pediu um aviso que cresça com a aproximação: um filtro na tela, tipo filtro de câmera, cada vez mais forte; bem perto, um trecho do chão brilhando onde se aperta E; e, se possível, um objeto brilhante que se forma. Por enquanto só na memória 09; as outras ficam como estão e entram numa rodada seguinte.

## Decisão
1. **Uma regra só, pela distância** (`src/memory-aura.js`), três números de 0 a 1 que sobem de forma suave: *tela* (começa a 40 m além do raio), *chão* (12 m) e *objeto* (8 m). Dentro do raio os três estão no máximo e o E abre a memória.
2. **Filtro de tela:** uma camada HTML com degradê radial quente (bordas âmbar, centro limpo), com a opacidade guiada pela distância e um pulso lento (sem pulso com `prefers-reduced-motion`). Sem `backdrop-filter` nem pós-processamento: custo de uma camada sobreposta, leve no iPhone.
3. **Chão:** um disco de luz aditivo do tamanho do alcance da memória e uma coluna de luz que sobe, ambos com uma textura de 64 px compartilhada.
4. **Objeto:** o núcleo octaédrico ganha um halo e seis fagulhas que giram; cresce de 15% a 100% e sobe do chão conforme a pessoa chega perto.
5. **Só memórias fechadas:** depois de aberta, a memória volta ao anel calmo. O campo `aura:true` em `memories.js` liga tudo; só a memória 09 o tem, e um teste garante isso. As demais memórias usam o marcador de antes, sem mudança.
6. **Aviso uma vez:** ao passar de 20% do filtro, um aviso curto (“Something warm glows nearby. A memory is waiting.”) aparece uma vez por memória e por sessão.
7. **Teste:** `?spawn=memory-market-far` começa a 34 m na calçada, olhando para o ponto.

## Alternativas consideradas
- Pós-processamento (bloom, vinheta no shader): pesado demais para o iPhone, que já travou ao carregar a cidade (0148, 0149).
- `backdrop-filter` ou `mix-blend-mode` sobre o canvas: força o navegador a recompor o WebGL a cada quadro.
- Luz de verdade (`PointLight`) no chão: mudaria o custo de todos os materiais da cena.
- Ligar em todas as memórias já: o dono quer refinar esta primeiro.

## Impactos e riscos
- Mobile: zero luzes novas, 2 texturas de 64 px e 9 malhas simples por memória com aura, todas ocultas fora do alcance; a camada de tela fica `display:none` com o filtro em zero.
- Altura: na cidade o chão é a calçada (`standAt`), definida depois dos marcadores; o marcador pergunta a altura de novo enquanto a pessoa está perto (a primeira versão ficava a 41 m embaixo da terra, achado ao testar no Mac).
- O objeto que se forma é minha escolha de visual (halo e fagulhas douradas); fácil de trocar.
- Validação feita: testes unitários da regra, fumaça do marcador em Node e build. Não consegui ver o efeito renderizado: o ambiente de testes só carrega a cena demo, sem os dados da cidade.

## Resultado
Implementada. `src/memory-aura.js` (regra), `src/memory-markers.js` (chão, coluna, objeto), `src/main.js` (filtro e aviso), `index.html` e `src/memory.css` (camada), `src/memories.js` (`aura` na 09), `src/loblaws-memory.js` (âncora `memory-market-far`), `tests/memory-aura.test.js`. Ficou de fora: as outras memórias.

## Notas posteriores
*(append-only)*
