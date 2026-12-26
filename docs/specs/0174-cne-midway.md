# 0174 · CNE Midway: roda-gigante, brinquedos, 24 barracas de prêmios e comida na CNE

- **Status:** implementada (validação do dono e FPS em celular real pendentes)
- **Data:** 2026-12-26
- **Área:** render, mapa-dados, performance
- **Depende de:** 0133 (Exhibition Place: BMO Field, Coliseum, Princes' Gates e os links `?spawn=`), 0075 (Centreville: o padrão de brinquedos em lote), 0153/0162 (ciclo de dia e noite, `night.amount`), 0172 (tema de neve: cobertura em todo material com luz), 0043 (peças por setor, como `cn-district-details.js` e `couch-monster.js`)
- **Afeta:** `src/cne-midway.js` (novo, plano puro), `src/cne-midway-build.js` (novo, desenho), `src/toronto-corridor.js` (um gancho por setor), `src/exhibition-place.js` (descoberta e ponto `cne-midway`), `src/spawn-link.js`, `src/local-map.js`, `src/map-icons.js`, `tests/cne-midway.test.js` (novo), `tests/toronto-expansion.test.js` (37 chegadas)
- **Specs lidas antes de começar:** README, INDEX, 0133, 0075, 0153, 0162, 0172, 0043, 0143

## Contexto
O dono pediu que a CNE (Canadian National Exhibition) fique bem mais parecida com a de verdade: roda-gigante e as outras atrações, "aquele parque de tipo festa junina americana", com barracas de brinquedos. É o **midway**: o parque itinerante da CNE, com roda-gigante, brinquedos, barracas de jogos com bichos de pelúcia como prêmio e barracas de comida. O pedido é sobre **como o lugar parece**; nada aqui é jogo para jogar (nenhuma interação, nenhum brinquedo que ande com ela).

## Decisão
1. **Onde:** no terreno aberto ao norte do Coca-Cola Coliseum (estacionamento no OSM, sem prédios), faixa de ~300 × 70 m ao longo da Princes' Blvd. Escolhido depois de rasterizar prédios, marcos e ruas dos setores da região: é o maior vazio contínuo da CNE, e é onde o midway fica na vida real (perto do Coliseum). O local é aproximado; o desenho do parque é estimado.
2. **Quadro próprio:** `u` corre ao longo da faixa (−18,4° do eixo leste), `v` atravessa; a alameda central tem 13,8 m. `src/cne-midway.js` lista cada peça com posição, setor e colisão (plano puro, testável); `src/cne-midway-build.js` desenha.
3. **O que tem:** três portais ("CNE MIDWAY", "GAMES OF SKILL", "FOOD & TREATS"); **Superwheel** (roda-gigante de 17 m de raio com 20 gôndolas que giram e ficam niveladas, lâmpadas e plataforma de embarque); carrossel com cavalinhos que sobem e descem; **Wave Swinger** (cadeiras que abrem com a rotação); **Sky Drop** (torre de queda); **Pirate Ship** (balanço); pista de **bumper cars**; **Fun House** com cara de palhaço; **Kiddie Rides** (carrossel pequeno); **High Striker** (o martelo de força); **24 barracas de jogos** frente a frente na alameda (argolas, balões, cestas, latas, patinhos), cada uma com toldo listrado, letreiro, prateleiras de pelúcia (ursinhos e bichos gigantes) e peças do jogo; **14 barracas de comida** (mini donuts, corn dogs, limonada, algodão-doce, pipoca, batata, sorvete, maçã do amor); bilheterias, bancos, lixeiras, postes com fios de lâmpadas e bandeirolas.
4. **Dia, noite e neve:** as lâmpadas, os letreiros e o interior das barracas acendem com `night.amount` no shader (sem luz real, como a 0153); halos aditivos de uma só `Points` por setor. A neve (0172) vale sem mexer em nada: todo material é `MeshStandardMaterial` com luz.
5. **Movimento no vertex shader:** a roda, o carrossel, o swinger, a torre e o barco ficam em malhas próprias; o relógio `animation-clock` e atributos por vértice (`aMode`, `aCentre`, `aHang`) movem as peças sem JavaScript por quadro. Essas malhas não projetam sombra (a sombra fixa de uma peça móvel engana).
6. **Custo e streaming:** cada setor desenha só as peças cujo centro cai nele (como o Couch Monster); letreiros numa só textura (atlas de 1024×512), um lote por tipo, no máximo ~12 malhas por setor. Orçamento medido: ~72 mil triângulos em `high` e ~50 mil em `low` no parque inteiro, dos quais ~55 mil/35 mil no setor da alameda; o teste limita 70 mil/45 mil por setor.
7. **Colisão:** caixas e círculos por peça (barracas, brinquedos, pilares dos portais). A alameda (|v| < 6 m) fica livre; os postes de luz ficam nos vãos entre barracas.
8. **Descoberta e links de teste:** "CNE Midway discovered" ao chegar no portal oeste (como as outras descobertas da 0133, nunca objetivo); estação no mapa; `?spawn=cne-midway`, `cne-superwheel`, `cne-games`, `cne-food-row`. Textos em inglês.

## Alternativas consideradas
- GLB modelado fora (como os marcos da 0133) — descartada: dezenas de peças repetidas (barracas, cadeiras, gôndolas), animação e luz da noite ficam mais baratas e mais ajustáveis como geometria gerada em lote.
- Rodas e brinquedos girando por objetos separados e `requestAnimationFrame` — descartada: dezenas de chamadas de desenho e trabalho por quadro no celular.
- Luzes reais (`PointLight`) para a noite — descartada, como na 0153: pesadas demais para iPhone.
- Colocar o midway ao lado do Princes' Gates — descartada: o terreno ali é parque (Coronation Park) e vias; a faixa ao norte do Coliseum é a única livre e grande.
- Brinquedos jogáveis (andar na roda, ganhar prêmios) — fora do pedido; ficam para uma spec própria se o dono quiser.

## Impactos e riscos
- **FPS em celular real não foi medido.** `low` corta plushes, cavalinhos internos e bichos gigantes (-30%). Se pesar, o primeiro corte é a fileira de pelúcia por barraca.
- O terreno do midway é uma estimativa visual, não um mapa fiel da CNE: o programa e a disposição mudam todo ano.
- Mexe na lista de chegadas (37) e no mapa (estação nova no grupo Exhibition Place).
- Um setor que carrega junto com a alameda (19:8) concentra 70% das peças.

## Resultado
Implementada. Verificado no navegador do Mac (modo de revisão): dia, noite (21 h), neve e vistas da alameda, da roda, do carrossel, do swinger, da torre, do barco, dos bumper cars e da casa do palhaço; nenhuma barreira invisível no teste de colisão (`tests/cne-midway.test.js`: nada sólido sobre prédios ou ruas, alameda livre, postes nos vãos, orçamento de triângulos e atributos finitos). Suite completa verde.
Link de teste: `?spawn=cne-midway` (portal oeste, olhando a alameda), `?spawn=cne-superwheel`, `?spawn=cne-games`, `?spawn=cne-food-row`; combine com `&hour=21&hold` (noite) e `&snow=1`.
Fora: andar nos brinquedos, ganhar prêmios, música e som do parque, pessoas na alameda, o resto do Exhibition Place (Better Living Centre, Food Building).

## Notas posteriores
*(append-only)*
- 2026-12-26: o número 0173 foi tomado pela PR 172 (sons do streetcar); esta spec ficou 0174.
