# 0231 · Barraca "Special Deliveries" e a oferta do entregador

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, render, assets
- **Depende de:** 0106 (trabalhos de entrega), 0182 (cartão de dica), 0183 (dica de dinheiro), 0211 (pontos de entrega do High Park)
- **Afeta:** `src/world-markers.js`, `src/delivery-offer.js`, `src/main.js`, `src/tutorial/tutorial.css`, `src/tutorial/need-money-tip.js`, `src/tutorial/kream-mission.js`, `src/hints/hints.js`, `public/assets/delivery/stand.webp`, `public/assets/tutorial/tip-delivery-guy.webp`
- **Specs lidas antes de começar:** README, INDEX, 0106, 0182, 0183, 0211

## Contexto
O ponto onde se pega um trabalho de entrega era só uma luz dourada com um "?" flutuante, e a oferta abria numa janela. O dono mandou o desenho de uma barraca ("Special Deliveries") e o do entregador (`assets/delivery`), pedindo a barraca no lugar da luz e, ao interagir, o personagem falando num balão com Aceitar e Recusar, no estilo dos cartões de dica.

## Decisão
1. **Barraca no lugar da luz, em todos os pontos de pegar trabalho** (os 19 da cidade e os 3 do High Park): o marcador `giver` de `world-markers.js` vira um sprite da barraca (a arte do dono, recortada do fundo, `public/assets/delivery/stand.webp`, 3,6 m de largura). Textura e material são um só para todas. Sem brilho, coluna nem "?". O receptor da entrega continua com a luz e o "✓": a barraca é só de onde se pega.
2. **Oferta em balão, com as histórias do dono:** `src/delivery-offer.js` reaproveita o cartão de dica (0182), com o entregador (`tip-delivery-guy.webp`, recortado da arte do dono) e dois botões, **Accept** e **Decline**. A fala é uma das 17 histórias de `toronto_delivery_stories.en.json` (`src/delivery-stories.js`): título, pedido do cliente, depois onde deixar, distância (arredondada a 10 m) e o item. Fica acima do aviso da tecla de ação, com uma ponta de balão; some ao se afastar 18 m (nada é definido). Aceitar chama `jobs.accept` como antes; se falhar (mochila cheia), um aviso diz o motivo.
3. **O pagamento deixou de ser fixo:** cada história traz a própria recompensa (US$ 10, 12 ou 15) e é ela que a entrega paga (`delivery-jobs.js`; `PRICES.delivery` fica só como reserva). A história é sorteada como o destino (semente do save, salva na oferta, nunca repete a última daquele ponto), e quem já tinha uma oferta ou trabalho salvo antes continua válido (US$ 10). Ao entregar, a resposta do destinatário aparece no aviso. Textos que falam do pagamento antes de escolher a história dizem "US$ 10 a 15". **Decisão da coordenação, ainda não confirmada pelo dono:** se ele preferir o valor fixo, basta voltar `reward` para `PRICES.delivery` em `describe`/`accept`.
4. **Textos que falavam do "? dourado"** passam a falar da barraca (dica de dinheiro, missão do Kream, dica de trabalho, aviso do mapa e a tela de objetivos). O "?" do mapa grande não mudou.
5. **Teste:** `?spawn=chinatown:spadina-baldwin` (a barraca na esquina de Spadina com Baldwin; aperte E).

## Alternativas consideradas
- Barraca 3D modelada à mão (como a de cachorro-quente): descartada, o dono entregou a arte e o sprite a mantém fiel, com um recurso só.
- Manter o pagamento fixo de US$ 10 (0106) com as histórias: o texto de algumas promete US$ 12 ou 15; foi descartado por pagar menos do que a fala diz.
- Colisão na barraca: descartada por ora; ela é um sprite no ponto de interação, e a personagem para na frente dela.

## Impactos e riscos
- O item da história (luvas, espelho...) só aparece na fala, na tela de Objetivos e no balão; na mochila continua a ser "Parcel" (um item só de carga). As histórias falam de "my grandma/brother" sem ligar ao ponto do mapa: o destino real vem na terceira linha do balão.
- O pagamento variável muda o saldo esperado das dicas pagas (mais $ por entrega); a dica de dinheiro diz "US$ 10 a 15".
- Sprite sempre de frente para a câmera (como o "?" que ele substitui); sem iluminação do cenário.
- 22 sprites no máximo, só visíveis a menos de 140 m; um material e uma textura (~78 KB).
- O recorte do fundo da arte é automático; sobrou uma sombra suave no chão da barraca.

## Resultado
Verificado no navegador: a barraca na esquina de Spadina e Baldwin, a tecla E abrindo o balão do entregador com destino, distância e valor, e Accept iniciando o trabalho (mochila, rota e objetivo). Testes `delivery-offer`, `need-money-tip`, `hints`, `english-only` e o conjunto completo.

## Notas posteriores
*(append-only)*
