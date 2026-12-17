# 0069 · Entrar direto com o personagem já escolhido

- **Status:** implementada
- **Data:** 2026-12-17
- **Área:** personagem, ui
- **Depende de:** 0065 (tela de seleção e chave `toronto-live-character-v1`), 0040 (sem top-level await)
- **Afeta:** 0065 (Decisão 5), `boot.js`, `main.js`, `selection-store.js`
- **Specs lidas antes de começar:** 0065, 0066

## Contexto
A tela de seleção aparecia a cada abertura. Pedido do usuário (2026-12-17): salvar a escolha e carregar o personagem sem mostrar a tela. A troca de personagem dentro do jogo fica para uma spec futura.

## Decisão
- Com uma escolha salva (gravada em "Start Journey"), o jogo abre direto com ela. Substitui, só neste ponto, a Decisão 5 da 0065 ("sem parâmetro, a seleção sempre aparece").
- Sem escolha salva, ou com o armazenamento indisponível, a tela aparece como antes.
- `?select=1` mostra a tela de novo (até existir a troca dentro do jogo). `?character=<id>` continua valendo só para aquela abertura.

## Alternativas consideradas
- Botão de troca já agora: o usuário pediu para depois.
- Guardar a escolha junto do progresso: a chave própria já existe (0065).

## Impactos e riscos
Quem já escolheu não vê mais a tela e, até a próxima spec, só troca com `?select=1`. A entrada direta baixa só o modelo escolhido.

## Resultado
`selection-store.js` (`savedCharacterChoice`), `boot.js`, `main.js` e o teste da seleção. `npm test`, build e `check-pages-dist` passam; no navegador (Chromium headless): primeira visita mostra a tela, a segunda entra direto com o escolhido, `?select=1` mostra a tela. Não testado em celular real.

## Notas posteriores
*(append-only)*
