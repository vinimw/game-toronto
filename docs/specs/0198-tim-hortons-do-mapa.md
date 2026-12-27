# 0198 · Tim Hortons do mapa: fachada, café com boost e morador em cada loja

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, personagem, ui, performance
- **Depende de:** 0082 (a fachada e o morador da Broadway continuam), 0088 (fachadas do Forest Hill Village, referência de estilo), 0106 (economia, loja e boosts), 0117 (morador sentado)
- **Afeta:** 0117 (o manifesto de moradores passa de 76 a 98 lojas e os moradores saem da frente das portas); `src/economy.js` (4 produtos novos), `src/main.js` (lojas), `src/spawn-link.js` (links `?spawn=tim-hortons:<id>`), `src/toronto-scene.js` e `src/toronto-corridor.js` (montagem por setor)
- **Specs lidas antes de começar:** 0082, 0085, 0088, 0106, 0117, 0127, 0142, 0183

## Contexto
O dono pediu mais lugares para comprar boosts: mapear todos os Tim Hortons do mapa, fazer cada um parecer um Tim Hortons, ter café para comprar como no Second Cup (mas sem lembrança) e uma pessoa em situação de rua sempre perto de cada um.

## Decisão
- **Mapeamento.** `tools/art/plan_tim_hortons_stores.mjs` lê só o OSM já importado (mesma deduplicação dos moradores) e acha **98 Tim Hortons** (o manifesto de moradores tinha 76; o mapa cresceu desde a spec 0117). Para cada um escolhe o prédio, a parede que olha para a rua e a porta nela; grava `src/tim-hortons-stores.js` em metros locais. Os contornos dos landmarks de loja (`toronto-landmarks.json`), que o jogo desenha e bloqueia, valem mais que o prédio OSM. Onde não há prédio mapeado (4 lojas) ou nenhuma parede serve, coloca uma pequena unidade independente atrás da calçada, sem inventar interior.
- **Fachada.** `src/tim-hortons.js` desenha, por setor e em 4 malhas (opaca, luz, vidro e letreiro), a vitrine no estilo do Forest Hill Village: vitrine funda com a sala vista pelo vidro (balcão, caixa, banquetas, copos, quadro de menu aceso), porta recuada num vestíbulo vermelho, letreiro vermelho com "Tim Hortons" em letra cursiva e toldo listrado. Avança só 0,7 m da parede (a calçada fica livre; o toldo está acima da cabeça). A Broadway mantém a fachada aprovada (spec 0082). Proporções ESTIMADAS; nenhuma foto é copiada.
- **Café.** Uma loja por unidade (`tim-hortons-<id OSM>`), ponto de compra na calçada a 2,2 m da porta, com o mesmo fluxo do Second Cup (tecla de ação, menu, carteira). Cardápio: Double-Double, Iced Coffee (o mesmo produto do Second Cup; a lembrança 07 só abre no `second-cup`) e Hot Chocolate a US$ 3 (boost de bebida, 2× por 5 min) e Breakfast Sandwich a US$ 10 (boost de refeição, 2× por 10 min): iguais aos preços e efeitos já aprovados. **Nenhuma lembrança** ligada: nenhum gatilho de memória cita esses locais.
- **Morador.** Todas as 98 lojas têm o morador de sempre (a Broadway preservada). O planejador agora afasta cada pessoa para pelo menos 4,4 m do ponto de compra e 3,6 m da porta, deslizando pela calçada; ninguém fica na porta nem no meio da calçada (a Broadway mantém a composição aprovada, a 2,7 m do ponto de compra, ao lado da porta). Na Dufferin (`1184767509`) a unidade isolada foi deslocada para longe de um poste de semáforo que ficava na porta; mobiliário de rua não foi movido. Mesmo personagem e props da spec 0117, tratado como cenário, sem diálogo nem caricatura.
- **Colisão.** A casca da vitrine (0,82 m) bloqueia como mobiliário; a unidade independente como prédio. O ponto de compra é conferido fora de prédios e de ruas.
- **Spawn livre (revisão 1).** O dono ficou preso ao nascer na Bathurst: o ponto de nascimento (2,2 m à frente da porta) caía a ~0,1 m do abrigo de ônibus da TTC (mobiliário de rua gerado em tempo de execução, que o planejador offline não vê). Correção: ao abrir qualquer link `?spawn=`, nos primeiros 20 s e enquanto ela não se afastou 6 m, se o ponto é bloqueado (`canWalk` com o raio do personagem) ela passa ao ponto livre mais próximo (`freeSpot`), já com os setores ao redor construídos. Teste estático: nenhum ponto de nascimento fica dentro de vitrine, unidade ou morador. Verificado no navegador em todas as 98 lojas.
- **Integração ao prédio (revisão 2).** O dono viu uma "barra Tim Hortons" separada do prédio. Causa: o gerador de prédios (`toronto-buildings.js`) já desenhava vitrine e placa para o ponto OSM da loja, e a casca da loja ficava na frente, duplicando a placa e parecendo um corpo à parte. Correção: (1) 18 lojas cujo prédio já desenha a vitrine usam a própria fachada, agora na identidade da marca (faixa, toldo e placa em script vermelhos), sem casca (`TIM_HORTONS_DRAWN`, gerado por varredura no navegador); (2) as outras 80 recebem uma casca rasa (vidro a 0,5 m da parede, recuo da porta 0,3 m), colada à parede como fachada aplicada; (3) só 4 unidades independentes onde não há prédio. Verificado no navegador: Bathurst, Broadway, Victoria, Queen West e a unidade da Dufferin.
- **Vitrine vazada (revisão 3).** O dono notou que a fachada era uma parede fechada: o padrão do projeto (Forest Hill Village, spec 0088) tem a vitrine furada, com sala real visível pelo vidro. Correção: o gerador de prédios (`toronto-buildings.js`) agora recebe cada Tim Hortons do manifesto como loja do prédio planejado e, no lugar da vitrine texturizada, chama `addTimFront` (`tim-hortons.js`): o vidro fica no alinhamento da parede e atrás dele há uma sala de ~2,6 m dentro do prédio, com balcão, caixa, banquetas, prateleira de copos, quadro de menu aceso, luz de teto, porta recuada em vestíbulo, faixa com letreiro e toldo listrado. Prédios torre sem pódio passam a ter pódio quando abrigam um Tim Hortons. A casca rasa só resta como reserva onde o gerador não desenha a loja (`TIM_HORTONS_DRAWN` diz quais lojas o prédio desenha) e nas 4 unidades independentes.
- **Abrigo longe da porta (revisão 4).** Na Bathurst o abrigo da TTC (mobiliário gerado em `furniturePlan`, `toronto-street-art.js`) ficava colado à porta e o personagem acabava dentro dele. Agora uma parada de ônibus mantém 8 m da porta e do ponto de compra de qualquer Tim Hortons: ela escorrega ao longo da rua (±3 a ±16 m, mesma rotina da zona de portais do metrô, spec 0116) até a primeira posição livre; a posição nova tem de ficar na mesma via, com o mesmo recuo do meio-fio e a ≥3,2 m de qualquer faixa de pedestres, e a ≥2,6 m do morador; tenta primeiro o lado do morador e depois o outro; se não houver, o abrigo é omitido e só o poste fica. Varredura das 98 lojas no navegador: nenhum abrigo a menos de 8 m. O prompt de compra (raio 3,2 m) é o único da porta; abrigos não têm interação. Resultado da revisão 3: 68 das 94 lojas em prédio têm a vitrine vazada no próprio prédio; 26 seguem com a casca rasa (reserva) e 4 são unidades independentes.
- **Cardápio (revisão 1).** O Iced Capp virou **Iced Coffee** (o mesmo produto do Second Cup, US$ 3, boost de bebida); a lembrança 07 continua só no `second-cup`.
- **Teste.** `?spawn=tim-hortons:<id OSM>` (ex.: `524113889` na Broadway); `?wallet=50` (dev) dá dinheiro.

