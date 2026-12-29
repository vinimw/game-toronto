# 0232 · Rota da cidade até as lembranças 26 e 27 na Centre Island

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-28
- **Área:** mapa, mapa-dados
- **Depende de:** 0230 (rotas da ilha e balsa), 0199 e 0216 (planejador), 0226 e 0223 (lembranças 26 e 27)
- **Afeta:** `src/map-navigation.js`, `tools/audit-routes.mjs`, `tests/route-audit.test.js`
- **Specs lidas antes de começar:** 0199, 0216, 0223, 0226, 0230

## Contexto
A 0230 fez as rotas da ilha funcionarem para os lugares da lista (os "arrivals"). As lembranças 26 (Centre Island) e 27 (BeaverTails) não são arrivals: a dica delas aponta para uma posição, sem id. A balsa só era usada quando o id do destino estava na tabela de lugares da ilha, então, da cidade, a rota até elas dava "não disponível" (três pontos de partida da auditoria falharam), e a auditoria ignorava essas dicas por enquanto.

## Decisão
1. O planejador passa a reconhecer um destino da ilha pela posição: há uma trilha da ilha a menos de 40 m dele. Se o id está na tabela, vale a tabela como antes.
2. O nome da ilha no passo "take the ferry to …" vem do cais mais próximo do destino.
3. A auditoria deixa de ignorar as dicas da ilha: `memory:island` e `memory:beavertails` entram como destinos em todas as rotas auditadas.

## Alternativas consideradas
- Marcar as dicas com um id de arrival: obrigaria cada nova lembrança da ilha a repetir isso, e o mapa clicável já traz o destino pela posição.
- Caixa fixa em volta das ilhas: quebra se a orla mudar; a trilha é o que o planejador já sabe.

## Impactos e riscos
- A checagem por posição lê ~900 pontos de trilha por destino: não aparece no tempo de cálculo.
- Um destino na cidade a menos de 40 m de uma trilha da ilha seria tratado como da ilha: as ilhas ficam a mais de 700 m da orla, sem risco.

## Validação
`tests/route-audit.test.js` (da cidade às duas lembranças, via terminal e balsa; da ilha a pé) e a auditoria com as dicas 26 e 27 como destinos. No jogo, em Casa Loma: lista e clique no mapa dão "Walk 74 m to St Clair West station … Buy a ticket and take the ferry to Centre Island. Then walk to …".

## Resultado
Implementada como acima.

## Notas posteriores
*(append-only)*


## Atualização relacionada · 0245
[0245](0245-rota-de-saida-do-high-park.md) acrescenta o trecho de saída do High Park para dicas/objetivos externos, preserva a missão junto ao portal e recalcula sua rota em Toronto após a travessia.


## Nota posterior · 0246
[0246](0246-rota-da-balsa-apos-comprar-ticket.md) faz a rota consultar o ticket atual: sem ticket leva ao balcão; após a compra leva ao portal de embarque correspondente, mesmo sem movimento, preservando o destino da ilha.
