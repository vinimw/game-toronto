# 0188 · Dicas pagas das lembranças

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, memorias
- **Depende de:** 0182 (cartão de dica), 0181 (objetivo principal), 0106 (economia e entregas), 0183 (oferta de trabalho e objetivo personalizado, PR 182)
- **Afeta:** `src/economy.js` (preço e `debit`), `src/tutorial/main-objective.js` (`clearIf`), `src/main.js`, `index.html`
- **Specs lidas antes de começar:** 0106, 0123, 0181, 0182, 0183, 0170

## Contexto
O dono pediu um botão de dica ao lado do sino de notificações. Uma dica custa $15; sem dinheiro, o jogador pode trabalhar (entregas) e isso vira uma missão. Cada lembrança tem a sua dica, na ordem das lembranças.

## Decisão
- Botão de lâmpada ao lado do sino (`#btn-hints`). Toca: abre o cartão dele (o mesmo cartão de dica do tutorial, `src/hints/hint-dialog.js`).
- Regras puras em `src/hints/hints.js`, estado em `progress.hints = {phase:'idle'|'work'|'active', memoryId?}`.
  - **Com $15:** "Hmmm, so you need a hint?…" → Pay $15 → `economy.debit` → a dica da **primeira lembrança da sequência ainda não encontrada** (ex.: achou a 15 e falta a 1 → a 1). O lugar vira o objetivo principal (`hint:<memória>`), com rota no mapa.
  - **Sem $15:** oferece trabalhar. Se aceita, entra a missão `hint:work` (fase `work`): GPS no ponto de entrega mais próximo (o mesmo mecanismo da PR 182: objetivo principal personalizado + `?` dourado). Enquanto a missão está ativa, cada toque no botão lembra quanto falta; ao sair da missão (Objetivos → Leave mission) ele não sugere mais trabalho.
  - **Ao entregar e ter o dinheiro** com a missão ativa: "Now you have the money you needed for a hint…" com Pay $15 / Not yet.
  - **Uma dica por vez:** com dica paga ainda não encontrada, o botão só avisa: "You can only have one active hint. Finish the last one, X, to ask for a new one. I told you I would not always be nice. Hahaha." A missão de trabalho também ocupa a vaga (só existe uma fase por vez). A dica termina sozinha quando a lembrança é encontrada; dá para desistir em Objetivos (sem reembolso).
- Uma dica por lembrança em `src/hints/hint-list.js` (as seis de casa apontam para a porta do 6 Parkwood Ave; a Kream entra na lista e só vale quando a lembrança existir, PR 182). Textos em inglês, com a escrita corrigida das falas do dono e o humor dele.
- Preço em `PRICES.hint` (economia).

## Alternativas consideradas
- Reusar `need-money-tip.js` da PR 182: ela ainda não está na main; o cartão com duas respostas foi escrito aqui (`hint-dialog.js`) com a mesma forma, e a PR 182 pode adotá-lo depois.
- Dica no painel de notificações: o sino é só histórico; o botão pedido abre o cartão dele.
- Missão de trabalho como objetivo separado do principal: o mapa já guia só o objetivo principal; reusar evita um segundo esquema.

## Impactos e riscos
- O objetivo principal é um só: pedir a dica troca o objetivo anterior (por exemplo, o do streetcar). É um pedido dela, então aceitamos.
- `main-objective.js` ganha o objetivo personalizado igual ao da PR 182 (mesmo código, merge limpo) e `clearIf`.
- Fase salva em `progress.hints`; saves antigos não têm e começam `idle`.
- Mobile: o botão usa `.hud-round` (44 px), sem custo de render.

## Resultado
Ver o PR. Testes em `tests/hints.test.js`. Fora do escopo: a passagem sob a ponte (PR 185).

## Notas posteriores
*(append-only)*
