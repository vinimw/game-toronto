# 0203 · Semáforos do mapa todo: ciclos sincronizados e carros que obedecem

- **Status:** implementada (validação do dono e FPS em celular pendentes)
- **Data:** 2026-12-27
- **Área:** mapa-dados, render, performance
- **Depende de:** 0109 (Yonge × Sheppard e o ciclo dos dois sinais), 0185 (carros ambiente), 0191 (sem meia-volta), 0017/0088 (postes de sinal nas travessias), 0096/0115/0127/0138 (carros das avenidas)
- **Afeta:** `src/ambient-sim.js`, `src/ambient-roads.js`, `src/ambient-traffic.js`, `src/toronto-traffic.js`, `src/toronto-street-art.js` (cabeças dos sinais), `src/crossing-signals.js` (reduzido), `src/map-loader.js`, `src/toronto-scene.js`, `tools/check-pages-dist.mjs`
- **Specs lidas antes de começar:** 0109, 0185, 0191, 0088, 0017, 0096

## Contexto
Pedido do dono: farol vermelho, amarelo e verde, e os carros respeitando, em geral no mapa todo. Antes, só Yonge × Sheppard tinha ciclo; todas as outras cabeças ficavam verdes para sempre e nenhum carro parava.

## Decisão
1. **Onde ficam os sinais.** Os 936 nós `highway=traffic_signals` do OSM já commitados (setores de contexto e `toronto-city.osm.json`) viram `public/data/toronto-signals.json` (15 KB, gerado por `tools/build_signals.mjs [--check]`), carregado em `map-loader.js`. Nós a menos de 26 m viram **um cruzamento** (936 → 661).
2. **Ciclo (`src/traffic-signals.js`, puro).** Cada cruzamento tem dois grupos de aproximação: 0 ao longo da rua principal (a maior classe que passa a até 30 m do centro) e 1 cruzando. Ciclo: verde do 0 · amarelo 3 s · todos vermelhos 2 s · verde do 1 · amarelo · todos vermelhos. Verde principal 16–30 s (mais longo em avenida), secundário 9–18 s, deslocamento (offset) por hash da posição: períodos e fases variam de cruzamento a cruzamento, ruas seguidas nunca ficam em onda. Yonge × Sheppard mantém exatamente o ciclo da spec 0109 (18/3/3, offset 0).
3. **Um relógio.** `signalTime` (avançado uma vez por quadro em `toronto-scene.js`) é lido pelos carros e pelo shader das cabeças. API para quem precisar da luz (o ônibus de Union Station): `lightNear(x, z, dx, dz, {radius, t})` → `{light:'green'|'amber'|'red', left (s até mudar), crossing}`; `signals().near/lightAt/groupOf`, `signalNow()`, `groupState(timing, group, t)`.
4. **Cabeças (`src/signal-lenses.js`).** Todas as lentes acesas de um setor num único mesh (um draw call) com material compartilhado; cada vértice leva o ciclo do seu cruzamento (atributos `aT0`, `aT1`) e o vertex shader decide se a lente está acesa pelo relógio — zero trabalho de CPU por quadro. A cabeça de pedestre segue o mesmo ciclo: boneco branco enquanto o tráfego paralelo à sua caminhada tem verde, mão laranja piscando no amarelo e fixa no vermelho. Cabeças sem cruzamento mapeado por perto mantêm o visual antigo.
5. **Carros ambiente (`ambient-sim.js`).** Nó da rede a até 20 m do centro de um cruzamento guarda `node.signal`. No fim do trecho o carro vê a luz da sua aproximação: vermelho → para com o nariz 1,4 m antes da linha (3 m dentro da curva, depois da folga da rua); amarelo → para se der para frear a 4,5 m/s², senão passa; verde → anda. Fila sem sobreposição (a regra do carro da frente já existente). Carro que entrou pelo próprio cruzamento (vindo de outro nó dele) não para de novo; trechos de menos de 9 m não esperam (o carro espera na rua anterior). Esperar no sinal não conta como "preso".
6. **Carros das avenidas (`toronto-traffic.js`).** Cada rota calcula as paradas dos cruzamentos que atravessa (ponto mais próximo, 10 m antes) e usa a regra do sinal da spec 0109 (vermelho ou amarelo com folga para frear). Yonge × Sheppard segue a própria parada, agora pelo relógio global.
7. **Trânsito nunca trava.** Mantidas a regra da mão direita e a de "esperou muito, vai" (agora sem contar o sinal). Novo: carro parado mais de 45 s fora de sinal e a mais de 30 m dela some (um nó de ruas de 3 a 6 m em Russell/Robert St prendia 6 carros).

