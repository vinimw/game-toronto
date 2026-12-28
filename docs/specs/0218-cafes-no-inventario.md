# 0218 · Cafés vão para o inventário (máx. 10) e a ajuda da primeira compra

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, personagem
- **Depende de:** 0106 (inventário, economia e itens consumíveis), 0182 (cartão de dica e personagem), 0198 (Tim Hortons), 0142 (memória 07 abre ao comprar o iced coffee no Second Cup)
- **Afeta:** `src/inventory.js` (itens dos cafés, `CAFE_LIMIT`), `src/economy.js` (produtos de café viram `store`), `src/shops.js` (nota do cardápio), `src/tutorial/coffee-help.js` (novo), `src/main.js`, `tests/economy.test.js`, `tests/delivery-jobs.test.js`, `tests/tim-hortons.test.js`, `tests/progression.test.js`, `tests/coffee-help.test.js`
- **Specs lidas antes de começar:** 0106, 0182, 0183, 0198, 0142

## Contexto
Pedido do dono: nas lojas de Toronto, o café comprado não é mais bebido na hora. Ele vai para o inventário, acumula até 10 e é bebido por lá. Na primeira compra, o personagem aparece, explica o inventário e guia até o primeiro consumo; depois do consumo ele volta e dá um café de brinde. Feito um consumo, a ajuda nunca mais aparece.

## Decisão
1. **Cafés são itens.** Os seis cafés (Coffee, Iced Coffee, Iced Americano, Matcha, Double-Double, Hot Chocolate) viram itens consumíveis do grupo `cafe` (efeito `drink-boost`, 2× por 5 min, como antes). Os produtos passam a `policy:'store'`; o preço ($3) não muda.
2. **Limite de 10 no total**, somando todos os cafés de qualquer loja (`CAFE_LIMIT`, aplicado em `canAdd`, então vale também para o brinde e para a fusão de saves). Recusa com a mensagem "You can carry up to 10 drinks. Drink one first" e sem cobrar. Cada tipo empilha até 10 por espaço.
3. **Fora do pedido, sem mudança:** cachorro-quente (High Park), cerveja, refeições, sanduíche do Tim Hortons e o café feito em casa continuam consumidos na hora. O sanduíche é refeição, não café.
4. **Memória 07 intacta.** A compra continua emitindo o evento `purchase` com o mesmo `locationId` e `productId`, então comprar o iced coffee no Second Cup abre a lembrança como antes (a compra basta, sem precisar beber).
5. **Ajuda da primeira compra** (`progress.coffeeHelp`, `intro → guide → gift → done`): o personagem (o mesmo "him" das dicas) explica o inventário; um segundo cartão aponta o botão do inventário e diz como usar; o inventário aberto mostra "Select your coffee, then press Use to drink it."; ao primeiro consumo ele volta (cartão acima da janela) e o brinde (um café do mesmo tipo) é entregue na hora, então recarregar não repete. Ao agradecer, vira `done`. Qualquer consumo de café fecha a ajuda, mesmo sem ter passado pelos cartões.
6. **Textos melhorados** (inglês, regra do jogo): "Nice, your first coffee! Everything you buy goes into your Inventory. There you can see all your items and use them to get bonuses." / "Let's try it. Open your Inventory (I), pick the coffee and press Use." / "Good, right? Here's another one on the house. You can always buy more when you need them. You can carry up to 10 drinks at a time."

## Alternativas consideradas
- Limite de 10 por tipo de café — descartada: o pedido fala em 10 cafés acumulados no total.
- Estender ao cachorro-quente — descartada: o dono falou só dos cafés.
- Guardar o estado da ajuda em `progress.tutorial` — descartada: saves antigos não têm tutorial e a ajuda precisa funcionar para qualquer save.

## Impactos e riscos
- Saves antigos carregam sem mudança (o inventário já é uma lista de ids). Quem nunca comprou café vê a ajuda na primeira compra.
- O brinde só é dado depois de beber, então sempre há espaço (o consumo libera um lugar).
- Conflito provável em `src/main.js` com as PRs 215, 216 e 217 (pontos de edição pequenos e separados).

## Resultado
Cafés vão para o inventário com limite de 10, bebem-se pelo botão Use, e a ajuda da primeira compra e do brinde funciona uma única vez. Testes: `node --test tests/*.test.js` (1191 passam) e `vite build` ok. Validação visual pelo dono pendente.

## Notas posteriores
*(append-only)*
