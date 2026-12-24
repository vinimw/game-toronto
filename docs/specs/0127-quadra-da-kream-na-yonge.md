# 0127 · Quadra da Kream na Yonge St e a compra do Ddujjonku

- **Status:** implementada (validação do dono e FPS em celular real pendentes)
- **Data:** 2026-12-23
- **Área:** mapa-dados, render, assets, memorias, ui
- **Depende de:** 0019, 0083, 0085, 0086, 0088, 0089, 0106, 0109, 0115, 0119
- **Afeta:** 0119 (fachadas, calçada e o Teahouse na Yonge entre Grosvenor e Breadalbane), 0109 (formato de `SHOP_LOOKS` ganha `facade`, `flank`, `kind` e `doorAt`), 0106 (loja e produto novos), 0043 (descoberta nova), e na revisão 1: 0119 (telões e Eaton Centre), 0109 e 0115 (carros), 0083 (recuo), 0086 (trilhos), 0085 (preenchimento de escavação); `tools/yonge_kream_block.py`, `tools/select_street_shops.py`, `tools/landmarks/yonge-facades.mjs`, `tools/landmarks/shop-looks.mjs`, `tools/landmarks/village-shops.mjs`, `src/shop-looks.js`, `src/village-shops.js`, `src/teahouse-podium.js`, `src/toronto-buildings.js`, `src/toronto-corridor.js`, `src/economy.js`, `src/shops.js`
- **Specs lidas antes de começar:** 0019, 0043, 0077, 0088, 0089, 0099, 0106, 0109, 0119

## Contexto
O dono mandou o ponto da Yonge St em frente à Kream (526 Yonge St) e pediu a rua bem parecida com a real. A Kream vira ponto de memória: a interação oferece uma única compra, o Ddujjonku. A memória da compra será construída depois.

## Decisão
- **Quadra oeste (Breadalbane a Grosvenor), 9 prédios:** disposição escrita à mão em `tools/yonge_kream_block.py`, porque o OSM não diz qual loja fica em qual trecho da fachada nem quais estão vazias. Cada prédio tem a própria fachada superior (`facade` em `src/shop-looks.js`: mansarda com águas-furtadas, frontão curvo com moldura oval, cortina de vidro, janelas com frontão), desenhada por `tools/landmarks/yonge-facades.mjs`. O térreo segue o estilo de lojas da Forest Hill Village (0088).
- **Kream:** faixa taupe, nome em minúsculas brancas, vitrine funda com interior laranja, balcão de doces, mesinhas na parede e porta à direita; divide o prédio com a The Fry.
- **Lado leste:** o Teahouse (501 Yonge) era um bloco com sacadas ocupando o lote inteiro. Agora tem o pódio (tijolo ao norte, vidro ao sul, marquise de vidro e lojas) em `src/teahouse-podium.js`, e as torres sobem dele com as alturas mapeadas.
- **Calçada:** na Yonge do centro o concreto vai do meio-fio à parede, sem gramado.
- **Compra:** a loja `kream` tem só o produto `ddujjonku`, então a tecla de ação compra direto. Preço de $18, definido pelo dono em 2026-12-23 (antes era uma estimativa de $8); como o jogo começa com $10, é preciso ganhar dinheiro antes, por exemplo com uma entrega, e efeito de refeição (2× de velocidade), como as outras comidas.
- **Gancho da memória:** a compra já emite `{type:'purchase',locationId:'kream',productId:'ddujjonku'}`. A memória futura só precisa declarar esse gatilho; nenhum texto ou postal foi criado agora.
- **Descoberta:** a Kream entra na lista de lugares do mapa, com chegada na porta.
- Medidas, cores e ritmo das janelas são **estimados** a olho, usando o Street View apenas como referência visual. Nenhum dado ou imagem do Google foi copiado. Contornos e nomes vêm do OSM (ODbL).

## Alternativas consideradas
- Só trocar letreiros e cores das fachadas genéricas — descartada: o que identifica a quadra são as mansardas, o frontão e as larguras diferentes.
- Menu com um único item — descartada: a loja de produto único já compra direto, com o preço no rótulo.
- Criar uma memória provisória — descartada: o dono pediu para construí-la depois, e um texto provisório ficaria salvo no progresso.

