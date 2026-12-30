# 0244 · New game nas configurações com confirmação

- Status: implementada
- Área: ui, memorias, controles
- Depende de: 0243 (jornada nova limpa), 0126 (código e save remoto), 0019 (Config)
- Afeta: Config, confirmação, inicialização e limpeza do progresso local
- Specs lidas: INDEX, 0243, código atual de Config, jornada, bootstrap, autosave e estilos de confirmação.

## Pedido e decisão
O dono pediu um botão New game em Config, que exige confirmação, avisa do risco de perder a partida sem guardar o código, limpa os dados locais da jornada e abre o preenchimento do nome. Disponível também para jogador comum, partida anônima ou offline.

A confirmação mostra o código atual e permite copiá-lo quando disponível. Cancelar mantém a partida. Confirmar registra uma intenção local de uso único e recarrega sem flags antigas; a limpeza ocorre no novo documento antes de criar a jornada, evitando que o autosave da tela antiga regrave o progresso zerado. Remover identidade/código local, progresso atual/legado e personagem; configurações de som/gráficos e acesso ao site permanecem. Não excluir save remoto: quem guardou seu código pode retomá-lo. Avisar também sobre alterações ainda não salvas online. Sem depender de um parâmetro de URL que permita apagar progresso por um link.

Depois da limpeza, a tela pede um nome; o fluxo 0243 segue com apresentação, personagem, casa, saldo zero e novo tutorial/guia. Se o armazenamento não puder registrar a intenção, não navegar nem fingir que iniciou um jogo novo.

## Alternativas
Não usar localStorage.clear (apagaria configurações/acesso e dados alheios), não limpar no meio do loop ativo/autosave, não exigir admin nem apagar o documento remoto. Não deixar o botão Open another journey passar por New game sem confirmação.

## Validação prevista
Cancelar sem alteração, copiar código, confirmação e reinício por nome, limpar progresso/legado/personagem/identidade e preservar preferências; nenhuma exclusão remota; pedido consumido uma vez; falha de armazenamento sem reinício enganoso. Chrome desktop/toque, testes pertinentes e suíte JS, build/Pages. PR para revisão, sem merge.

## Resultado
Botão New game em Config para qualquer jogador. Confirmação própria com Cancel seguro em foco, aviso de perda de acesso sem código, código selecionável/Copy code e ação de reinício destacada. Para partida sem código, aviso explícito de que só existe no navegador. Erro de armazenamento mantém a confirmação sem navegar.

A intenção confirmada usa sessionStorage (com fallback local) e não um link destrutivo. O bootstrap consome o pedido antes de instanciar pageJourney/autosave, remove progresso atual/legado, personagem e identidade local e valida a limpeza. Remove o pedido antes de criar qualquer nova partida; se algo falhar, o bootstrap interrompe em vez de reutilizar dados antigos. Navegação usa replace para não acrescentar a tela antiga ao histórico imediato. Preferências e acesso permanecem; nenhum documento remoto é excluído. O nome é solicitado antes da apresentação normal e do guia 0243.

Validação: 1.294 testes JS passaram; 33 focados em reset/jornadas/seleção passaram. Build/Pages passaram. Chrome com banco simulado e jogador comum: Config, aviso/código/cópia, Cancel sem alterar saldo/coleções, confirmação apagando inclusive chaves legadas, nome novo, apresentação, casa com saldo zero, álbum vazio e tutorial/guia novos; save remoto anterior preservado e nenhuma requisição DELETE. Emulação de toque 390×844: aviso de partida só local, botões de 44 px, sem overflow, Cancel e confirmar abrindo o nome. Falhas de storage e consumo único cobertos em teste. Nenhuma jornada real foi apagada nos testes. PR para revisão antes de merge.

- [0249](0249-auditoria-de-saves.md) aguarda o backup quando há código, exige confirmação adicional em caso de falha e invalida gravações de abas da jornada anterior.
