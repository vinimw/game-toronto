# 0190 · Respiro do balão do passo 03/03 da introdução

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui
- **Depende de:** 0167 (introdução, parte 01)
- **Afeta:** 0167 (só o CSS do balão do último passo e um parâmetro de teste `?step=N`)
- **Specs lidas antes de começar:** 0167

## Contexto
No passo "First things first: choose your character!", a caixa amarela do "Don't worry!" quase encostava na borda de baixo do balão claro; em cima o balão tem mais folga.

## Decisão
O balão fica 18 px mais alto (em unidades da imagem 1672×941) e a caixa amarela sobe 4 px, deixando cerca de 28 px embaixo (antes 10), perto da folga de cima. A caixa perde 7 px de largura para manter folga nos lados; a ponta do balão e a altura usada para posicionar os personagens 3D acompanham. No celular, a folga inferior do balão passa de 12 para 20. Passos 1 e 2 já tinham folga de sobra, e o texto só existe em inglês.
Para conferir o passo direto, `?intro=1&step=3` abre a introdução no passo indicado (útil para teste; não muda o fluxo normal).

## Alternativas consideradas
- Só reduzir a fonte da caixa: deixaria o texto menor sem resolver a proporção.
- Subir a caixa e o texto: aproximaria o título da borda de cima.

## Impactos e riscos
Os personagens 3D descem poucos pixels (a altura do balão entra no cálculo). Nenhum recurso novo.

## Resultado
Arquivos: `src/intro/intro.css`, `src/intro/intro-screen.js`, `src/characters/selection-screen.js`. Verificado no Chromium em desktop (1672×941) e celular (390×780), antes e depois.

## Notas posteriores
*(append-only)*
