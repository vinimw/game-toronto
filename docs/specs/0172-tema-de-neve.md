# 0172 · Tema de neve

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** render, ui, performance
- **Depende de:** 0162 (ciclo de dia e noite), 0019 (Config e configurações), 0148/0149 (iPhone: pouca memória)
- **Afeta:** `src/snow-theme.js` (novo), `src/snow.js` (novo), `src/day-night.js` (céu nublado), `src/settings.js` (opção Snow), `src/main.js`
- **Specs lidas antes de começar:** README, INDEX, 0153/0162, 0019

## Contexto
O dono pediu neve no mapa inteiro, em volta da personagem. Depois esclareceu: a neve é um **tema**, que pode existir ou não por um período, e sem ele a cidade fica como é hoje. O que liga e desliga o tema (provavelmente as lembranças encontradas) ainda será decidido por ele.

## Decisão
1. **Tema ligável** (`src/snow-theme.js`): `snowTheme.amount` vai de 0 a 1 com fade de 3 s (nunca num estalo). Quem decide é `wantsSnow`: o link de teste `?snow=1` / `?snow=0` vence, depois `SNOW_RULE` (função `(estado) => true | false | null`, hoje `null`: é o único lugar onde a regra das lembranças será escrita) e por fim a opção **Snow** do Config (desligada por padrão, guardada com as outras opções; vale na hora, sem recarregar, porque `snowWanted()` é lida a cada quadro e a neve entra com fade).
2. **Cobertura de neve** (`src/snow.js`): um gancho em `Material.prototype` (`onBeforeCompile` e `customProgramCacheKey`) acrescenta, no fim do shader de todo material com luz (Lambert, Standard, Phong, opaco), um tint branco-azulado onde a superfície olha para cima, multiplicado por um uniforme único. Pixels escuros (asfalto) guardam mais da própria cor, então rua parece lama e gramado, telhado e copa de árvore parecem neve. Vale para qualquer região e setor em streaming sem mexer nos construtores; a luz do dia e da noite continua agindo por cima. Com o uniforme em 0 os pixels são exatamente os de antes.
3. **Neve caindo:** um único `Points` (1300 flocos; 650 em iPhone/Android) animado no vertex shader, centrado na câmera; só a posição do centro muda na CPU. Mais pálido à noite (usa `night.amount`).
4. **Céu:** com a neve o céu vira um cinza-claro nublado e o sol enfraquece (`overcast()` em `src/day-night.js`); a noite continua escura. Em 0 não faz nada.
5. **Onde não vale:** dentro de casa (cobertura e flocos saem). Personagem com malha de pele (`SkinnedMesh`) não recebe neve (`userData.noSnow`). High Park tem céu e luz próprios: recebe o chão branco e os flocos, mas não o céu nublado.

## Alternativas consideradas
- Textura de neve ou camada de malha sobre o terreno: dobra a geometria e não cobre telhados nem árvores.
- Recompilar os materiais ao ligar o tema (`needsUpdate`): trava no celular; o uniforme sempre presente custa uma `smoothstep` por pixel.
- Neve derretendo para primavera: descartado, o tema só liga/desliga.
- Regra de lembranças agora: o dono ainda não decidiu; fica o gancho `SNOW_RULE`.

## Impactos e riscos
- Mexe no `Material.prototype`: cobre tudo, mas é global. Materiais com `onBeforeCompile` próprio continuam funcionando (a regra deles roda primeiro; testado).
- Custo: uma `smoothstep` e um `mix` por pixel nos materiais com luz, um `Points` de ~1000 vértices. **Medir FPS em um iPhone real antes de aceitar.**
- Padrão desligado (decisão do dono depois do teste): a cidade continua como era até o jogador ligar **Snow** no Config (ou usar `?snow=1`).

## Resultado
Implementada. Testes em `tests/snow-theme.test.js` (link, prioridade link/regra/opção, fade, opção padrão, cobertura só em material com luz, hook e chave de cache preservados, flocos fora de casa). Capturas no navegador no Spring Garden Ave: `?snow=1` mostra chão e copas brancos sem branquear a personagem; `?snow=0` é idêntico à cidade de antes. Teste: `?spawn=memory-mujae&hour=14&hold&snow=1` (e `snow=0`).

## Notas posteriores
*(append-only)*

**Revisão 1 (2026-12-26): rua transparente e árvores sem neve.** O dono viu a St. Clair West com a rua transparente (o túnel do streetcar aparecia) e a neve quase sem flocos. Causa: o gancho da neve em `Material.prototype` devolve um `onBeforeCompile` que já inclui a cobertura, e vários módulos guardam esse gancho e o repõem embrulhado (`cutOpening` em `src/streetcar-tunnel.js`, `src/facade-shader.js`, `src/park-surface-finish.js`, `src/entrance-dressing.js`). A cobertura rodava duas vezes e declarava `uniform float uSnowCover` duas vezes: o shader não compilava e a malha sumia (rua, canteiros e gramados abertos sobre as rampas, fachadas, parque). Correção: `addSnowCover` é idempotente e a chave de cache só leva o sufixo uma vez (teste novo). Também: folhas em cartão (alpha test) ganham geada pela direção do céu (`snow-leaves`), as árvores distantes (duas imagens cruzadas) ganham copa branca (`snow-crown`), e a neve caindo ficou 3× mais densa (caixa menor, 3600 flocos; 1800 no celular) e maiores. Partes subterrâneas (rampa e túnel do streetcar) continuam sem neve de propósito. Verificação: em St. Clair West e em Chinatown (Spadina/Dundas) nenhum programa de shader com erro e nenhum material com luz sem a cobertura; High Park não foi aberto no navegador.

**Revisão 2 (2026-12-26): revisão total.** O limite de inclinação da cobertura passou de 0,55–0,9 para 0,3–0,8, então copas cônicas, telhados inclinados e taludes também ficam brancos em cima (parede reta continua sem neve). Regiões abertas no jogo com neve ligada, com varredura de todos os programas de shader (nenhum com erro, nenhum material com luz sem a cobertura): St. Clair West (rampa do streetcar), Chinatown (Spadina/Dundas), High Park, Woodbine Beach, CNE (BMO Field), aeroporto Billy Bishop (drop-off), Universidade de Toronto (University College), Riverdale Park (17:30, pôr do sol), centro leste (Yonge/Queen) e uma rua do centro perto da Union Station (o prédio da estação em si não foi enquadrado). Não abertos: interior das estações de metrô, interior de casa com neve ligada (o jogo tira a neve dentro de casa por código, coberto por teste, mas não foi visto) e a Union Station de perto.

**Revisão 3 (2026-12-26): padrão sem neve.** O dono aprovou a neve e pediu que ela comece desligada e possa ser ligada. `FLAGS.snow.default` e o padrão de `wantsSnow` passaram a `false`; a nota da opção diz que vale na hora, sem recarregar.

- 0238 restringe preferência e links de neve manuais ao admin ativo; SNOW_RULE automático permanece separado.

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.
