# 0136 · Zoom do mapa mais rápido

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-24
- **Área:** ui, controles, performance
- **Depende de:** 0084 (zoom em torno do cursor e escala contínua), 0108 (desenho do mapa e camada pesada adiada)
- **Afeta:** `src/map-wheel.js`, `src/main.js`, `src/local-map.js`. Substitui apenas a frase "Reduzir a sensibilidade da roda" da revisão *Rotas a pé e instruções de metrô* da 0084.
- **Specs lidas antes de começar:** 0084, 0108, 0109, 0130

## Contexto

O dono pediu que o zoom da rolagem no mapa ficasse mais rápido: o zoom estava muito fraco e devagar, e era preciso rolar demais para chegar à escala desejada. Medido em Chromium headless 1280×720, eram necessários 80 eventos de 100 px para ir do mapa inteiro (raio de 12.774 m) até a rua (70 m), com cerca de 6% por evento. Um evento de 4 px, típico de giro lento do mouse no Mac, movia só 0,3%. Além disso, cada evento redesenhava o mapa inteiro (a 0108 mediu 0,17 s no Mac só para o primeiro zoom).

## Decisão

1. **Força do zoom.** Na roda, cada evento aplica o fator `exp(0,004 × px)`; na pinça do trackpad (`ctrlKey`), `exp(0,012 × px)`. Cada evento é limitado a `exp(0,7)` (cerca de 2×). Um evento isolado (mais de 150 ms desde o anterior e sem pinça) move ao menos 12%, porque um giro lento no Mac informa só alguns pixels. Linhas valem 33 px. O zoom continua em torno do cursor.
   - *Por quê:* a sensibilidade passa a depender da quantidade de movimento, e não de um passo fixo; o piso de 12% garante que o giro lento também avance.
2. **Fluidez.** Durante a rolagem, o último desenho completo é esticado e movido uma vez por quadro (`drawPreview`), sem redesenhar. O mapa completo é redesenhado 140 ms após o último evento ou, em rolagem longa, a cada `max(400 ms, 5 × custo do último desenho)`. Os nomes esticam junto e ficam nítidos no redesenho. Arrastar, setas e os botões + e − redesenham antes de agir.
   - *Por quê:* o custo passa a ser pago em poucos desenhos completos, e não em um por evento.
3. **Volta à visão geral.** Ao afastar além da visão geral, o mapa volta à visão geral exatamente no tamanho dela. Antes, o limite fixo de 18 km passava do ponto e saltava de volta. O limite de 18 km fica só como reserva, quando a janela mudou de tamanho.
4. Os botões + e − mantêm o passo de 0,65.

## Alternativas consideradas

- **Só aumentar a constante** — descartada: mantém um redesenho completo por evento, que é o custo que a 0108 já mediu.
- **Animação com inércia própria** — descartada: o trackpad já tem inércia, e o esticamento por quadro já dá a sensação de movimento contínuo.
- **Detectar mouse ou trackpad** — descartada: os navegadores não informam isso de forma confiável. A força é a mesma para os dois, com a pinça tratada à parte pelo `ctrlKey`.

## Impactos e riscos

- Entre um redesenho e outro, as bordas ficam vazias ao afastar e os nomes ficam borrados por instantes.
- Não há pinça por toque no celular: fica fora do escopo e segue com os botões + e −.
- Os botões + e − não mudam, então o passo fixo deles continua o mesmo.
- Sem medição em mouse e trackpad reais: a força precisa ser sentida pelo dono.

## Resultado

- **Medido em Chromium headless 1280×720:**
  - 13 eventos de 100 px do mapa inteiro até a rua e 13 de volta (antes, 80 e 86).
  - Cinco giros lentos de 4 px levam de 12.774 m a 7.010 m (antes, dez levavam a 12.446 m).
  - Tratamento de cada evento em até 0,2 ms.
  - Prévia e desenho final comparados lado a lado, alinhados.
- **Arquivos:** `src/map-wheel.js`, `src/main.js`, `src/local-map.js`; novo `tests/map-wheel.test.js`.
- **Suíte:** 805 testes JS e 17 testes Python passaram; build ok.
- **Ficou de fora:** pinça por toque no celular; validação da força em mouse e trackpad reais (validação do dono pendente).

## Notas posteriores
*(append-only)*
