# 0242 · Música baixa na apresentação

- Status: implementada
- Área: ui, performance
- Depende de: 0241 (pré-carregamento e avisos da apresentação), 0121/0197 (trilha original Evening piano, saída compartilhada e configurações)
- Afeta: áudio da apresentação/seleção e limpeza ao entrar no jogo
- Specs lidas: INDEX, 0241, 0121, 0197, licenças e implementação atual de áudio/seleção.

## Decisão
O dono pediu música baixa durante a apresentação. Reutilizar `street-music.mp3`/Evening piano, composição original já presente no projeto, com os pontos de loop existentes. Ganho da apresentação 0,10 × curva de Music volume (vs. base 0,32 da rua), entrada suave de 1,5 s e saída de 0,4 s ao confirmar a personagem. Continuar o mesmo loop entre Next, Back, Skip e seleção; manter o aviso de dicas independente. Respeitar Music e seu volume, a ativação do navegador e a pausa global em segundo plano.

Carregar/decode assíncronos, apenas quando música estiver habilitada e o áudio permitido; nunca aguardar no Next. Usar o mesmo AudioContext do jogo, sem passos/pássaros e sem criar nova música. Cancelar início tardio se o usuário sair durante o download; parar/desconectar e liberar o buffer ao sair, evitando sobreposição com a partida. Não alterar configurações salvas nem o volume da música da rua.

## Alternativas
Não gerar/substituir faixas, baixar conteúdo externo ou adicionar dependências. Não instanciar o som da rua com passos/pássaros na seleção. Não manter um player oculto tocando após sair. Sem garantia de autoplay antes de um gesto quando o navegador exigir permissão.

## Validação
Loop único e baixo entre telas, chimes preservados, Music off/volume zero sem download, ganho independente de Sounds, download pendente após saída, fade e parada na confirmação, falha de áudio sem impedir navegação. Testes relevantes, suíte JS, build/Pages e Chrome com entrada no jogo.

## Resultado
`createIntroMusic` reaproveita a trilha local aprovada; download e decode estéreo em 24 kHz são assíncronos. O player é criado só quando existe apresentação, mantém um único loop ao trocar passos e usa o AudioContext já compartilhado pelo jogo. A confirmação da personagem faz fade/stop, desconecta a cadeia e descarta o buffer; conclusão tardia de download não inicia música depois da saída. O aviso das dicas e as configurações da música da partida permanecem independentes.

Validação: 1.286 testes JS passaram, incluindo cinco novos testes de música; 26 testes focados de apresentação/seleção passaram. Build de produção e inspeção Pages passaram. Chrome confirmou um download/loop, limites 0,2–80,2 s, ganho 0,10 × loudness(0,4), continuidade em Next/Back/Skip, parada na confirmação e entrada normal no jogo; Music off não pede o MP3 e Sounds off mantém música independente. Falha de download, volume zero, áudio ainda bloqueado e descarte durante carregamento cobertos por testes. Sem novos arquivos de áudio, dependências ou música gerada. Revisão de volume pelo dono pendente; sem merge.
