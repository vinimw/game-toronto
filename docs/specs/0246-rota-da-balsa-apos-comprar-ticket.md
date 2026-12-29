# 0246 · Rota da balsa acompanha o ticket

- Status: implementada
- Área: ui, memorias, controles
- Depende de: 0075 (ticket de ida e volta), 0216 (planejador/worker), 0230/0232 (rotas das ilhas), 0245 (continuação após High Park)
- Afeta: destino intermediário da balsa, atualização sem movimento e retomada de save
- Specs lidas: INDEX, README, 0075, 0216, 0230, 0232 e 0245.

## Decisão e motivo
O planejador ignorava o ticket e sempre indicava compra no terminal. Enviar o status atual em cada plano. Sem ticket, encaminhar ao balcão existente; com ticket válido, ao portal de embarque da ilha correspondente, com instrução de embarcar. Usar os pontos do registro da balsa compartilhado com a cena. Ao mudar o status, invalidar o cálculo antigo e recalcular mesmo parada, preservando a dica/destino final. A rota local na ilha e a volta continuam com as regras existentes.

## Alternativas
Não cobrar novamente, não teleportar nem concluir a dica na compra. Não inventar coordenadas ou unir o continente e a ilha por linha reta. Manter o destino original e derivar somente o próximo trecho do estado atual.

## Validação
Regressões de planejador e worker; caminhos reais até balcão e portal; compra parada e retomada com ticket em navegador usando cópia isolada do save e requests ao emulador interceptados. Suíte JS, build e Pages.

## Resultado
Implementada no planejador, worker e atualização da navegação. Os pontos de balcão/portões vêm do registro da cena e são compartilhados com a auditoria. Os 1.300 testes JS passaram; as três regressões da balsa também passaram após ampliar a verificação de troca de status no mesmo worker. Build e Pages passaram. Chrome: compra real por $2 sem movimentação atualizou a rota; recarregar manteve o trecho de embarque; junto ao portal correto a dica permaneceu e o menu ofereceu embarque para Centre Island. Usada cópia isolada do save com requests ao emulador interceptados; a jornada original não foi alterada.
