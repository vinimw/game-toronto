# 0240 · Introdução obrigatória de Toronto para jornadas novas

- Status: implementada
- Área: memorias, ui, controles, render, mapa-dados
- Depende de: 0182/0180/0181 (tutorial/casa/objetivos), 0183 (dicas e compras), 0162 (relógio), 0172 (neve), 0125 (álbum), 0236/0238/0239
- Afeta: elegibilidade de memórias, marcadores, compras/progressão, objetivos/rotas, guia, neve/horários, álbum/ordem e saves
- Specs lidas: INDEX, README e código atual de tutorial, dicas, objetivos, álbum, progressão, relógio, marcadores, compras e merge de jornadas; 0182, 0180, 0183, 0162, 0172, 0238 e 0239.

## Decisões confirmadas pelo dono
Somente jornadas novas participam; saves existentes ficam livres, sem resetar coleções. Casa separada no álbum; Toronto começa com EC 1 → biblioteca da Yonge 2 → Street Grill 3 → MUJAE 4 → The Parker 5. IDs/nomes dos arquivos das artes aprovadas e datas de coleta permanecem estáveis; nova numeração da coleção é separada da numeração de origem das artes. Demais memórias de Toronto seguem a ordem relativa original após essas cinco.

## Fluxo
Ao sair da casa, iniciar neve e oferecer rota para EC com o personagem. Recusar não impede caminhar; sem o destino atual ativo, repetir convite a cada 10 s. Cada etapa é objetivo persistente e pode ser roteada em Objetivos; chegar ao local não conclui o objetivo, só coletar/fechar a memória. Só a memória EC fica disponível inicialmente; próximas da sequência ficam disponíveis ao aceitar suas rotas. Memórias já coletadas podem ser relidas. Outras memórias não abrem nem exibem sinais no chão; compras/trabalhos/cafés/restaurantes continuam aplicando pagamento e efeitos sem liberar cartas fora da etapa. Admin mantém ferramentas de revisão existentes, mas o modo não libera automaticamente memórias fora da etapa durante a introdução (correção da revisão Churchill Park).

Após fechar EC: parabéns, OK e convite à biblioteca. Após biblioteca: 19:30 e convite ao jantar no Street Grill. No menu do Street Grill, antes da carta: crédito único de $10 com som já existente, explicação e recomendação de Matcha Beer ($8); repetir recomendação nas visitas ao menu, nunca o crédito. Após Street Grill: 21:30 e convite ao MUJAE. Após MUJAE: 01:00 e convite ao The Parker. Após Parker: neve desliga, 10:00, parabéns, dicas disponíveis e mensagem sobre encontrar as demais memórias para o final.

Dicas pagas ficam indisponíveis até concluir a introdução; a demonstração sem cobrança do tutorial em casa permanece praticável. Reutilizar diálogos de personagem e rotas existentes. Avanço só ao sair do cartão, não ao trocar idioma. Estado, convites pendentes, crédito e transições de horário devem ser idempotentes e sobreviver a reload/importação. Horários mudam por evento de história, sem pausar o relógio.

## Alternativas
Não reiniciar saves existentes nem marcar todas as memórias como coletadas ao terminar. Não usar só CSS para bloquear cartas, pois compras/álbum/markers poderiam contornar. Não bloquear compras e entregas para ensinar o percurso. Não repetir presente em cada abertura de menu. Não recriar geografia, trajetos ou arquitetura. Não renomear assets privados aprovados ao renumerar a coleção.

## Validação prevista
Estado/etapas, liberação progressiva, recusa/lembretes, objetivo até coleta, compras fora de etapa sem carta, crédito uma vez/reload, horários/neve, pistas bloqueadas/liberadas, legado livre, separação/numeração do álbum e save/importação. Testes relevantes e suíte completa, build/Pages, roteiro no navegador desktop/touch com pagamentos e transições, sem forçar usuário a perder progresso. PR e link local para revisão, sem merge.

## Resultado
Implementada em módulos de estado e guia (`city-intro.js`/`city-intro-ui.js`), elegibilidade compartilhada por progressão, interação e marcadores, objetivos persistentes concluídos pela carta e coleções independentes no álbum. Nenhuma arte/ID aprovado foi renomeado. A orientação anterior à St Clair Station é substituída somente para jornadas inscritas no novo guia; dicas e tutorial existentes continuam para saves anteriores.

O guia usa as ilustrações e sons existentes. O presente usa um recibo estável da economia e uma flag persistente; recomendações posteriores não creditam dinheiro. Fechar/trocar o cartão avança uma vez; trocar idioma mantém a etapa. Um reload com a carta já coletada conta como saída dela e retoma a próxima etapa, com horário pendente aplicado uma vez. Rotas da introdução permanecem no destino até a carta ser fechada. Se a pessoa visitar outra região, a rota usa o portal de volta a Toronto existente, sem inventar geografia.

Validação: 1.272 testes JS passaram, incluindo onze novos testes de estado, elegibilidade, compras, crédito idempotente, reconciliação, merge, objetivos, álbum e temporização do guia. Build de produção e inspeção de artefato Pages passaram. Chrome desktop: jornada nova em casa, saída com neve, recusa e reapresentação em 10 s, cinco cartas por interação/compra, horários 19:30/21:30/01:00/10:00, presente +10, Matcha Beer −8 e saldo final 2, conclusão e liberação de dicas; sem erros de página. Chrome com emulação de toque: aceitar/recusar o guia e lembrete em 10 s funcionaram; inspeção dos grupos da cena confirmou somente o marcador EC visível, com todos os outros marcadores de memórias ocultos. Chrome adicional: retomada com presente já concedido manteve saldo e repetiu apenas recomendação; álbum com EC 1 e seis slots da casa; viewport 390×844 sem overflow; save legado manteve saldo, memórias e dicas livres. Registros de saves anteriores, mesmo sem cartas coletadas, não são inscritos; apenas armazenamento ausente ou recém-limpo inicia a nova sequência.