## Alternativas consideradas
- Gerar um GLB por loja pelo pipeline de landmarks (`tools/landmarks/`): 98 arquivos novos e pesados; a montagem em tempo de execução por setor custa ~800 triângulos por loja e nenhum arquivo.
- Uma só loja `tim-hortons` para todas: a seta/marcador e os recibos precisam de um local por unidade.
- Memória ligada ao Tim Hortons: o dono pediu explicitamente sem.
- Entrada para um interior: fora do pedido.

## Impactos e riscos
- Desempenho: ≤ 1.620 triângulos por setor (máx. de 93 setores), 4 draws por setor, sem textura nova além de uma de letreiro (512×128) compartilhada. Só existe com o setor carregado e é descartado com ele. FPS em aparelho móvel não medido aqui.
- O planejamento é geometria sobre dados OSM: paredes escolhidas pelo mais próximo do ponto da loja e da rua; uma loja dentro de shopping aparece na parede externa mais próxima.
- Os postes e mobiliário de rua existentes podem ficar perto de uma porta; não foram movidos.
- A tecla de ação mostra o menu em qualquer uma das 98 lojas.

## Resultado
- `src/tim-hortons.js`, `src/tim-hortons-stores.js` (gerado), `tools/art/plan_tim_hortons_stores.mjs`, `tools/art/plan_street_residents.mjs` (afasta o morador), `src/tim-hortons-residents.js` (98), `src/economy.js`, `src/main.js`, `src/spawn-link.js`, `src/toronto-scene.js`, `src/toronto-corridor.js`, `tests/tim-hortons.test.js`, `tests/street-resident.test.js` (76 → 98).
- Verificado no navegador (modo `?review=1`): vitrine com letreiro legível, toldo, porta recuada e interior; unidade independente; menu com quatro produtos; compra do Double-Double deu −US$ 3 e o boost de bebida 2× / 05:00.
- Validação do dono e FPS em celular pendentes.

## Notas posteriores
*(append-only)*