## Impactos e riscos
- 8 modelos novos e 1 refeito, cada um abaixo de 900 KB. FPS em celular real não foi medido.
- Quem comprar antes de a memória existir precisará comprar de novo para desbloqueá-la.
- Os nomes das lojas são de 2026 e podem mudar na vida real.

## Resultado
Quadra refeita com 9 modelos (35 a 132 KB cada), pódio do Teahouse, calçada até a parede e a Kream com a compra direta. O importador mudou só os setores `32_-6` e `32_-7`, os marcos e o índice.

Verificado em 2026-12-23:
- Suíte `node --test`: 737 de 738 passaram na rodada completa; o teste das câmeras em `tests/yonge-sheppard.test.js` contava todas as lojas com fachada do mapa e passou a contar só as da área dele; repetido, passou. Testes do importador: OK. Build do Pages e `check-pages-dist`: OK.
- No navegador (tela de computador e de celular), `?spawn=shop:kream` põe a personagem na porta, a ação mostra "Buy Ddujjonku ($8)", a carteira vai de $10 a $2 (medido com o preço antigo) e o efeito de refeição começa, sem erros de JavaScript.
- Capturas da rua, antes e depois. Na vista da Kream, as chamadas de desenho foram de 471 para 1.230 e os triângulos de 1,36 M para 1,55 M; olhando para o sul, de 1.164 para 493 e de 1,82 M para 1,41 M. As chamadas variam com o que já carregou em cada captura.

Ficou de fora: a memória do Ddujjonku, os outros quarteirões da Yonge e o FPS em celular real.

Link de teste: `?spawn=shop:kream`.

## Revisão 1 (2026-12-23): a Yonge do centro, da Bloor à Front
O dono andou pela rua e mandou 7 defeitos. Causa e correção de cada um:

1. **Faltavam carros (6551,-1153).** `yongeTrafficPlan` usa as vias da Yonge no centro (`yongeDrives`, novo no overview), duas faixas por sentido, um carro a cada ~70 m. Para o sul, os carros terminam em z -12, onde começam os da Front St.
2. **Prédios flutuando ou afundados (6551,-1153 e Eaton Centre em 6763,-438).** O térreo era plano numa rua inclinada. Entre a Bloor e a Front, `streetWall` corta cada parede em trechos e cada um assenta na própria calçada; os andares de cima seguem nivelados.
3. **Terreno quebrado na Gerrard (6693,-702).** O lidar registrou a obra da esquina (OSM 737177265) como um buraco de 20 m. Ele é coberto por uma superfície suave apoiada no terreno bom em volta (`heal` em `GROUND_FILLS`).
4. **Rampa torta na College/Carlton (6605,-987).** As duas pistas eram alisadas separadamente; uma `SMOOTH_ZONE` alisa o conjunto.
5. **Personagem presa na Sankofa Square (6836,-438).** A cobertura do palco (`building=roof`) recebia a faixa invisível de recuo das fachadas. Coberturas não recebem mais essa faixa.
6. **Telão cortado (6788,-393).** O telão era preso no contorno mapeado, e partes do prédio avançam alguns metros além dele. `panelSpot` prende o telão na face real, sobe por cima de bloco baixo e desiste quando não cabe inteiro.
7. **Linhas na Dundas que só apareciam perto (6722,-430).** São os trilhos do bonde, encobertos pelo asfalto à distância. Agora são desenhados acima dele em qualquer ângulo.

Alternativas descartadas: rebaixar o prédio inteiro até o ponto mais baixo (enterra as vitrines do lado alto, o defeito do Eaton Centre); esconder os trilhos de perto (a Dundas tem bonde de verdade); remover os telões cortados (a praça perderia os principais).

Verificado: suíte `node --test` com 761 testes passando, incluindo `tests/yonge-street-downtown.test.js` e o caso novo de `tests/sankofa-billboards.test.js`; capturas nos pontos do dono e em mais 6 da Yonge; sondagem de colisão na praça sem a faixa. O importador mudou só `toronto-overview.json`.

Limites: não há carros na Yonge ao norte da Bloor; os carros não param nos sinais do centro; as paredes laterais das lojas vermelhas continuam lisas, como nas outras lojas da cidade; FPS em celular real não medido.

Links de teste: `?spawn=6551,-1153`, `?spawn=6693,-702`, `?spawn=6763,-438`, `?spawn=6836,-438`, `?spawn=6605,-987`.

## Notas posteriores
*(append-only)*
- Nenhuma até o momento.