A validação de tela estreita em navegador não substitui medição em aparelho móvel real. Não houve expansão do mapa, alteração de arquitetura ou novos efeitos de renderização; neve/sons/ilustrações usam recursos já existentes. PR para revisão, sem merge.


## Revisão · missão Churchill Park durante a introdução
O dono encontrou uma missão de Churchill Park quando apenas EC deveria aparecer. A revisão revelou que o bloqueio anterior protegia o botão e a obtenção de dicas novas, mas não suspendia uma dica paga já persistida: `hintSection` ainda a mostrava e o restaurador podia traçar sua rota. O motor de dicas agora recebe uma política de disponibilidade: enquanto a introdução está pendente/ativa, não expõe dica, missão, rota ou cobrança, inclusive no admin. A rota de dica já em andamento é removida. O registro pago é preservado para retomar após o guia. Missões secundárias de memória Kream também ficam ocultas nesse período; entregas continuam disponíveis. Teste de regressão reproduz `park-bench` persistida junto da primeira etapa EC.

A revisão também remove o bypass automático de elegibilidade pelo modo admin: testar teleporte/horário não revela outras memórias ou missões durante a etapa EC. Cartas já coletadas ainda podem ser relidas; gerenciamento admin de desbloquear/rebloquear cartas fica suspenso até terminar a introdução, para não permitir atalhos pelo álbum. Teleporte e controles de teste permanecem disponíveis.

Validação da correção: 1.273 testes JS passaram; 54 testes focados de introdução/dicas/Kream/admin passaram após os ajustes finais. Build e verificação Pages passaram. Chrome com admin ativo e save contendo dica paga `park-bench`: Objetivos mostrou apenas EC como memória, nenhuma missão/rota Churchill restaurada, somente marcador EC visível; álbum sem botões de desbloqueio/rebloqueio; reload preservou essas regras; a dica paga voltou apenas após a conclusão da introdução.

## Revisão · acesso Sheppard–Yonge no percurso ao Parker
O dono encontrou a entrada principal da Sheppard–Yonge dentro do prédio, ao seguir o roteiro MUJAE → Parker. Specs adicionais lidas: 0109, 0068 e 0222. A revisão permanece nesta spec/PR da introdução, conforme a regra de uma spec por PR. Depende de: dados OSM arquivados e projeção local do importador, chegada segura de 0068 e ajuste pela normal de parede de 0222. Afeta: configuração da estação no importador, registro publicado de Sheppard–Yonge, portal, destino de rota e chegada.

Decisão: incluir a entrada principal no ajuste já existente (`indoor: strict`, `wall_out`, `snap`), movendo aura e chegada para o lado externo da fachada, com folga para caminhar. Preservar as demais entradas e as coordenadas OSM de origem; a posição jogável é uma adaptação de acesso, sem afirmar uma nova porta real. Alternativas descartadas: remover colisão, mover o prédio ou fazer um ajuste visual sem corrigir os dados usados por portal/GPS/chegada. Validar o registro contra o mesmo cálculo do importador, caminho até o portal, interação e viagem no navegador.

Resultado do acesso: entrada jogável de `[4368.12, -12233.04]` para `[4363.18, -12231.55]`, chegada `[4360.88, -12230.86]`; porta na parede `[4364.38, -12231.91]`. Cálculo seletivo reproduziu o registro anterior integralmente antes do ajuste e o novo registro integralmente depois. Comparação semântica confirmou que todo o restante do JSON e as seis entradas extras são idênticos. Teste de regressão verifica normal externa, posição fora do prédio e folga de 2,15 m para aura/chegada; 22 testes de acesso/portais/Yonge passaram, além de 1.274 testes JS da suíte. Chrome confirmou 13 pontos caminháveis da calçada até a aura, abertura do menu por caminhada real, viagem a Eglinton, retorno a Sheppard–Yonge e movimento após a chegada. Build/Pages passaram.

A reconstrução completa dos arquivos geográficos também passou: 17 testes Python, incluindo comparação byte a byte do snapshot e setores produzidos pelo importador.


## Notas posteriores
- 0243: [Nova jornada isolada e acervo local](0243-nova-jornada-isolada-e-acervo-local.md) nova jornada limpa também personagem e flags antigas e mantém um marcador fresh até iniciar o tutorial/guia; saves retomados pelo código continuam preservados.


## Atualização relacionada · 0245
[0245](0245-rota-de-saida-do-high-park.md) acrescenta o trecho de saída do High Park para dicas/objetivos externos, preserva a missão junto ao portal e recalcula sua rota em Toronto após a travessia.


## Nota posterior · 0247
[0247](0247-remover-memoria-demo-antiga.md) retira a carta fictícia `memory-001` do catálogo normal, dos marcadores e do álbum. O total passa a 30 cartas aprovadas, sem alterar IDs/números das cartas reais nem apagar saves antigos.


## Nota posterior · 0248
[0248](0248-acesso-e-sinalizacao-dos-portais.md) habilita os três acessos mapeados de St Clair West, ajusta o afastamento dos dois adicionais e de quatro entradas adicionais de Sheppard–Yonge e reforça a indicação de interação do metrô. Portas OSM, chegada principal e regras da introdução são preservadas.