## Fora desta spec (decidido)
- **Streetcar:** continua sem obedecer os sinais, como prioridade de bonde (TTC). Os carros já não cruzam os trilhos (spec 0185).
- **Carros que cruzam uma avenida de carros roteirizados:** as ruas transversais seguem parando antes dela (spec 0185); o sinal vale para a avenida, não há fluxo atravessando.
- **Sinais no meio da quadra** (travessia de pedestre sem esquina): o carro ambiente não tem nó ali e não para; a cabeça de pedestre segue o ciclo.
- **Conversões à esquerda** não têm fase própria nem setas.
- Tempos ILUSTRATIVOS: o OSM diz onde há sinal, não como é regulado.

## Alternativas consideradas
- Um mesh por fase e cor (como na 0109): 6 meshes por cruzamento, centenas de draw calls. Descartado pelo shader único.
- Atualizar o visual por JS a cada mudança de fase: trabalho por quadro e por sinal; o shader lê o relógio e não gasta CPU.
- Colocar os sinais dentro do `toronto-overview.json`: o arquivo é regerado pelo importador; um arquivo próprio com `--check` não se perde.
- Deixar todas as cabeças com a mesma fase: ondas visuais e trânsito parando junto; fase por hash resolve.

## Impactos e riscos
- Carros fazem fila em vermelho: o fluxo médio cai um pouco nas ruas com sinal. O tempo parado total é medido abaixo.
- 15 KB a mais no carregamento do mapa.
- A classificação da rua principal vem das ruas do overview; em esquinas muito diagonais (≈45°) a escolha do grupo é arbitrária, mas estável.

## Resultado
- **Arquivos:** `src/traffic-signals.js`, `src/signal-lenses.js`, `tools/build_signals.mjs`, `public/data/toronto-signals.json`, `tests/traffic-signals.test.js`, e as edições nos arquivos de *Afeta*.
- **Testes:** 12 novos em `tests/traffic-signals.test.js`: um cruzamento por conjunto de nós; nunca dois verdes juntos, amarelo antes do vermelho e pausa de tudo-vermelho de 2 s; tempo restante certo; grupo pela aproximação; Yonge × Sheppard idêntico à 0109; API `lightNear`; parada no vermelho com fila de seis carros sem sobreposição e sem nenhum cruzando no vermelho, saída no verde; amarelo (para ou passa); rua transversal ganha o verde; mapa real por 5 min em duas áreas sem meia-volta nem carro parado mais de 100 s; avenida roteirizada para e faz fila. `npm test`: tudo passa exceto `tests/yonge-sheppard.test.js` "her feet stand…" (limite de 120 ms por quadra, que estoura com a máquina ocupada; falha igual na main).
- **Navegador (Chrome, perfil desktop-balanced, 1280×720):** Spadina × Bloor, os cabeçotes da avenida em vermelho enquanto a rua transversal ficou verde com o pedestre liberado; fila de carros no vermelho. Três minutos de trânsito perto de Spadina × College: 12 carros em média, maior espera de um carro parado fora de sinal 45 s (o nó Russell/Robert, que existe também na main), sem erros no console.
- **Desempenho (antes = main, depois = esta PR, mesma máquina ocupada, 10 s por medida):** draw calls Spadina × Bloor 938 → 791 e Yonge × College 607 → 545 (as lentes por fase viraram um mesh por setor); triângulos 1,72 M → 1,64 M e 1,78 M → 1,76 M; tempo de quadro dentro do ruído da máquina (19–30 ms nos dois lados). Simulação ambiente: 18,0 µs por passo antes, 13,4 µs depois (microbench em Node, 19 carros). **Não medido:** FPS em celular real.
- **Links de teste:** `?spawn=4976,-1511,0` (Spadina Ave × Bloor St W) e `?spawn=6574,-1083,0` (Yonge St × College St).

## Revisão 1 (feedback do dono na PR 202, Spadina Ave em 4963, -1511 e -1522)
Três defeitos vistos em Spadina, todos com causa achada e corrigida na mesma spec:
1. **Farol só de um lado.** Cada poste tinha cabeçotes voltados para um único sentido da rua (o do segmento de via mais próximo, escolhido sem critério); quem vinha do outro lado via as costas. Agora cada cabeçote do braço e do poste tem outro de costas, no mesmo grupo de fase (os dois sentidos de uma rua são o mesmo grupo). Custo: mais triângulos no mesmo mesh de lentes, nenhuma draw call a mais.
2. **Carros parados e outros andando no mesmo cruzamento.** O cruzamento só valia a 14 m do centro (trânsito programado) e 20 m (ambiente). Em avenida dividida as duas pistas ficam a 10–20 m do meio: os carros de uma das pistas não enxergavam o cruzamento e passavam no vermelho, enquanto os da outra paravam. Agora cada cruzamento tem um `reach` (distância do nó mais longe + 12 m, mínimo 20 m) e `covering(x, z, folga)` devolve o cruzamento que cobre um ponto; os dois simuladores usam isso. A API `lightNear(x, z, dx, dz)` **não mudou** (assinatura e retorno iguais).
3. **Carros no meio da pista, em cima da divisória.** Na Spadina cada sentido é uma pista de mão única com duas faixas (`lanes=2`); a faixa interna era posta a 3,4 m do meio-fio e caía a 0,5 m do eixo, sobre a linha entre as faixas. Agora, em pista de mão única com duas faixas, as faixas dividem a largura da pista e o carro fica no meio da sua (¼ da largura a partir do eixo). Como faixas diferentes se juntam no Spadina Crescent, o carro olha carros de outra faixa de um pouco mais longe (2,7 m em vez de 1,8 m), para não se sobreporem na junção.

