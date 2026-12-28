# 0231 · Barraca "Special Deliveries" e a oferta do entregador

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, render, assets
- **Depende de:** 0106 (trabalhos de entrega), 0182 (cartão de dica), 0183 (dica de dinheiro), 0211 (pontos de entrega do High Park)
- **Afeta:** `src/world-markers.js`, `src/delivery-offer.js`, `src/main.js`, `src/tutorial/tutorial.css`, `src/tutorial/need-money-tip.js`, `src/tutorial/kream-mission.js`, `src/hints/hints.js`, `src/delivery-stand.js`, `public/assets/tutorial/tip-delivery-guy.webp`
- **Specs lidas antes de começar:** README, INDEX, 0106, 0182, 0183, 0211

## Contexto
O ponto onde se pega um trabalho de entrega era só uma luz dourada com um "?" flutuante, e a oferta abria numa janela. O dono mandou o desenho de uma barraca ("Special Deliveries") e o do entregador (`assets/delivery`), pedindo a barraca no lugar da luz e, ao interagir, o personagem falando num balão com Aceitar e Recusar, no estilo dos cartões de dica.

## Decisão
1. **Barraca no lugar da luz, em todos os pontos de pegar trabalho** (os 19 da cidade e os 3 do High Park): o marcador `giver` de `world-markers.js` vira uma barraca **3D** (`src/delivery-stand.js`) modelada a partir do desenho do dono: balcão verde, toldo listrado vermelho e creme, prateleiras com caixas, letreiro "Special Deliveries", placa da bicicleta, mural de cortiça, sino, prancheta, caixa e saco de correio, planta pendurada. A barraca brilha (luz âmbar suave) no mesmo ritmo do círculo dourado de interação, que fica no chão à frente do balcão (sem a coluna de luz, que cobriria a barraca). Geometria e materiais são um só para todas (~600 triângulos cada). O balcão fica virado, **de frente e reto**, para a rua de carros mais próxima (o normal do trecho de rua que o `nearestStreet` do modo administrador acha, a até 60 m; as vielas `service` não contam; sem rua perto, olha para o lado de onde a personagem chega, ou para o sul), e o ponto de interação fica 1,5 m à frente dele. A posição é escolhida na calçada: todos os pontos da planta da barraca precisam ser chão andável (sem prédio, água ou outra barraca); se não couber, ela recua menos (1,3 e 1,15 m) e desliza até 3 m ao longo da rua. A barraca só aparece a menos de 70 m, quando o mapa em volta já está carregado. **As barracas têm colisão**: o `canWalk` da cena ganha mais uma regra (`installStandCollision` em `main.js`), um retângulo orientado de 3,5 × 1,55 m por barraca ativa; o ponto de interação e a frente do balcão continuam livres. Sem brilho, coluna nem "?". Onde a entrega é feita, há uma barraca **azul** do mesmo modelo (letreiro "Parcel Drop-off"), que se move para o destino do trabalho ativo e substitui a luz e o "✓".
2. **Oferta em balão, com as histórias do dono:** `src/delivery-offer.js` reaproveita o cartão de dica (0182), com o entregador (`tip-delivery-guy.webp`, recortado da arte do dono) e dois botões, **Accept** e **Decline**. A fala é uma das 17 histórias de `toronto_delivery_stories.en.json` (`src/delivery-stories.js`): título, pedido do cliente, depois onde deixar, distância (arredondada a 10 m) e o item. Fica acima do aviso da tecla de ação, com uma ponta de balão; some ao se afastar 18 m (nada é definido). Aceitar chama `jobs.accept` como antes; se falhar (mochila cheia), um aviso diz o motivo.
3. **O pagamento deixou de ser fixo:** cada história traz a própria recompensa (US$ 10, 12 ou 15) e é ela que a entrega paga (`delivery-jobs.js`; `PRICES.delivery` fica só como reserva). A história é sorteada como o destino (semente do save, salva na oferta, nunca repete a última daquele ponto), e quem já tinha uma oferta ou trabalho salvo antes continua válido (US$ 10). Ao entregar, o destinatário responde num cartão igual ao do início, com a figura encapuzada que o dono mandou (`tip-delivery-receiver.webp`, a fala é a `response` da história e o valor pago), que fica até apertar "Got it" (o que o Kream oferece depois espera o cartão fechar), e toca um som de dinheiro ("cha-ching", sintetizado em `src/money-sound.js`, no volume e no interruptor de sons do jogo). Textos que falam do pagamento antes de escolher a história dizem "US$ 10 a 15". **Decisão da coordenação, ainda não confirmada pelo dono:** se ele preferir o valor fixo, basta voltar `reward` para `PRICES.delivery` em `describe`/`accept`.
4. **Textos que falavam do "? dourado"** passam a falar da barraca (dica de dinheiro, missão do Kream, dica de trabalho, aviso do mapa e a tela de objetivos). O "?" do mapa grande não mudou.
5. **Teste:** `?spawn=chinatown:spadina-baldwin` (a barraca na esquina de Spadina com Baldwin; aperte E).

## Alternativas consideradas
- Sprite da arte recortada (a primeira versão desta PR): trocado pelo modelo 3D a pedido do dono; o desenho não vira textura, só serve de referência. Modelo 3D baixado da internet: não usado (licença e estilo incertos).
- Manter o pagamento fixo de US$ 10 (0106) com as histórias: o texto de algumas promete US$ 12 ou 15; foi descartado por pagar menos do que a fala diz.
- Colisão na barraca: descartada por ora; o ponto de interação fica à frente do balcão, a 1,9 m do centro.

## Impactos e riscos
- O item da história (luvas, espelho...) só aparece na fala, na tela de Objetivos e no balão; na mochila continua a ser "Parcel" (um item só de carga). As histórias falam de "my grandma/brother" sem ligar ao ponto do mapa: o destino real vem na terceira linha do balão.
- O pagamento variável muda o saldo esperado das dicas pagas (mais $ por entrega); a dica de dinheiro diz "US$ 10 a 15".
- Cores e formas são uma aproximação do desenho (sem os detalhes finos); a orientação do balcão é pelo lado de onde a personagem chega, não pelo traçado da rua.
- Até 22 barracas, só visíveis a menos de 140 m; uma geometria, três texturas pequenas.

## Resultado
Verificado no navegador: a barraca 3D na esquina de Spadina e Baldwin, a tecla E abrindo o balão do entregador com destino, distância e valor, e Accept iniciando o trabalho (mochila, rota e objetivo). Testes `delivery-offer`, `need-money-tip`, `hints`, `english-only` e o conjunto completo.

## Notas posteriores
*(append-only)*


## The Parker

O saguão do The Parker é um lugar especial: a barraca não fica na entrada. O ponto de trabalho `the-parker` usa `xz` e fica na calçada do outro lado da Redpath Avenue (cerca de 13 m do saguão), com a barraca virada para a rua. A tabela de rotas foi regerada (`tools/build-job-routes.mjs`).

## Publicação

Os dois recortes das cartas (`tip-delivery-guy.webp`, `tip-delivery-receiver.webp`) entraram na lista de arquivos públicos aprovados de `tools/check-pages-dist.mjs`; sem isso a publicação no Pages falha.

## Parque

No High Park a direção da rua vem dos caminhos do mapa do parque (`directionToStreet`); o mapa da cidade só serve de primeira opção onde existe. Sem isso as barracas do parque perdiam a direção da rua.
