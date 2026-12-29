# 0194 · A dica paga tem rota própria: botão "Show route on map" mesmo com outro objetivo principal

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** objetivos, mapa, dicas
- **Depende de:** 0188 (dicas pagas, depois dobrada na 0183 e mesclada pela PR 182), 0183 (missão da Kream, um objetivo por vez), 0181 (objetivo principal e rota pelo chip)
- **Afeta:** 0188 e 0183 (a dica deixa de ocupar o objetivo principal), `src/main.js` (painel Objectives, chip, rota)
- **Specs lidas antes de começar:** 0181, 0183, 0188

## Contexto
O dono mandou uma foto do painel Objectives com três cartões: o objetivo principal do bonde (com "Show route on map"), "Delivery job" (sem entrega) e "Hint mission" da dica do Second Cup, que só tinha "Give up hint (no refund)", sem botão de rota. Ao acionar uma dica ele precisa de um botão ali para traçar a rota até o lugar.

## Decisão
1. **Hipótese confirmada, com um detalhe a mais.** A dica ocupava o **único** espaço do objetivo principal (`progress.mainObjective`, id `hint:…`) e só o cartão dela tinha o botão quando ela era o objetivo principal. Com outro objetivo no lugar (o do bonde vem da dica de sair de casa, `onLeaveTip`, e **sobrescreve** a dica; comprar a dica depois também sobrescrevia o do bonde), o cartão ficava sem rota e uma das duas coisas se perdia em silêncio.
2. **A dica ganha uma rota própria, calculada da dica salva** (`progress.hints`, que já sobrevive ao recarregar), sem escrever no objetivo principal: `hintTarget()` (a dica ativa: o lugar de `hint-list.js`; a fase de trabalho: o ponto de entrega mais próximo), `toggleHintRoute()`, `dropHintRoute()`. Os dois objetivos coexistem; cada cartão tem seu botão.
3. **Painel:** o cartão "Hint mission" **sempre** tem "Show route on map" (vira "Hide route" com a rota ligada). Tocar traça a rota da dica no mapa grande, no minimapa e no chip do topo (que passa a dizer "Find the memory: …" enquanto a rota da dica está ligada; tocar no chip esconde a rota). A rota do outro objetivo é **trocada**, mas o objetivo principal continua listado e se traça de novo com o botão dele ("Hide route" só aparece nele quando a rota dele é a ligada).
4. **O que fazia a dica perder a rota** (corrigido): (a) outro objetivo principal dado depois da compra (dica do bonde) a sobrescrevia; (b) comprar a dica sobrescrevia o objetivo do bonde; (c) após recarregar a página a rota não voltava (o objetivo era salvo, a rota não); agora, ao carregar, a rota de uma dica ativa volta **uma vez** quando a cidade está pronta e nenhuma outra rota está ligada; (d) desistir da dica ou achar a memória derrubava qualquer rota de objetivo, agora só a da dica; (e) saves antigos com a dica como objetivo principal (`hint:…`) são limpos ao carregar (a dica em si fica).
5. **Chegada:** perto do lugar (raio da dica) aparece o aviso "You are close…" e a rota some; a dica continua até a memória ser achada ou a pessoa desistir.
6. **Kream e as outras missões:** a missão da Kream continua usando o objetivo principal (uma por vez com as dicas: pedir dica durante a Kream continua respondido "terminar primeiro"). A rota da dica não toca nela. Missões secundárias que não usam o objetivo principal (pin de trabalho da 0183) já tinham rota própria e não mudam.
7. **Link de teste (só em desenvolvimento):** `?hint=second-cup&objective=streetcar` começa com a dica ativa e o objetivo do bonde ao mesmo tempo (`?hint=<id da memória>`, `?objective=streetcar`), sem limpar o armazenamento do navegador.

## Alternativas consideradas
- Dois objetivos principais salvos (lista): maior mudança em `main-objective.js`, chip e tutorial; a dica já é salva em outro lugar, então basta derivar a rota dela.
- Só mostrar o botão e trocar o objetivo principal pelo da dica ao tocar: apagaria o do bonde, que o dono quer manter listado.
- Não sobrescrever o objetivo da dica no `onLeaveTip` (descartar o do bonde): o bonde é do tutorial e some sem aviso.

## Impactos e riscos
- A dica deixa de aparecer como "Main objective" (nunca apareceu duas vezes, regra da 0183 mantida). O chip mostra o texto da dica só enquanto a rota dela está ligada.
- Saves com a dica antiga como objetivo principal perdem esse registro; a dica salva continua e a rota volta ao carregar.
- A tela de caminhada longa (St Clair, a pé a mais de 4 km) já dizia "rota não disponível" sem ser desta spec.

## Validação
`tests/hint-route.test.js` (estado da dica + objetivo do bonde juntos e depois de recarregar, botão sempre presente, "Hide route" só no cartão certo, a rota da dica troca a outra sem tocar no objetivo principal, chegada, chip, saves antigos, link de teste) e os testes de dicas/Kream/english-only. No navegador com o link de teste: os dois cartões têm botão; "Hide route" na dica esconde a rota; "Show route on map" no principal e depois na dica troca a rota (chip e painel acompanham); a rota da dica volta ao recarregar.

## Resultado
Implementada como acima.

## Notas posteriores
*(append-only)*


## Atualização relacionada · 0245
[0245](0245-rota-de-saida-do-high-park.md) acrescenta o trecho de saída do High Park para dicas/objetivos externos, preserva a missão junto ao portal e recalcula sua rota em Toronto após a travessia.
