# 0106 · Economia, memórias e entregas (V16, V17, V18)

- **Status:** implementada (validação do dono pendente)
- **Data:** 2026-12-22
- **Área:** economia, memórias, inventário, interação, mapa, persistência
- **Depende de:** 0043, 0074, 0075, 0076, 0077, 0083, 0088, 0103 (mochila da personagem feminina)
- **Afeta:** 0074/0075/0076 (ticket da balsa passa a custar $2), 0077 (TTC segue gratuito), save em `localStorage` (versão 2 → 3), HUD e mapa local
- **Specs lidas antes de começar:** 0043, 0074, 0075, 0076, 0077, 0083, 0088

## Contexto
As issues #51 (V16), #52 (V17) e #53 (V18) pedem carteira, inventário de 30 espaços e compras (V16), memórias e conquistas dirigidas por dados (V17) e cardápios, lojas e entregas (V18).

## Decisão
As três tarefas entram numa única PR porque formam uma cadeia de dependência: V17 consome os eventos de compra de V16, e V18 usa carteira, inventário e memórias das duas. Nenhuma exige regenerar dados do mapa, então não há conflito esperado com a PR 95 (spec 0097).

**Regras aprovadas (CAD, dólares inteiros).** Carteira inicial de $10, concedida uma única vez (save sem carteira migra para $10). Café, Iced Coffee, Iced Americano e Matcha: $3, consumo imediato, velocidade 2× por 300 s, contagem regressiva no HUD, nova compra renova em vez de empilhar. Refrigerante $4, cerveja $4, balsa $2, refeição $10, recompensa de entrega $10. TTC é gratuito.

**Contratos.**
- *Carteira e inventário:* `src/economy.js` é uma fábrica pura sobre `gameState`. O inventário continua uma lista plana de ids; os espaços são calculados como pilhas (máximo 30). Ids legados desconhecidos ocupam um espaço por unidade e nunca são descartados.
- *Transação:* `purchase({eventId, locationId, productId})` valida saldo, capacidade e a recusa "já tem ticket de balsa", é idempotente por `eventId` (recibos, limite 200) e atômica (snapshot e rollback). Emite eventos tipados `purchase` e, para consumíveis, `consume` encadeado.
- *Efeitos (regras do dono, 2026-12-22):* toda bebida (cafés, matcha, refrigerante e cerveja) dá o mesmo `drink-boost`: 2× andando e correndo por 5 min. Refeição dá `meal-boost`: 2× por 10 min. Não acumulam entre si: repetir bebida (ou refeição) só renova a contagem. Bebida e refeição juntas multiplicam para 3×, só enquanto as duas estão ativas; quando uma termina, resta 2× pelo tempo da outra (`MAX_SPEED_FACTOR=3`). Guardados como expiração em ms (`progress.effects`). O multiplicador de debug, quando maior que 1, decide sozinho e não acumula com o bônus. A cerveja deixou de reduzir a corrida.
- *Memórias e conquistas (V17):* conteúdo real fica para uma próxima etapa (decisão do dono); nesta PR só a infraestrutura e fixtures. `src/progression.js`, gatilhos declarativos (chegada, interação, compra com estabelecimento E produto exatos, item, memória pré-requisito), desbloqueio único, persistência em `achievements`, álbum e tela de conquistas. Só fixtures sintéticas (`?demo-fixtures=1`); conteúdo real é do dono.
- *Lojas (V18):* `src/shops.js`; Second Cup com 4 bebidas a $3 (aprovado). Vínculos de bar e restaurante são PROVISÓRIOS (Kushi, Yakitori Izakaya, Street Grill Bar) e precisam ser trocados pelo dono.
- *Entregas (V18):* `src/delivery-jobs.js`, `src/job-points.js`; ~30 pontos, 10 doadores fixos com marcador "?" no mapa e em 3D, rota a pé ≤ 1 km (tabela gerada por `tools/build-job-routes.mjs` sobre a rede de calçadas, com `--check`), um trabalho ativo, +$10 uma única vez (id `${job}:reward`), cancelamento com confirmação pelo menu Objectives (tecla O), persistência e recuperação.
- *Mochila (personagem feminina):* a mochila da spec 0103-mochila fica guardada fora de missões. A mochila segue a posse da encomenda: ao pegar o item da entrega (aceitar) ela é vestida com a animação existente (`wearBackpack`); quando o item deixa a mochila (entrega ou cancelamento), é retirada (`removeBackpack`). O primeiro estado de cada cena é instantâneo (`setBackpackWorn`), então recarregar com a encomenda na mochila mantém a mochila nas costas. A animação de entrega não é cancelada por movimento: `wearBackpack({whileMoving:true})` / `removeBackpack({whileMoving:true})` iniciam e terminam o gesto com ela andando (os braços já são uma sobreposição de IK por cima da locomoção; só sentar, cumprimentar ou outro gesto bloqueiam). As ações do menu Config continuam cancelando ao andar (spec 0103-mochila). Se o gesto for interrompido (queda de quadros, teletransporte) a mochila assume na hora o estado correto: nunca fica sem a mochila enquanto leva a encomenda, nem com ela depois de entregar.
- *Interação:* aura dourada (disco e coluna aditivos) para ações contextuais; azul segue reservado a portais. Prioridade em `interact()`: bonde, metrô, balsa, mundo (lojas e entregas), portal, memória; trava de 400 ms contra ativação dupla.

