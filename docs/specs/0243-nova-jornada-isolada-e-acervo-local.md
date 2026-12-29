# 0243 · Nova jornada isolada e acervo local completo

- Status: implementada
- Área: memorias, ui, processo
- Depende de: 0126 (jornadas/sincronização), 0145 (acervo privado), 0240 (introdução nova), 0065/0072 (escolha de personagem)
- Afeta: início/retomada de jornadas, separação por código, tutorial e carregamento de textos locais
- Specs lidas: INDEX, 0126, 0240 e código de jornada, seleção, acervo e documentação das lembranças.

## Diagnóstico e pedido
O save local indicado pelo dono já continha a biblioteca coletada, mas o servidor 5174 fornecia só 20 registros de textos, sem `reference-library`. A carta caía no conteúdo de reserva "A locked memory". O dono também determinou que iniciar um jogo novo nunca herde um save antigo do navegador.

## Decisões
Start journey com um nome cria estado limpo, remove a escolha antiga de personagem para exibir apresentação/seleção e inscreve o novo jogo no tutorial/guia. Preferências de áudio/gráficos ficam separadas. Uma jornada nomeada anterior é sincronizada sob seu próprio código antes da troca; falha de sincronização não apaga a jornada. Código explícito continua a jornada escolhida, sem mesclar progresso anônimo de outra partida. Reabrir a mesma jornada e sincronizar dois dispositivos dela mantém o comportamento existente. Um marcador local de início novo identifica o fluxo mesmo se um estado vazio for normalizado antes do tutorial.

Acervo: preencher entradas ausentes do cache privado local com os arquivos aprovados já disponíveis, preservando textos personalizados e arquivos existentes. O atual save do dono não é apagado nem reescrito. Melhorar a rotina de atualização local para não conservar silenciosamente um catálogo incompleto e não apresentar ausência de conteúdo como bloqueio de progresso. Chaves e proteção dos arquivos permanecem no fluxo normal existente; nenhum dado privado entra no git.

## Alternativas
Não zerar saves existentes ao abrir a página; só o início explícito de nova jornada limpa o estado. Não misturar dois códigos. Não inventar texto nem desbloquear cartas por admin para disfarçar arquivo ausente. Não sobrescrever o acervo personalizado inteiro.

## Validação prevista
Nova jornada com save anônimo/nomeado/estado live/legado: sem memórias, saldo, inventário, tutorial ou localização herdados; apresentação e guia desde o início. Retomada por código exata e sincronização do mesmo código preservadas. Cache de textos parcial atualizado sem sobrescrever entradas; arquivos privados ausentes restaurados. Biblioteca já coletada abre com seu conteúdo no servidor local. Testes relevantes, suíte JS, build/Pages e navegador, sem alterar o save informado.

## Resultado
Nova jornada sempre limpa progresso, inventário, carteira anterior, localização, tutorial e escolha da personagem, inclusive com estado live anexado. A marca fresh persiste até entrar no tutorial em casa. Troca explícita de jornada prevalece sobre links de teste, remove suas flags e volta ao fluxo normal; depois do tutorial inicial o saldo é zero. Retomada por código não mescla progresso de outra partida; merge continua apenas na sincronização de dispositivos da mesma jornada. A UI explica a diferença entre começar e continuar.

Desenvolvimento completa catálogos parciais e imagens faltantes usando a chave local e o fluxo de abertura já existente. O comando unlock mescla apenas IDs ausentes. Conteúdo indisponível em desenvolvimento tem mensagem distinta de memória não coletada, sem alterar a proteção publicada. Nenhum texto privado, imagem ou chave foi adicionado ao git.

Reparo local autorizado na porta 5174: 10 entradas de texto e 94 arquivos ausentes restaurados a partir do acervo aprovado; 20 entradas locais preservadas e cópia privada do catálogo anterior mantida. Uma cópia isolada da jornada informada abriu a biblioteca com texto e imagem; todas as gravações de banco foram bloqueadas nesse teste. O save original não foi reescrito.

Validação: 1.290 testes JS passaram, 44 focados em jornadas/conteúdo/guia/seleção passaram, build e Pages passaram. Chrome com banco simulado: navegador contendo álbum antigo, carteira 999, inventário, personagem e flags antigas mostrou a apresentação e depois casa, carteira zero, álbum vazio, tutorial passo zero e guia pending; reload da mesma jornada preservou nova coleta. Servidor isolado com catálogo antigo de 20 IDs e sem imagens serviu os 30 IDs aprovados e a imagem da biblioteca, preservando todas as entradas locais. PR e link para revisar a regra nova antes do merge.


## Notas posteriores
- 0244: [New game nas configurações](0244-new-game-nas-configuracoes.md) acrescenta New game em Config com aviso e confirmação: remove o vínculo local antes do nome e mantém o save remoto; o pedido é consumido no novo documento, sem corrida com o autosave antigo.
