# 0185 · Carros em quase todas as ruas (fluxo baixo)

- **Status:** implementada (validação do dono e FPS em celular pendentes)
- **Data:** 2026-12-26
- **Área:** mapa-dados, render, performance
- **Depende de:** 0017, 0072, 0096, 0099, 0109, 0115, 0127, 0138 (as ruas que já têm carros continuam com os seus), 0162 (noite), 0172 (neve), 0174 (CNE)
- **Afeta:** 0096, 0099, 0115, 0138 (essas ruas ficam de fora do fluxo novo), `src/toronto-scene.js`, `src/toronto-traffic.js` (só exporta `carMaterial` e `TAXI`), `public/data/toronto-overview.json`, `tools/import_toronto_city.py`
- **Specs lidas antes de começar:** 0017, 0072, 0096, 0099, 0109, 0115, 0127, 0129, 0134, 0138, 0148, 0153, 0162, 0172, 0174, 0177

## Contexto
Pedido do dono: carros em quase todas as ruas. Em bairro, pouca atividade; em avenidas e ruas movimentadas, um fluxo baixo, aparecendo um carro ou outro. Até aqui só Bloor, Eglinton, St Clair, Yonge, Sheppard, Spadina, Front e Queens Quay tinham carros; o resto da cidade estava parado.

