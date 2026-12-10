# 0017 · Ruas e prédios da cena Toronto mais realistas (Bloor St W, High Park Ave e estação)

- **Status:** proposta
- **Data:** 2026-12-10
- **Área:** render, mapa-dados, assets, performance
- **Depende de:** 0015 (cena Toronto real, dados `toronto-city`, rota portão → estação, colisões), 0016 (árvores do parque e letreiro na cena Toronto), 0004 (prédios genéricos do parque continuam iguais), 0001 (origem única, separação dados × arte)
- **Afeta:** 0015 (arte das ruas e dos prédios da cena Toronto; decisão 3 "ruas urbanas por dados" é estendida, não trocada), `tools/import_toronto_city.py` e `public/data/toronto-city.osm.json` (mais pontos e partes de prédio), `src/city-streets.js`, `src/toronto-scene.js`, `src/world.js` (só com `dataset==='toronto-city'`), novo `src/toronto-buildings.js` e `src/toronto-street-art.js`, `src/main.js` (link de dev `?city=x,z,yaw`). O High Park não muda.
- **Specs lidas antes de começar:** 0001, 0002, 0004, 0013, 0015, 0016

## Contexto
O usuário acha que as ruas e prédios da cena Toronto (portão do High Park → estação High Park, PR 25/26) não parecem reais. Hoje o chão é todo gramado, as ruas são faixas bege sem pintura, não há calçadas de concreto, e os prédios são caixas com janelas repetidas, de cores aleatórias.

## Referências (só consulta, nada copiado para o projeto)
Imagens de rua públicas do Mapillary (CC BY-SA, autor `tallcoleman`, 2025–2026) e fotos do Wikimedia Commons (CC BY-SA) da estação. O `AGENTS.md` proíbe raspar dados ou imagens do Google Maps, por isso o Street View não foi usado. O que se vê nas imagens:
- **Bloor St W:** asfalto escuro remendado; linha central dupla amarela; uma faixa por sentido (duas na aproximação da High Park Ave); ciclovia nos dois lados, separada por meio-fio baixo de concreto e balizadores brancos (flex posts), com pictograma de bicicleta; pintura verde nos cruzamentos; estacionamento paralelo no lado norte a leste da High Park Ave. Faixas de pedestre "ladder" brancas. Calçadas largas de concreto em placas.
- **Semáforos de Toronto:** caixas amarelas com moldura preta, em postes cinza; focos de pedestre (mão / boneco).
- **High Park Ave:** asfalto com linha central amarela; faixas largas de grama entre o meio-fio e a calçada; árvores grandes; casas de tijolo; torres residenciais de concreto claro com sacadas.
- **Prédios da Bloor (lado norte):** sobrados comerciais de tijolo vermelho-marrom de 2 a 3 andares, com vitrine no térreo, faixa de letreiro escura e janelas duplas com verga de pedra; prédios de apartamento de tijolo de 3 a 4 andares com sacadas, empenas curvas e meia-madeira tudor no 5 High Park Ave; muros baixos de pedra nos jardins da frente.
- **Estação:** base de tijolo, faixa de vidro e faixa azul e branca com "HIGH PARK". O GLB da 0015 continua.

## Decisão
1. **Mais dados do mesmo OSM arquivado** (mesma origem e mesmo SHA de origem, ODbL). O importador passa a guardar:
   - lojas e serviços (`shop=*`, `amenity=cafe/restaurant/ice_cream/pharmacy/dentist`, com nome);
   - `amenity=bicycle_parking` e `amenity=post_box`;
   - `building:part` com `building:levels`/`building:min_level`, para as torres terem a altura e o escalonamento reais, em vez do volume único de 4 andares.
