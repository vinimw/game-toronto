# 0181 · Tutorial, parte 3: dica ao sair de casa e o objetivo principal

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-26
- **Área:** ui, mapa, memorias
- **Depende de:** 0173 (cartão de dica e estado do tutorial), 0099 (streetcar 512), 0130 (rota do mapa), 0170 (painéis escuros)
- **Afeta:** `src/main.js` (chip do objetivo, Objetivos, rota, link de teste), `src/tutorial/` (dica, estado, interface, objetivo), `tests/tutorial.test.js`
- **Specs lidas antes de começar:** 0173, 0099, 0130, 0118, 0126

## Contexto
Parte 3 de 3 do tutorial do início. Depois da memória da cama, na primeira vez que o jogador sai de casa, ele (o narrador) aparece com a dica 13: brinca que não será sempre simpático, fala do streetcar até a St Clair Station e pede para olhar em volta atrás de mais memórias. A dica cria o objetivo principal "Ride the streetcar to St Clair Station". Dicas futuras, depois de uma memória, vão apontar para uma estação ou lugar próximo do mesmo jeito; quando e com que texto o dono ainda decide, então isso não está aqui.

## Decisão
- **Dica 13** como dado (`LEAVE_HOME_TIP` em `src/tutorial/tips.js`): ele, no topo, texto aprovado do roteiro (em três parágrafos curtos), botão "Got it", sem "Skip tutorial". Aparece 1,2 s depois de a cidade abrir, uma única vez (`progress.tutorial.leftHome`), só para quem está no tutorial (não é replay) e já achou a memória da cama. Quem tem jornada salva sem tutorial nunca a vê. A pose "brincalhão" ainda não existe: usa-se `explain` até ela chegar (basta trocar `pose`).
- **Objetivo principal reutilizável** (`src/tutorial/main-objective.js`, sem DOM): `progress.mainObjective = {id, state}`. `PLACES` lista os lugares (id, nome, texto, destino em metros, raio, mensagem ao chegar); `give(id)` define o objetivo, `current()`, `complete()`, `reached(posição)` e `target()` (o alvo do mapa). Uma dica futura só precisa chamar `give` com um lugar novo de `PLACES` (a dica 13 aponta para ele em `objective`).
- **St Clair Station**: o destino é o centro da plataforma do laço do 512 (`public/data/toronto-streetcar.json`), raio de 45 m. Chegar a pé ou de streetcar conclui o objetivo com um aviso.
- **Chip e Objetivos**: enquanto há objetivo principal, o chip do HUD mostra o texto e a distância e vira botão. Clicar traça a rota no mapa e clicar de novo a esconde; o painel Objectives ganha a seção "Main objective" com "Show route on map" / "Hide route". Tirar a rota (botão do painel de navegação) deixa o jogador livre e o objetivo continua.
- Sem mudança no mapa, no metrô ou nas estações cinzas (parte 2, dicas 9, 10, 12 e 14).
- Link de teste: `?tutorial=leave` abre a casa com a memória da cama achada e sai pela porta, onde a dica espera.

## Alternativas consideradas
- Rota até a parada do streetcar em vez de até a estação: descartado, o objetivo pedido é a St Clair Station e a rota a pé segue a St Clair Ave W, a mesma do streetcar.
- Usar a lista de chegadas (`TORONTO_ARRIVALS`): descartado, ela escolhe o lugar mais perto por conta própria; o objetivo principal é dado por uma dica e fica até ser cumprido.
- Criar o objetivo ao aparecer a dica: descartado, se o jogo fechar com a dica aberta, ela volta e o objetivo nasce ao confirmar.

## Impactos e riscos
- Uma verificação leve por quadro (distância ao destino) só enquanto há objetivo.
- Saves antigos: sem `progress.tutorial` nada muda. Quem está no meio do tutorial com a memória da cama achada vê a dica na próxima saída.
- O destino do laço fica a cerca de 4 km da casa; a rota é calculada pelo mesmo planejador do mapa.

## Resultado
Arquivos: `src/tutorial/main-objective.js`, `tips.js`, `tutorial.js`, `tutorial-ui.js`, `tutorial.css`, `src/main.js`, `tests/tutorial.test.js`. Os testes do tutorial passam.

## Notas posteriores
*(append-only)*

- 0240: [Introdução guiada de Toronto](0240-introducao-guiada-de-toronto.md) adiciona sequência obrigatória somente em jornadas novas, acesso progressivo às memórias/dicas, horários e neve por história e numeração de Toronto separada da casa; saves anteriores permanecem livres. Substitui a orientação inicial à estação e a numeração global do álbum apenas nos pontos descritos na nova spec.
