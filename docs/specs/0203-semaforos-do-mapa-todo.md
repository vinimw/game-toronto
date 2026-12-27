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

## Notas posteriores
*(append-only)*
