# 0234 · Memória 28: sua praça, entrada lendária e arte viva

- Status: implementada
- Área: memorias, assets, ui
- Depende de: 0123 (idiomas), 0145 (arquivos pessoais selados), 0153 (aura), 0166 (tipos), 0223 e 0226 (cartão inteiro), 0232 (rotas), 0162 (relógio do jogo)
- Afeta: cadastro de memórias, álbum (demonstração 28 → 29), arte/camadas, CSS, dicas, spawn de revisão e validação de deploy
- Specs lidas: INDEX e README da main; 0145, 0153, 0223, 0226 e 0232; histórico local da aprovação 28 (0193).

## Decisão e justificativa
O usuário forneceu um print e escolheu exatamente a posição do personagem: HUD 4244 m E, 3958 m N, portanto `[4244,-3958]` em metros locais. Registrar a memória 28 como `legendary`, tipo Toronto. Usar a arte e traduções aprovadas de assets/memories/28, preservando os originais. Texto editável/localizável sobre a faixa vinho; preservar composição e identidade do casal. Criar movimento ambiental leve no poste, folhas e luz da cena e uma entrada lendária específica, respeitando redução de movimento. Não representar cigarro ou fumaça.

## Alternativas
Não abrir ao sentar: o usuário pediu o ponto exato, não uma nova interação. Não reutilizar a demonstração como memória pessoal: movê-la para 29. Não publicar os originais nem traduções em claro; usar o pipeline existente. Não alterar geografia, arquitetura ou expandir mapa.

## Validação prevista
Testes de posição, descoberta/desbloqueio, álbum, camadas, idiomas, dicas e arquivos selados; build e revisão desktop/mobile no navegador. Servidor local e PR sem merge.

## Resultado
Implementada a memória `square`, número 28, lendária, na posição `[4244,-3958]`, comparada no Chrome com o caminho/canteiros/banco do print. A primeira leitura do HUD omitiu o primeiro dígito; OCR confirmou 4244 antes da entrega. O teste de rotas identificou a inconsistência e a posição foi corrigida.

- Entrada própria: lanterna no verso vinho, revelação gradual, aproximação suave da cena, raios e acabamento dourado; permanece pulável pelo fluxo existente e desliga com redução de movimento. Mantém o áudio lendário já existente.
- Arte: derivado não destrutivo de `28.png`, via imagegen para retirar apenas letras/linhas pintadas. Prompt: remover título, mensagem, coração e divisórias, continuar céu/faixa vinho, preservar exatamente casal, composição, tatuagem, poste, vegetação e coiotes, sem novos elementos. Fonte aprovada inalterada. Script reprodutível extrai cena, ilustração, capa e quatro camadas leves (poste, folhagem, pontos de luz e reflexos), cerca de 624 KiB selados no total.
- Texto: traduções aprovadas de `28.json`, três colunas na faixa vinho no desktop; faixa contínua abaixo da cena no celular. Os arquivos privados foram preparados em uma cópia da pasta `assets/memory-uploads` desta branch, começando pelos arquivos selados da main para preservar todas as outras memórias. Fonte coreana atualizada.
- Álbum: demonstração em 29, IDs e progresso preservados; 13 continua reservada. Dica de navegação sem novos eventos pessoais; spawn `memory-square` (exato) e `memory-square-far` (30 m antes).
- Chrome: abertura pela tecla E no ponto, imagens carregadas sem erro, EN/PT/KO em 1440×1000 e 390×844, entrada e redução de movimento verificadas. Capturas locais em `artifacts/reviews/memory-28/` (ignoradas pelo git). Não houve expansão de mapa ou mudança no cenário 3D, nem medição em celular físico.

Validação automatizada: 1219 testes JavaScript passaram (incluindo a auditoria de rotas), 53 testes focados e 48 testes de memórias/rotas passaram em rodadas específicas. Build de produção e `tools/check-pages-dist.mjs` passaram; `git diff --check` limpo. Os 17 testes Python do importador também passaram; `npm test` concluiu com sucesso. PR 228 aberta sem merge; a main avançou para `550c0fba` durante a publicação e o GitHub confirmou integração sem conflitos. Servidor local ativo na porta 5188.

## Revisão solicitada após a primeira entrega
O dono pediu movimento reconhecível dentro da ilustração, citando nuvens e folhas de maple caindo. Acrescentar uma janela suave sobre os próprios pixels do céu da arte, com deslocamento lateral, e folhas vetoriais de maple com nervuras, queda, balanço e rotação independentes. Os efeitos ficam recortados à área ilustrada, sem atravessar o texto; sem downloads, dependências ou alteração dos originais. Respeitar redução de movimento. Esta revisão pertence à mesma PR/spec 0234. Revisão implementada: 12 folhas com nervuras, cores quentes, fases/tamanhos/velocidades distintos e rotação 3D; nuvens usam os pixels da própria arte, sem acrescentar arquivos de imagem. No Chrome, amostras separadas por 2,5 s confirmaram mudança nas matrizes de deslocamento do céu, queda e giro das folhas; 12 folhas ativas. Conferidos desktop 1440×1000, mobile 390×844, recorte antes do texto e ocultação em movimento reduzido, sem erros de página. Os 44 testes relacionados, build e verificação do Pages passaram.

## Revisão da entrada lendária
O dono considerou a entrada rara mais interessante e pediu uma lendária sensacional. Reforçar a linguagem lendária compartilhada: preparação escura com núcleo dourado, dois anéis orbitais, cartão que ganha volume com giros em profundidade, revelação frontal com expansão de ondas e partículas, seguida de assentamento e texto. Retirar o override suave da praça que anulava o giro lendário. Preservar duração de chegada 3,1 s e sequência total 5,4 s para manter sincronia do áudio já existente, pulo e redução de movimento. Sem nova música, dependências ou alterações na arte. Implementado na entrada compartilhada das memórias lendárias, incluindo 24 e 28. No Chrome foram conferidos preparação, órbitas, revelação, assentamento, mobile, pulo e redução de movimento, sem erros de página; o preview raro segue usando `postcard-arrive-rare`. Os 44 testes relacionados (incluindo a sincronia do áudio), o build e a verificação do Pages passaram.

## Restrição noturna da memória 28
O dono definiu que o marcador continua visível durante o dia, mas a interação local só abre a memória das 19:30 (inclusive) às 05:00 (exclusive), pelo relógio do jogo. Fora da janela, mostrar o personagem ilustrado do sistema de dicas com convite para voltar nesse horário; não desbloquear, cobrar ou consumir dica. Dados `timeWindow` no cadastro, avaliador puro reutilizável e verificação antes de `unlockMemory`. A janela cruza meia-noite. O álbum continua permitindo reler uma memória já desbloqueada em qualquer horário; a interação no local continua noturna. Ao entrar no horário correto, fechar a fala de bloqueio e usar a entrada lendária aprovada. Sem ocultar pontos ou alterar outras memórias. Implementado e validado: 54 testes relacionados passaram, build e verificação do Pages passaram. No Chrome, meio-dia mostra o personagem e os horários sem liberar conteúdo ou mudar o saldo; 19:30 e 04:59 abrem a memória; 05:00 bloqueia novamente; álbum ao meio-dia relê o cartão desbloqueado; ação mobile mostra a fala correta. Sem erros de página.

Conferência adicional da restrição noturna: lida 0162 (ciclo de dia e noite); a implementação reutiliza o singleton `gameClock` e não altera ritmo, save, slider ou iluminação.
