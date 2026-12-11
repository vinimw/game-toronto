# 0038 · Ciclo ocioso de acenar, sentar e levantar

- **Status:** implementada
- **Data:** 2026-12-10
- **Área:** personagem, controles, UI
- **Depende de:** 0007, 0020, 0035 e 0037
- **Afeta:** botão Sentar e Levantar, seleção de ação no tempo de ociosidade e retomada do controle
- **Specs consultadas:** 0007, 0020, 0035 e 0037

## Decisão

Retirar o botão de sentar do HUD. Após cinco segundos de ociosidade, acenar como antes. Usar a pausa já existente de quinze segundos entre as próximas ações. A sequência é acenar, sentar e levantar, e depois volta ao aceno. Cada espera começa quando a ação anterior termina, inclusive a preparação de uma pose de terreno.

Reusar o mesmo aceno e o clipe reversível já aprovados. Qualquer interação reinicia a sequência. Se ela já começou a sentar, a mesma animação a leva de volta à pose em pé antes de retomar o deslocamento. O novo aceno aguarda que ela esteja em pé e que se passem os cinco segundos previstos.

## Alternativa considerada

Temporizadores separados para sentar e levantar poderiam sobrepor ações ou começar a contar enquanto a personagem ainda estivesse preparando o apoio. Um único ciclo espera que o estado visual da ação confirme sua conclusão.

## Validação

Os testes cobrem a ordem das ações, as pausas, a espera pela pose real no término da ação e a interrupção por atividade. O parâmetro de revisão em desenvolvimento continua permitindo encurtar as pausas para validar as transições.

## Notas posteriores
*(append-only)*

- 2026-12-10 · A [spec 0039](0039-intervalos-de-cinco-segundos-no-ciclo-ocioso.md) passa a usar cinco segundos também entre as ações.

- 2026-12-11 · [0063](0063-rig-completo-da-personagem.md) — O rig adicional conserva os pesos do apoio de chão durante o ciclo ocioso.

- [0051 · Gesto de sono](0051-gesto-de-sono.md). O gesto Sono tem acionamento manual e ocupa o intervalo de repouso enquanto estiver ativo.
