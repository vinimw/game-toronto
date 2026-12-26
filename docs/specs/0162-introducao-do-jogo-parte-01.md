# 0162 · Introdução do jogo, parte 01

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, personagem
- **Depende de:** 0065 (tela de seleção e seu palco 3D), 0126 (jornada antes da seleção), 0148 (casa primeiro, cidade só na primeira saída)
- **Afeta:** 0065 (`selection-scene.js` e `selection-screen.js` ganham um modo de apresentação), `src/boot.js`
- **Specs lidas antes de começar:** 0065, 0072, 0126, 0148

## Contexto
O dono quer uma introdução em que os personagens falem com o jogador e apresentem o jogo, com uma animação simples que se repete. A parte 01 (três telas, textos em `assets/intro/01/intro.json`, imagens só como exemplo) termina na escolha do personagem. Virão outras partes.

## Decisão
- Reaproveitar o palco 3D da tela de seleção (mesmo cenário, mesmos modelos já carregados): nada de imagens novas e nada da cidade carregado. O custo extra é um cartão de HTML/CSS.
- Os passos 1 e 2 mostram um cartão (contador "01 / 03", título, texto, destaque em marca-texto, pontos, Back/Next, Skip intro) acima dos personagens; quem fala (`both`/`male`/`female`) vem para a frente e repete o gesto (ela acena de novo a cada poucos segundos; ele fica de braços cruzados com o balanço do clipe). O passo 3 é a própria seleção, com o título, o texto e o destaque do JSON no topo e "Start Journey" no botão.
- Aparece para quem ainda não tem personagem salvo, ou com `?intro=1`. Quem já escolheu continua entrando direto; `?select=1` continua indo direto à escolha.
- Partes: `src/intro/intro-parts.js` junta módulos `part-NN.js` (mesmo formato do JSON); `introSteps()` numera os passos entre as partes e o último passo é sempre a escolha. Para a parte 02, basta criar `part-02.js` e listá-lo.
- Textos em inglês, como o jogo; não são pessoais, então não são selados (ao contrário das lembranças).

## Alternativas consideradas
- Usar as imagens de exemplo como fundo: têm os personagens e o texto em português pintados, não dá para trocar o texto nem animar.
- Camadas animadas como nos cartões de lembrança: exigiria recortar os personagens das imagens; os modelos 3D já existem e já têm gestos.
- Tela de introdução separada, antes da seleção: carregaria os personagens duas vezes ou duplicaria o palco.

## Impactos e riscos
- Mobile/memória: nenhum recurso novo; o carregamento dos personagens é o da seleção.
- `selection-scene.js`: `select(id)` passa a chamar `present([id])` com anéis e sem repetição, mantendo o comportamento anterior.
- PR 161 (HUD) pode tocar em `styles.css`; esta PR só mexe em `selection.css`.

## Resultado
Arquivos: `src/intro/*`, `src/characters/selection-scene.js`, `src/characters/selection-screen.js`, `src/characters/selection-config.js`, `src/selection.css`, `src/boot.js`, `tests/intro.test.js`. Verificado no Chromium (desktop 1440×810 e celular 390×780) nos três passos; `node --test tests/*.test.js` passa.

## Notas posteriores
*(append-only)*