**Validação da revisão:** 4 testes novos (cabeçote voltado para os dois sentidos com o mesmo grupo; carro no meio da faixa na Spadina, 200+ pontos conferidos contra o eixo da via; rotas de sentidos opostos nunca no mesmo eixo, exceto nos poucos metros de junção; `covering` cobre as duas pistas em Spadina × Bloor). `npm test` 1089/1089. Navegador: vistas em 4963,-1511 e 4963,-1522 com cabeçotes nos dois lados e carros no meio das faixas. Observação de 2 min em cada ponto: 0 amostras de corpos sobrepostos. Medida (desktop-balanced, máquina ocupada): 932 draw calls e 16,7 ms por quadro nos dois pontos; FPS em celular não medido.

## Revisão 2 (feedback: "tem carro parando no meio do nada", Huron St em 5149, -1493)
- **Causa:** a simulação ambiente deixa o carro parado no fim de uma rua sem saída até ele sair de vista. Em Washington Avenue (5149, -1509) um trecho de 1 m termina a rua; o carro "morto" ali não era removido (voltava a andar e a "morrer" a cada passo, zerando o contador) e os carros atrás formavam uma fila de seis parados 100 s ou mais, a céu aberto e sem semáforo. Não era semáforo: era um bug do fim da rua que a fila fazia aparecer.
- **Correção:** carro morto fica parado e sai da cena 3 s depois (a menos de 9 m dela, só quando sair de vista); carro no fim da rua não anda mais; um carro **não entra em cruzamento onde não há espaço para sair** (se o carro à frente na rua seguinte está parado ou lento nos primeiros metros, espera na linha, até 12 s, depois segue para não travar para sempre).
- **Ciclo mais curto:** verde da rua principal 14–24 s (antes 16–30), da transversal 9–16 s (antes 9–18); espera máxima no vermelho cerca de 33 s. Yonge × Sheppard continua 18/18/3/3.
- **Regra de parada:** o carro só para antes da linha de um cruzamento marcado como semáforo no mapa, nunca dentro dele. A garantia de que cada um tem cabeçote visível não é total: os cabeçotes vêm dos postes de faixa de pedestre perto do nó de semáforo; não achei cruzamento sem cabeçote nos pontos que vi (Spadina, Huron × Bloor), mas não varri o mapa todo.
- **Ponto de atenção com a PR 206 (spec 0208):** as duas mexem na mesma linha de remoção de carros em `src/ambient-sim.js` (a 206 acrescenta `c.unbuilt&&c.stuck>8` e `!drivable` sem `unseen`; esta acrescenta `c.dead&&(unseen||c.deadFor>DEAD_STAY&&d>9)` e `c.stuck>STUCK_LIMIT&&!c.atLight` ...). Conflito textual na mesma linha, resolvido juntando as condições com `||`. Semanticamente compatíveis: `stuck` só conta fora do semáforo (`atLight`), e o carro da 206 parado no fim da pista para por `unbuilt`, não por semáforo. Quem entrar por último na main confere as duas regras juntas.
- **Validação:** o teste de 5 min no mapa real agora cobre também Huron (5149, -1493) e falha se um carro ficar parado mais de 20 s sem semáforo, carro à frente ou cruzamento cheio, ou se um carro morto passar de 4 s. `npm test` 1089/1089. `lightNear(x, z, dx, dz)` não mudou.

**Junção com a main (PR 206, spec 0208):** a main trouxe a regra de remover carro em pista não construída. A linha de remoção de `src/ambient-sim.js` ficou com as duas: `!drivable(c.x,c.z)` sem `unseen` e `c.unbuilt&&c.stuck>8` (0208), mais `c.dead&&(unseen||c.deadFor>DEAD_STAY&&d>9)` e `c.stuck>STUCK_LIMIT&&!c.atLight&&...` (0203). Compatíveis: `stuck` só conta fora do semáforo e o carro da 0208 para por `unbuilt`, não por luz.

## Notas posteriores
*(append-only)*
