# 0162 · Ciclo de dia e noite

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** render, ui, performance
- **Depende de:** 0122 (céu da cidade), 0114/0116 (pôr do sol do Riverdale), 0126 (save e continuar em outro aparelho), 0148/0149 (iPhone: pouca memória)
- **Afeta:** `src/game-clock.js` (novo), `src/day-night.js` (novo), `src/night-lighting.js` (novo), `src/city-sky.js`, `src/sunset.js`, `src/world.js`, `src/facade-shader.js`, `src/toronto-buildings.js`, `src/toronto-batch.js`, `src/toronto-street-art.js`, `src/city-streets.js`, `src/main.js`, `src/journey/autosave.js`, `src/journey/journey.js`; o relógio da tela nova (spec 0160) lê `gameClock.read()`
- **Specs lidas antes de começar:** README, INDEX, 0114, 0122, 0126, 0152

## Contexto
O jogo ficava sempre à tarde. O dono pediu horário na tela e, principalmente, noite: o tempo passa e anoitece, um pouco rápido, com a noite mais curta que o dia.

## Decisão
1. **Relógio único** (`src/game-clock.js`, `gameClock`): `read()` devolve `{hours, minutes, period, date}` (períodos Morning, Afternoon, Evening, Night; a data avança à meia-noite). Um dia do jogo leva **24 min reais: 16 de dia (07:00–19:00) e 8 de noite**, então a noite passa duas vezes mais rápido. O ritmo está em `CLOCK_PACE` (um lugar só). Começa ao meio-dia de 23 de dezembro. Não corre na tela de carregamento nem com o mundo pausado (viagem de despedida).
2. **Luz pelo relógio** (`src/day-night.js`): quadros-chave por hora mudam, aos poucos, as cores do domo do céu, a névoa, o sol (a lua depois do pôr do sol), a luz hemisférica e a direção da sombra. Meio-dia é exatamente a luz de antes. O céu ganha estrelas e lua. Só cores e uniformes de luzes que já existiam: **nenhuma luz nova em tempo real**.
3. **Cidade acesa** (`src/night-lighting.js`): um uniforme `night.amount` acende, só à noite, metade das janelas (prédios de tijolo, torres, condomínios, vidro, pré-moldado), as vitrines das lojas (84%), as placas, os postes de rua (cabeça mais forte e um halo aditivo, um `Points` por setor) e os semáforos. As janelas vêm das próprias texturas (pixels de vidro azulados) e cada janela liga ou não por hash da célula.
4. **Riverdale:** o pôr do sol pintado continua valendo de dia e na hora dourada e some quando o céu escurece (`sunsetWeight`); sua luz base agora é a do relógio.
5. **Save em outro aparelho:** a hora do jogo faz parte da jornada (`progress.clock = {day, hour}`), gravada a cada autosave. Quem continua em outro aparelho retoma na hora do jogo salva, não na hora do relógio real nem a do aparelho. Ela não força envio à nuvem sozinha (fica fora da impressão digital): vai junto com o próximo progresso.
6. **Config:** um slider "Time of day" (passos de 15 min) e a opção "Stop the clock" mudam a hora do jogo na hora, sem mudar a data.
7. **Teste:** `?hour=21:30` começa naquela hora (`21`, `21:30`, `21.5`); com `&hold` o relógio para ali.

## Alternativas consideradas
- Luzes de ponto reais nos postes: pesadas demais para o iPhone (PRs 154 e 155); trocadas por emissivo e halos.
- Hora real do aparelho: quem joga no celular e no computador veria horas diferentes; descartado.
- Noite igual ao dia em tempo real: a noite cansa; o dono pediu mais curta.

## Impactos e riscos
- Só a cidade (corredor) e Woodbine seguem o relógio; High Park e os interiores ficam como estavam (ver Resultado).
- Custo: uma cor/uniforme por quadro, um `Points` por setor, nenhuma luz nem passada extra. Medir FPS no iPhone antes de aceitar.
- A cache dos shaders mudou (`facade-v3`).
- Luz da lua e sombras seguem as do sol com intensidade baixa; a sombra da personagem à noite é nítida.

## Resultado
Implementada. Verificação: testes de `tests/game-clock.test.js` (ritmo 16+8, períodos, save, hora de teste, posição do sol), capturas no navegador de dia, pôr do sol, crepúsculo e noite (Second Cup e Spadina/Dundas). Fora desta spec: High Park (céu e luz próprios), interior da casa, faróis dos carros, iluminação da água, calçada iluminada sob os postes.

## Notas posteriores
*(append-only)*

- 2026-12-28: 0234 usa o relógio existente para a janela de interação da memória 28 (19:30–05:00), sem modificar o ciclo, a iluminação ou a persistência.

- 0238 restringe os controles manuais de horário/pausa e links hour/hold ao admin ativo; ao sair, o relógio retoma sem mudar hora/data.

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.