## Alternativas consideradas
- Uma PR por tarefa — descartada: V17 e V18 não são testáveis sem os eventos e a carteira de V16.
- Inventário por slots persistidos — descartado: quebraria o save plano; pilhas calculadas preservam compatibilidade.
- Distância de rota em linha reta — descartada: a regra pede percurso a pé real.

## Impactos e riscos
- Save versão 3 (`wallet`, `achievements`, `progress.economy/effects/jobs/seenEvents`); migração testada.
- Distrito de High Park, Islands e orla não têm pontos de entrega; não foram medidos FPS, p95 nem draw calls (renderização por software, ~1 FPS no ambiente). Marcadores usam geometria e material compartilhados.
- Textos do jogo em inglês (`tests/english-only.test.js`).

## Resultado
`node --test tests/*.test.js`: 607 testes passam (46 novos em economy, progression e delivery-jobs); build de Pages verificado. Navegador (Playwright): início com $10 e doador no spawn; aceitar, rota e cancelar entrega; grade de 30 espaços; menu da Second Cup, compra, efeito 2× e desbloqueios; balsa a $2 em viewport móvel com recusa de ticket duplicado. Não rodados: `npm run check:importer`.

**Validação do dono (pendente):** textos de memórias e conquistas reais (adiados); vínculos reais de bar e restaurante; pontos de entrega; desempenho em celular.

## Notas posteriores
*(append-only)*

- A [spec 0107](0107-mochila-do-personagem-masculino.md) estende o vínculo encomenda/mochila ao homem e mantém a conclusão dos gestos em movimento também nas ações do menu; `whileMoving` continua permitindo iniciar o gesto de entrega sem parar.
- A [spec 0118](0118-interior-do-apartamento-parkwood-v20.md) adiciona três produtos de entrega ($10), `prepare` (efeito sem compra) e troca o descritor planejado `home-object` por cafeteira, fogão e Uber Eats.
- 2026-12-23 · [0127](0127-quadra-da-kream-na-yonge.md): loja `kream` com o produto único `ddujjonku` ($18, definido pelo dono) e o descritor `kream-ddujjonku` para a memória futura.
- 2026-12-23 · [0125](0125-album-de-memorias.md): o álbum deixou de ser lista e passou a ter blocos numerados, com data da descoberta e conquistas em aba própria.
- [0126](0126-salvar-e-continuar-em-outro-aparelho.md): o save viaja entre aparelhos, e dois saves divergentes são juntados.
- 2026-12-24 · [0142](0142-memoria-do-second-cup.md): o iced coffee passou a ser o último do cardápio do Second Cup e abre a memória 07.