## Decisão
1. **Um sistema só para o resto da cidade** (`src/ambient-roads.js`, `src/ambient-sim.js`, `src/ambient-traffic.js`), em vez de um plano desenhado por rua. A rede vem do `toronto-overview.json`, que já cobre o mapa inteiro com `highway` de cada rua. Rua movimentada = `primary`/`secondary`/`tertiary`; bairro = `residential`/`unclassified`.
2. **Densidade por classe, em carros por km de rua nos dois sentidos** (antes do fator 0,8 de "fluxo baixo"): primary 3,6, secondary 3,2, tertiary 2, residential 0,9, unclassified 0,7. Nunca mais que 22 carros vivos (11 na qualidade Low). Em bairro denso isso dá uns 5 carros na área de 200 m, quase todos fora de vista.
3. **Só a vizinhança dela é simulada.** A rede é uma janela de 1,4 km em volta dela (reconstruída quando ela anda 330 m): o mapa inteiro tem 57 mil trechos, uns 35 MB, o que um iPhone não aguenta (spec 0148). A janela tem ~2 mil trechos e custa poucos milissegundos.
4. **Nascem fora de vista.** Um carro nasce numa rua a 70 a 190 m dela, fora do cone da câmera (com margem), e só onde o setor da rua está construído (`streaming.handleAt`). Some quando passa de 260 m ou, a mais de 205 m, quando está fora de vista. Quem chega à cidade já encontra o fluxo (uma rajada de tentativas no primeiro quadro).
5. **Cruzamentos.** O carro escolhe o próximo trecho ao acaso (ruas maiores um pouco mais), faz a curva por um caminho arredondado (Bézier), respeita mão única (o importador agora marca `oneway` no overview, e inverte as de `-1`), dá a vez a quem vem pela direita e retorna nos becos sem saída. Quem já entrou no cruzamento não espera mais ninguém.
6. **Onde não passa carro.** (a) Trechos das ruas que já têm carros próprios (todas as rotas dos planos existentes, de `coveredLines`). (b) Trilhos do streetcar (St Clair e Spadina) e a rampa do túnel: trechos a menos de ~20 m do eixo ou da rota. (c) Pontes e túneis (`elevated`, do OSM `bridge`/`tunnel`/`layer`). (d) As ruas internas do CNE (Manitoba, Nunavut, Nova Scotia, Canada Blvd, Princes' Blvd, Newfoundland, Ontario Dr) dentro da caixa do Exhibition Place. (e) Caminhos de pedestres: só entram as classes de carro. As ruas que terminam num trecho vetado param a 16 m dele e dão a volta.
7. **Ela e os obstáculos.** O carro freia por ela (como nas avenidas), nunca avança contra ela e é sólido (obstáculo `car`) num raio de 60 m. Um obstáculo sólido 3,4 m à frente (muro, poste, landmark) o para; se não sai, o trecho é marcado como ruim e nunca mais recebe carros.
8. **Noite e neve.** Faróis brancos e lanternas vermelhas, um `Points` aditivo que acende com `night.amount` (como os halos dos postes, spec 0162). Com neve os carros andam até 30% mais devagar (`snowTheme.amount`).

## Alternativas consideradas
- Um plano desenhado à mão por rua, como Bloor e Spadina: não escala para centenas de ruas.
- Rede do mapa inteiro em memória: 35 MB, risco de crash no iPhone. Janela de 1,4 km: cabe em ~1 MB.
- Semáforos e faixas duplas nas ruas novas: o fluxo é baixo e sem semáforo; as ruas com semáforo já têm seus planos.
- Cruzar os trilhos do streetcar: exigiria `setTrams` em cada cruzamento; mais simples e mais seguro não cruzar.
- Carros estacionados nas ruas novas: ficam para outra spec (só existem onde o OSM marca `parking:lane`).

## Impactos e riscos
- **Desempenho:** simulação de no máximo 22 carros (O(n²) em n pequeno, ~0,01 ms/passo medido em Node); desenho em 4 `InstancedMesh` mais 1 draw call de faróis; a janela da rede custa poucos ms ao ser reconstruída. FPS em celular real **não medido**.
- **Dados:** `toronto-overview.json` ganha as chaves `oneway` e `elevated` nas ruas de carro (o resto do arquivo é idêntico; conferido). Quem regenerar o overview em outra PR (por exemplo uma ponte nova) precisa rodar o importador desta branch ou refazer o diff.
- **Conflito possível:** `tools/import_toronto_city.py` e o overview podem conflitar com PRs que mexam no mapa; resolver reimportando.
- **Visual:** carros podem atravessar rapidamente uns aos outros em trechos de ~5 m entre cruzamentos muito próximos (medido: menos de 2 s por encontro); o carro some sem animação quando fica fora de vista.
- **Limite do dado:** o overview não tem faixas nem semáforos; todas as ruas são de uma faixa por sentido, à direita.

## Resultado
- **Arquivos:** `src/ambient-roads.js` (rede, curvas), `src/ambient-sim.js` (simulação), `src/ambient-traffic.js` (rede por janela, exclusões, malhas, faróis, obstáculos), `src/toronto-scene.js` (liga ao `update`, qualidade, `setClearLane`, dispose e `stats`), `src/toronto-traffic.js` (exporta `carMaterial` e `TAXI`), `tools/import_toronto_city.py` e `public/data/toronto-overview.json` (`oneway`, `elevated`), `tests/ambient-traffic.test.js`.
- **Verificação:** 11 testes novos (rede, mão única, parada antes de via vetada, curvas contínuas, anel de nascimento fora de vista, sem sobreposição longa nem contato com ela, setor não construído, obstáculo sólido, dados do overview, exclusões de CNE/trilhos/ruas com carros, janela do mapa real); os 963 testes JS passam. No jogo (Chromium do app, GPU real): carros nas ruas Sterling, Lansdowne e Saint Helens, de dia, à noite com faróis e com neve.
- **Não medido:** FPS em aparelho real.
- **Ficou de fora:** carros estacionados nas ruas novas, semáforos, faixas duplas, carros que cruzam os trilhos do streetcar.
- **Links de teste:** rua residencial `?spawn=1603,-294,1.57` (Sterling Rd); avenida `?spawn=4079,-2315,0` (Bathurst St); com `&hour=23&hold=1` à noite e `&snow=1` com neve.

## Notas posteriores
*(append-only)*
- 2026-12-27: a [spec 0191](0191-carros-sem-meia-volta.md) tira o retorno em becos sem saída: o carro para e some fora da vista.
- 2026-12-27 · [0203](0203-semaforos-do-mapa-todo.md): os carros passam a parar, fazer fila e sair nos semáforos do mapa; carro preso mais de 45 s fora de sinal some.
