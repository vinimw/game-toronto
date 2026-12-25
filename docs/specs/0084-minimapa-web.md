# 0084 · Minimapa da versão web e mapa em tela ampla

- **Status:** implementada
- **Specs consultadas:** INDEX, 0018 e 0019.
- **Área:** ui, controles, performance
- **Depende de:** 0018 (mapa local), 0019 (vista do corredor).
- **Afeta:** HUD web, diálogo do mapa e cartografia em `src/local-map.js`.

## Decisão

Exibir um minimapa orientado ao norte no canto inferior esquerdo, acima das coordenadas, em telas com ponteiro preciso e espaço suficiente. Centralizar no personagem e indicar o rumo. O botão do minimapa abre o mesmo diálogo acionado por M. O mapa expandido ocupa quase toda a janela, com modos local e corredor existentes e fechamento por M, Escape ou botão. Em telas touch, o botão Map abre o diálogo e preserva a área do joystick.

Aproveitar a cartografia existente, simplificar as legendas na vista compacta e atualizar o minimapa no máximo oito vezes por segundo, quando há mudança de posição ou rumo. A paleta segue o HUD existente.

## Alternativas

Uma miniatura do mapa do corredor prejudicaria a leitura das próximas ruas. Renderizar o mapa continuamente a cada quadro acrescentaria custo à cena. A API de tela cheia introduziria uma transição de navegador desnecessária.

## Validação

Conferir abertura, fechamento, foco, zoom, orientação e dimensões em desktop e mobile emulado.

## Resultado

Minimapa de 174 × 136 px com seta de rumo, janela de 230 m e atualização limitada. O diálogo usa margens de 10 px ou as áreas seguras da tela. A cartografia existente, as duas escalas e os controles touch foram reaproveitados. A verificação em Chrome cobriu os atalhos, clique no minimapa, foco, zoom e tamanho do diálogo em desktop e mobile.

## Revisão · Navegação no zoom local

Permitir arrastar o mapa local com mouse ou toque e movimentar a vista com as setas. O zoom e a posição da personagem continuam independentes do centro exibido. A opção de recentralizar aparece após mover o mapa. Ao reabrir, a vista local começa na personagem. Manter o minimapa do HUD centrado e a vista do corredor com enquadramento geral.

## Revisão · Aproximar um ponto do mapa geral

Um clique ou toque dentro da área desenhada do mapa geral passa ao zoom local centrado na coordenada selecionada. Usar a inversa da projeção do canvas para respeitar o ajuste à janela, as margens e a densidade de pixels. O botão Whole corridor volta à vista geral. Recenter continua voltando à posição da personagem.

## Revisão · Visão inicial e zoom contínuo

Abrir sempre a vista geral. A roda do mouse aproxima e afasta o mapa em torno do cursor, com limites de escala. O clique no mapa geral continua abrindo a região selecionada. A legenda diferencia a seta da personagem dos pontos de lugares e marcos. Destinos visitados conservam a cor de sua categoria, para evitar confusão com a personagem.

## Revisão · Seleção de destino e orientação

Retirar a aproximação por clique no fundo do mapa. Disponibilizar botões + e − com a mesma escala da roda. Clicar em estação, lugar ou marco seleciona o destino para orientação nos dois mapas. Um segundo clique no mesmo ponto desativa. Desenhar o caminho sobre as vias de pedestres do mapa quando houver conexão, com indicação direta tracejada quando as áreas estiverem desconectadas. A seleção acompanha a sessão e é limpa ao mudar de região.

## Revisão · Rotas a pé e instruções de metrô

Priorizar uma rota conectada na rede pedestre dos setores jogáveis. Quando essa rede não ligar origem e destino, procurar estações alcançáveis em cada lado e combinar caminhada, percurso TTC e caminhada final. Mostrar as etapas em inglês no HUD e no mapa. A rota azul representa a etapa de caminhada atual. Não oferecer uma linha direta através de áreas desconectadas. Reduzir a sensibilidade da roda e manter a escala visual na transição da vista geral para o zoom.

## Correção · Salto na primeira aproximação

O enquadramento local usava a proporção do canvas inteiro, enquanto a escala descontava as margens. Isso fazia o primeiro passo recalcular uma escala menor antes de aproximar, especialmente em telas largas. Usar a mesma área útil no enquadramento e na projeção. Preservar o centro calculado em torno do cursor ao mudar de modo.

## Correção · Travadas durante o acompanhamento

O recálculo completo da rota rodava no laço de renderização a cada oito metros, incluindo várias buscas por estações. Mover a construção da rede e o planejamento para um worker. Manter no máximo um cálculo pendente, descartar resultados de destinos antigos e encerrar o worker ao trocar a região ou cancelar a orientação. A cena continua desenhando a última rota enquanto a próxima é calculada.

## Revisão · Layout e carregamento

Organizar o mapa como superfície cartográfica com barra superior, controles de zoom agrupados e uma coluna estável para legenda e instruções. No celular, usar uma faixa inferior rolável. Mostrar o destino e permitir cancelar a orientação. Melhorar a hierarquia da tela de carga com percentual grande, etapa, barra e dados de transferência reais. Paleta de creme, verde escuro e azul da rota, fontes já carregadas pelo jogo. A spec 0005 foi consultada para preservar o progresso real.
- 2026-12-22: spec 0108 refina o desenho e os rótulos do mapa e adia a camada detalhada.

## Notas posteriores
*(append-only)*
- 2026-12-24 · [0136](0136-zoom-do-mapa-mais-rapido.md): substitui só a frase "Reduzir a sensibilidade da roda" desta revisão, por força proporcional ao movimento e prévia esticada durante a rolagem. Esta spec não é marcada como substituída; zoom em torno do cursor e escala contínua seguem.
- 2026-12-24: spec 0137 substitui a orientação ao norte do minimapa: ele gira com a câmera. O mapa grande continua com o norte para cima.
