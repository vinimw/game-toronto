# 0224 · Modo administrador (viagem pelo mapa e desbloqueio de memórias)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-27
- **Área:** ui, controles, memorias
- **Depende de:** 0019 (Config e `settings.js`), 0125 (álbum), 0108 (mapa aberto), 0096 (ruas do overview)
- **Afeta:** `src/settings.js`, `src/memory-album.js`, `src/main.js`, `src/admin-mode.js`
- **Specs lidas antes de começar:** 0019, 0125, 0199, 0204

## Contexto
O dono precisa testar qualquer ponto do mapa e qualquer memória sem refazer o caminho do jogo.

## Decisão
- A opção **Admin mode** só aparece em Config depois de digitar `q1w2e3` em sequência durante o jogo (as teclas não são engolidas; campos de texto são ignorados). O desbloqueio fica salvo (`adminUnlocked`) junto das configurações; o interruptor `admin` começa desligado.
- Com o modo ligado, um clique no mapa aberto pergunta "Travel to <rua>?" e, com o sim, escurece a tela, carrega o entorno e coloca a personagem no ponto livre mais próximo da rua mais próxima (só ruas de carro do overview, nunca calçadas, trilhas ou pontos fora da rua). O clique em marcadores deixa de traçar rota nesse modo (a lista de lugares continua).
- No álbum, o bloco "?" de uma memória existente vira botão; a confirmação "Unlock this memory?" chama `unlockMemory`.
- Revisão: a confirmação não recebia cliques porque `updateOverlay` marca os filhos de `#app` como `inert` com modal ou mapa abertos; `.admin-confirm` fica fora dessa regra. Uma memória já aberta ganha "Lock again (admin)" no painel do álbum (`lockMemory` tira de desbloqueadas, descobertas e datas), também com confirmação.
- Confirmação própria (`createConfirm`), sem `window.confirm`.

## Alternativas consideradas
- Mostrar o modo a todos os jogadores: descartada, o dono pediu o código.
- Código só na sessão: descartada, o dono teria de redigitar a cada visita.
- Colocar na calçada mais próxima: o pedido diz "ruas"; a rua é o ponto de referência e a busca por vaga livre cuida do resto.

## Impactos e riscos
A sequência usa W/E/1/2/3, que o jogo também usa: a personagem anda um pouco ao digitar. Viajar para sector ainda não construído depende de `primeSurroundings`; se não houver vaga livre a personagem não se move e um aviso aparece. Pode haver conflito de arquivos com a PR de rotas e metrô (`main.js`).

## Resultado
Implementada em `src/admin-mode.js`, com testes em `tests/admin-mode.test.js`. Verificado no navegador (servidor de dev): código, interruptor em Config, viagem pelo mapa até a Lennox Street e desbloqueio de memória no álbum. A viagem só aceita ruas dentro da área construída do mapa e roda com `metroBusy` ligado para o streaming não descarregar os setores novos. Celular pendente.

## Notas posteriores
*(append-only)*

- 0238 amplia o modo admin para saldo de teste, horário/pausa, neve manual e multiplicador de velocidade. O código libera o interruptor; só ligá-lo libera esses controles.
