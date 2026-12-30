# 0249 · Confiabilidade do save e do New Game

- Status: implementada
- Área: ui, memorias
- Depende de: 0126 (save local e remoto), 0240 (introdução), 0243 (isolamento), 0244 (New Game)
- Afeta: gravação, troca de jornada entre abas, conflitos e confirmação de backup
- Specs lidas: INDEX, 0126, 0243 e 0244.

## Diagnóstico
Reproduzimos a perda de uma gravação local após falha temporária, a regravação de uma jornada anterior por outra aba e a devolução de gastos e itens removidos por uma mesclagem. O New Game também iniciava a navegação antes de confirmar o backup. A leitura iniciada no bootstrap podia aplicar dados após o prazo de abertura e depois de o jogo começar.

## Decisão
- Memorizar o conteúdo persistido somente depois de o navegador aceitar a escrita. Uma falha mantém a gravação elegível para nova tentativa.
- Vincular cada página à geração local da jornada. Começar, adotar ou resetar muda a geração, e a página antiga deve ser recarregada. O pedido de reset vale para a geração que o confirmou. Saves antigos já existentes continuam legíveis.
- Memorizar a carteira e a mochila da última revisão sincronizada. Se apenas o dispositivo local mudou a economia, enviar sua versão. Se os dois dispositivos mudaram, conservar a carteira e a mochila aceitas na nuvem como um conjunto. O status do ticket acompanha a mochila. Descobertas e conquistas continuam unidas. Um save legado ainda sem base usa a economia da nuvem no primeiro conflito.
- Ao esgotar o prazo de abertura, deixar a consulta tardia terminar sem aplicar dados à partida já iniciada. O próximo ciclo normal trata eventual conflito.
- No New Game com código, salvar a posição atual e aguardar resposta da nuvem. Se falhar, sair sem o backup recente exige nova confirmação. Em sucesso ou confirmação explícita, pausar o autosave e iniciar o reset no documento seguinte.

## Alternativas
Descartamos o maior valor por campo, que revive gastos e consumos, e a soma de saldos, que pode contar a mesma transação mais de uma vez. A carteira e a mochila formam uma unidade quando há mudanças simultâneas. Um histórico transacional completo exigiria alterar os eventos econômicos e o formato remoto.

## Validação
Regressões com armazenamento e nuvem simulados cobrem falha temporária, aba antiga, pedido de reset obsoleto, gasto e consumo remotos, resposta perdida, consulta tardia e confirmação do backup. Chrome com nuvem simulada verifica sucesso e falha do New Game. Nenhum save real foi usado.

## Versão de publicação
A primeira versão desta série é 1.0.0. O Config mostra o número do pacote em inglês, e o lockfile acompanha o manifesto. Cada nova PR destinada à main incrementa o patch uma vez em relação à main, inclusive se outra PR tiver sido integrada primeiro. Mudanças de série dependem de solicitação explícita do dono e começam no patch zero. O CI confere o formato, a consistência e o avanço do número. A aprovação para mudar de série é verificada na revisão.