2. **Superfícies da rua** (`src/toronto-street-art.js`), só na cena Toronto:
   - asfalto com textura procedural (grão, remendos e fissuras) nas larguras que já valem hoje;
   - calçadas de concreto em placas com juntas nas linhas `footway=sidewalk` e nas travessias;
   - pintura conforme as tags: linha dupla amarela nas vias com `lanes>=2` de classe `primary`/`tertiary`; tracejado branco entre faixas do mesmo sentido (`lanes:forward=2`); ciclovia (`cycleway*=track/lane`) com linha branca, pictograma e, onde `cycleway:separation:*=kerb;flex_post`, meio-fio separador e balizadores brancos; pictograma "sharrow" onde `cycleway=shared_lane`; linha de retenção antes das travessias semaforizadas;
   - o meio-fio atual de `city-streets.js` continua.
3. **Mobiliário a partir do OSM, com forma de Toronto:**
   - semáforos com caixas amarelas e braço sobre a pista nos postes veiculares;
   - os 10 `street_lamp` como postes de concreto com braço e luminária "cobra head";
   - poste com placa da TTC em cada `bus_stop` e abrigo de vidro onde `shelter=yes` (fora da cobertura da estação);
   - paraciclos "post and ring", caixa vermelha dos correios, bancos e lixeiras nos pontos mapeados;
   - as árvores OSM `leaf_type=needleleaved` viram coníferas; as outras usam o modelo de bordo do parque.
4. **Prédios de Toronto** (`src/toronto-buildings.js`), no lugar do gerador genérico só nesta cena. Cada prédio cai num tipo, inferido das tags e da posição:
   - **comercial de rua:** frente para a Bloor, até 4 andares, ou com loja mapeada dentro;
   - **apartamento de tijolo:** `apartments` baixo;
   - **torre:** 8 andares ou mais, ou partes;
   - **casa:** `house`.

   Materiais em texturas de canvas geradas em tempo de execução, sem arquivos novos: tijolo com argamassa, vitrine com caixilho, janelas com verga e peitoril, concreto de torre com faixas de sacada. A fachada da frente (a aresta mais próxima da rua) recebe vitrine, toldo e letreiro com o nome OSM da loja (texto simples, sem logotipo). Há cornija e platibanda. Tudo é mesclado em poucas malhas por material.
5. **Link de dev** `?city=x,z,yaw`, que abre a cena Toronto com a personagem nesse ponto, como o `?at=` faz no parque.
6. **Desempenho:** quatro perfis. No Low, texturas menores e sem toldos e balizadores extras. Meta de chamadas de desenho igual ou menor que a da 0016 mais cerca de 15.

### Pendente de aprovação (conflito com a 0015)
A 0015 (decisão 3 e alternativas) proíbe mobiliário e árvores "sem dado". Postes de madeira com fios, a iluminação da calçada sul da Bloor e as árvores das faixas de grama da High Park Ave não estão no OSM. Este item só entra se o usuário aprovar, como arte rotulada "ilustrativo". Até lá, a 0017 fica só com o que tem dado.

## Alternativas consideradas
- **Mexer no gerador genérico (`building-facade.js`):** mudaria o parque inteiro (0004); descartado, a arte nova é só da cena Toronto.
- **Texturas fotográficas (Street View/Mapillary):** proibido (licença / AGENTS.md); as texturas são procedurais.
- **GLBs de prédio feitos à mão:** sem Blender nesta máquina e fora de escala para ~40 prédios.
- **Alargar as vias:** as larguras atuais já batem com as calçadas OSM (Bloor: calçada a cerca de 7 m do eixo); mudar mexeria na rota e nas colisões.

## Impactos e riscos
- Mais vértices e texturas na cena Toronto; medir nos quatro perfis com `station-export.mjs`.
- O arquivo de dados cresce poucos KB; o teste de proveniência continua valendo (mesmo SHA de origem).
- Nada novo colide na rota portão → estação; os testes de rota continuam.
- O parque não muda: o código novo só roda com `dataset==='toronto-city'`.

## Resultado
*(preencher ao final)*

## Notas posteriores
*(append-only)*
