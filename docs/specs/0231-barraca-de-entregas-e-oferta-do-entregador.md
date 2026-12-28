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
2. **Oferta em balão:** `src/delivery-offer.js` reaproveita o cartão de dica (0182), com o entregador (`tip-delivery-guy.webp`, recortado da arte do dono) e dois botões, **Accept** e **Decline**. A fala é dele e vem da própria oferta (destino, distância arredondada a 10 m, US$ 10). Fica acima do aviso da tecla de ação, com uma ponta de balão; some ao se afastar 18 m (nada é definido). Aceitar chama `jobs.accept` como antes; se falhar (mochila cheia), um aviso diz o motivo.
3. **Textos que falavam do "? dourado"** passam a falar da barraca (dica de dinheiro, missão do Kream, dica de trabalho, aviso do mapa e a tela de objetivos). O "?" do mapa grande não mudou.
4. **Teste:** `?spawn=chinatown:spadina-baldwin` (a barraca na esquina de Spadina com Baldwin; aperte E).

## Alternativas consideradas
- Barraca 3D modelada à mão (como a de cachorro-quente): descartada, o dono entregou a arte e o sprite a mantém fiel, com um recurso só.
- Usar `toronto_delivery_stories.en.json` na fala: **não entrou**. As histórias têm item próprio, resposta do receptor e recompensas de US$ 10, 12 e 15, e a economia paga US$ 10 fixos (0106); misturar prometeria o que não se paga. Fica como tarefa própria.
- Colisão na barraca: descartada por ora; ela é um sprite no ponto de interação, e a personagem para na frente dela.

## Impactos e riscos
- Sprite sempre de frente para a câmera (como o "?" que ele substitui); sem iluminação do cenário.
- 22 sprites no máximo, só visíveis a menos de 140 m; um material e uma textura (~78 KB).
- O recorte do fundo da arte é automático; sobrou uma sombra suave no chão da barraca.

## Resultado
Verificado no navegador: a barraca na esquina de Spadina e Baldwin, a tecla E abrindo o balão do entregador com destino, distância e valor, e Accept iniciando o trabalho (mochila, rota e objetivo). Testes `delivery-offer`, `need-money-tip`, `hints`, `english-only` e o conjunto completo.

## Notas posteriores
*(append-only)*
